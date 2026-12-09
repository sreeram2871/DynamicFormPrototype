const path = require('node:path')
const { container: { ModuleFederationPlugin } } = require('webpack')
const federationOptions = require('./federation.config.cjs')
const HtmlWebpackPlugin = require('html-webpack-plugin')
const MiniCssExtractPlugin = require('mini-css-extract-plugin')

/**
 * Compiles the Customer B standalone development preview and production assets using
 * only this project's installed dependencies. Keeps output and development
 * server separate from the core application. Exposes the existing component
 * and sample method through Module Federation while retaining a standalone
 * preview that does not require the core host, Gateway or database.
 */
module.exports = (_env, argv = {}) => {
  const mode = argv.mode ?? 'development'
  const production = mode === 'production'

  return {
    mode,
    context: __dirname,
    target: ['web', 'es2023'],
    entry: './src/main.tsx',
    output: {
      path: path.join(__dirname, 'dist'),
      filename: production ? '[name].[contenthash].js' : '[name].js',
      chunkFilename: production ? 'assets/[name].[contenthash].js' : 'assets/[name].js',
      // Entry scripts and chunks are all relative to the same output root.
      // Automatic publicPath must not infer an extra assets/ prefix from an entry.
      publicPath: 'auto',
      crossOriginLoading: 'anonymous',
      uniqueName: 'customerBProject',
      clean: true,
    },
    experiments: { css: false },
    resolve: { extensions: ['.tsx', '.ts', '.js', '.json'] },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          include: path.join(__dirname, 'src'),
          use: {
            loader: 'esbuild-loader',
            options: { target: 'es2023', jsx: 'automatic' },
          },
        },
        {
          test: /\.css$/i,
          use: [
            production ? MiniCssExtractPlugin.loader : 'style-loader',
            'css-loader',
          ],
        },
      ],
    },
    plugins: [
      new ModuleFederationPlugin(federationOptions),
      new HtmlWebpackPlugin({
        template: path.join(__dirname, 'public', 'index.html'),
        chunks: ['main'],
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
      port: 3002,
      // Explicitly allow the local core without disabling CORP.
      headers: { 'Access-Control-Allow-Origin': 'http://localhost:5173' },
      static: false,
      hot: false,
      liveReload: true,
    },
  }
}
