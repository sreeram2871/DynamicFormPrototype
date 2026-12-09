import { test } from 'node:test'
import assert from 'node:assert/strict'
import { multiplyByTwo } from '../src/methods/sampleMethods.ts'

test('doubles the sample input', () => {
  assert.equal(multiplyByTwo(100), 200)
})

test('preserves zero', () => {
  assert.equal(multiplyByTwo(0), 0)
})

test('doubles a negative number', () => {
  assert.equal(multiplyByTwo(-12), -24)
})

test('doubles a decimal number', () => {
  assert.equal(multiplyByTwo(2.5), 5)
})

test('does not retain state between calls', () => {
  assert.equal(multiplyByTwo(100), 200)
  assert.equal(multiplyByTwo(7), 14)
})
