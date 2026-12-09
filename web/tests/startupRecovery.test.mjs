import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startupFailureMessage } from '../src/extensions/startupRecovery.ts'
import { RemoteLoadError } from '../src/federation/RemoteLoadError.ts'
test('unreachable remote reports actionable service failure', () => {
  assert.match(startupFailureMessage(new RemoteLoadError('SCRIPT_ERROR','private path')), /service is unavailable/i)
  assert.doesNotMatch(startupFailureMessage(new RemoteLoadError('SCRIPT_ERROR','private path')), /private path/)
})
test('loaded incompatible container requires fresh session', () => {
  assert.match(startupFailureMessage(new RemoteLoadError('CONTAINER_INIT_FAILED','bad scope')), /fresh application session/i)
})
test('chunk failure and business initialization failure have separate messages', () => {
  const err = new Error('Loading chunk 2 failed.')
  err.name = 'ChunkLoadError'
  assert.match(startupFailureMessage(err), /downloaded/i)
  assert.match(startupFailureMessage(new Error('invalid input')), /check the values/i)
})
