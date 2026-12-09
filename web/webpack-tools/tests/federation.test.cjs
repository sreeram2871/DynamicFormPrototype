const { test } = require('node:test')
const assert = require('node:assert/strict')
const host = require('../../webpack/federation.config.cjs')
const locked = require('../../package-lock.json').packages

test('host has no build-time remote mapping', () => {
  assert.equal(host.name, 'dynamicFormCore')
  assert.equal(host.remotes, undefined)
})

test('host uses strict singleton React and React DOM including JSX/client entries', () => {
  for (const name of ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client']) {
    const pkg = name.split('/')[0]
    assert.deepEqual(host.shared[name], {
      packageName: pkg,
      singleton: true,
      strictVersion: true,
      requiredVersion: locked['node_modules/' + pkg].version,
    })
  }
})
