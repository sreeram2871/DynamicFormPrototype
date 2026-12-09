const { test } = require('node:test')
const assert = require('node:assert/strict')
const { existsSync } = require('node:fs')
const path = require('node:path')
const options = require('../federation.config.cjs')
const { dependencies } = require('../package.json')

test('remote exposes the existing component and method', () => {
  assert.equal(options.name, 'pngProject')
  assert.equal(options.filename, 'remoteEntry.js')
  assert.deepEqual(options.exposes, {
    './WelcomeComponent': './src/components/WelcomeComponent.tsx',
    './SampleMethods': './src/methods/sampleMethods.ts',
    './DiscountPanel': './src/components/DiscountPanel.tsx',
    './ExtensionMethods': './src/methods/extensionMethods.ts',
    './ApprovalPage': './src/components/ApprovalPage.tsx',
  })
  for (const source of Object.values(options.exposes)) {
    assert.equal(existsSync(path.resolve(__dirname, '..', source)), true)
  }
})

test('remote shares the declared React and React DOM versions as strict singletons', () => {
  for (const name of ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client']) {
    const pkg = name.split('/')[0]
    assert.deepEqual(options.shared[name], {
      packageName: pkg,
      singleton: true,
      strictVersion: true,
      requiredVersion: dependencies[pkg],
    })
  }
})
