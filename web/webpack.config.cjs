const path = require('node:path')
const { createRequire } = require('node:module')

// Resolve build-only dependencies from the isolated tool package.
const tools = createRequire(path.join(__dirname, 'webpack-tools', 'package.json'))
const webpack = tools('webpack')
const federationOptions = require('./webpack/federation.config.cjs')
const HtmlWebpackPlugin = tools('html-webpack-plugin')
const MiniCssExtractPlugin = tools('mini-css-extract-plugin')

/**
 * Builds the existing React application with Webpack without changing its
 * Vite entry point, tenant defaults or API contracts. Reuses Vite's environment
 * loader during this transitional phase to preserve mode-specific .env files.
 * Emits a separate output directory and retains the existing Gateway CORS
 * origin for local development.
 */
module.exports = async (_env, argv = {}) => {
  const mode = argv.mode ?? 'development'
  const production = mode === 'production'
  const { loadEnv } = await import('vite')
  const settings = loadEnv(mode, __dirname, 'VITE_')
  const browserSetting = (key) => JSON.stringify(settings[key]) ?? 'undefined'

  return {
    mode,
    context: __dirname,
    target: ['web', 'es2023'],
    entry: {
      main: './src/webpackMain.ts',
      federationDemo: './src/federation-demo/main.ts',
    },
    output: {
      path: path.join(__dirname, 'dist-core'),
      filename: production ? '[name].[contenthash].js' : '[name].js',
      chunkFilename: production ? 'assets/[name].[contenthash].js' : 'assets/[name].js',
      // Entry scripts and chunks are all relative to the same output root.
      // Automatic publicPath must not infer an extra assets/ prefix from an entry.
      publicPath: 'auto',
      uniqueName: 'dynamicFormCore',
      clean: true,
    },
    // Explicit loaders keep the transitional build consistent across Webpack 5 releases.
    experiments: { css: false, html: false },
    resolve: {
      extensions: ['.tsx', '.ts', '.jsx', '.js', '.json'],
    },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          include: path.join(__dirname, 'src'),
          use: {
            loader: tools.resolve('esbuild-loader'),
            options: { target: 'es2023', jsx: 'automatic' },
          },
        },
        {
          test: /\.css$/i,
          use: [
            production ? MiniCssExtractPlugin.loader : tools.resolve('style-loader'),
            tools.resolve('css-loader'),
          ],
        },
        {
          test: /\.(svg|png|jpe?g|gif|webp|woff2?)$/i,
          type: 'asset/resource',
        },
      ],
    },
    plugins: [
      new webpack.container.ModuleFederationPlugin(federationOptions),
      new webpack.DefinePlugin({
        'import.meta.env.VITE_GATEWAY_URL': browserSetting('VITE_GATEWAY_URL'),
        'import.meta.env.VITE_TENANT_ID': browserSetting('VITE_TENANT_ID'),
      }),
      new HtmlWebpackPlugin({
        template: path.join(__dirname, 'webpack', 'index.html'),
        favicon: path.join(__dirname, 'public', 'favicon.svg'),
        chunks: ['main'],
      }),
      new HtmlWebpackPlugin({
        template: path.join(__dirname, 'webpack', 'federation-demo.html'),
        filename: 'federation-demo.html',
        chunks: ['federationDemo'],
      }),
      ...(production ? [
        new MiniCssExtractPlugin({
          filename: 'assets/[name].[contenthash].css',
          chunkFilename: 'assets/[name].[contenthash].css',
        }),
      ] : []),
    ],
    devtool: production ? false : 'cheap-module-source-map',
    devServer: {
      host: 'localhost',
      port: 5173,
      static: false,
      hot: false,
      liveReload: true,
    },
  }
}
