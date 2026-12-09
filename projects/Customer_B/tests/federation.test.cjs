const { test } = require('node:test')
const assert = require('node:assert/strict')
const config = require('../federation.config.cjs')
test('Customer B exposes its own component', () => { assert.equal(config.name, 'customerBProject'); assert.equal(config.exposes['./WelcomeComponent'], './src/components/WelcomeComponent.tsx') })

test('Customer B exposes its business summary', () => { assert.equal(config.exposes['./CustomerSummary'], './src/components/CustomerSummary.tsx') })
