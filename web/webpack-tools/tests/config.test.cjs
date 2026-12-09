const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const createConfig = require('../../webpack.config.cjs')

test('development build keeps the existing origin and uses a separate entry/output', async () => {
  const config = await createConfig({}, { mode: 'development' })
  assert.equal(config.mode, 'development')
  assert.deepEqual(config.entry, {
    main: './src/webpackMain.ts',
    federationDemo: './src/federation-demo/main.ts',
  })
  const pages = config.plugins.filter(p => p.constructor.name === 'HtmlWebpackPlugin')
  assert.equal(pages.length, 2)
  assert.equal(config.plugins.some(p => p.constructor.name === 'ModuleFederationPlugin'), true)
  assert.equal(config.output.path, path.resolve(__dirname, '../../dist-core'))
  assert.equal(config.output.publicPath, 'auto')
  assert.equal(config.devServer.host, 'localhost')
  assert.equal(config.devServer.port, 5173)
  assert.equal(config.plugins.some(p => p.constructor.name === 'MiniCssExtractPlugin'), false)
})

test('production build emits hashed JS and extracted CSS to dist-core', async () => {
  const config = await createConfig({}, { mode: 'production' })
  assert.match(config.output.filename, /contenthash/)
  assert.match(config.output.chunkFilename, /contenthash/)
  assert.equal(config.output.clean, true)
  assert.equal(config.devtool, false)
  assert.equal(config.plugins.some(p => p.constructor.name === 'MiniCssExtractPlugin'), true)
})

test('only the two existing public API configuration values are injected', async () => {
  const values = {
    VITE_GATEWAY_URL: 'http://localhost:9999',
    VITE_TENANT_ID: '3',
    VITE_UNRELATED_TEST_VALUE: 'not-for-bundle',
  }
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]))
  try {
    Object.assign(process.env, values)
    const config = await createConfig({}, { mode: 'development' })
    const definitions = config.plugins.find(p => p.constructor.name === 'DefinePlugin').definitions
    assert.deepEqual(definitions, {
      'import.meta.env.VITE_GATEWAY_URL': JSON.stringify(values.VITE_GATEWAY_URL),
      'import.meta.env.VITE_TENANT_ID': JSON.stringify(values.VITE_TENANT_ID),
    })
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})
