import assert from 'node:assert/strict'
import test from 'node:test'
import { getValidationFields, mapServerErrors, validateForm } from '../src/formValidation.ts'

const name = { key: 'name', label: 'Name', type: 'text', required: true }
const designation = { key: 'designation', label: 'Designation', type: 'list', required: true }
const checkbox = { key: 'consent', label: 'Consent', type: 'checkbox', required: true }

test('empty and whitespace fields fail in rendering order', () => {
  const result = validateForm([name, designation], { name: '   ' })
  assert.equal(result.isValid, false)
  assert.equal(result.firstInvalidField, 'name')
  assert.deepEqual(Object.keys(result.errors), ['name', 'designation'])
})

test('optional and corrected fields do not produce errors', () => {
  const result = validateForm([name, { ...designation, required: false }], { name: 'Test' })
  assert.equal(result.isValid, true)
  assert.equal(result.firstInvalidField, null)
})

test('mandatory checkbox requires literal checked value', () => {
  for (const value of ['', 'false', 'TRUE']) {
    assert.equal(validateForm([checkbox], { consent: value }).isValid, false)
  }
  assert.equal(validateForm([checkbox], { consent: 'true' }).isValid, true)
})

test('static mode excludes dynamic fields and dynamic mode respects effective required flags', () => {
  const config = { fields: [name] }
  const visible = [{ label: 'designation', title: 'Designation', type: 'list', required: true }]
  assert.equal(getValidationFields(config, visible, true).length, 1)
  assert.equal(validateForm(getValidationFields(config, visible, false), { name: 'Test' }).isValid, false)
  assert.equal(validateForm(getValidationFields(config, [{ ...visible[0], required: false }], false), { name: 'Test' }).isValid, true)
})

test('server error mapping preserves field keys and separates unknown errors', () => {
  const result = mapServerErrors([name, designation, { key: 'category', label: 'Category', required: true, type: 'list' }], {
    Name: ['Required'], designation: ['Invalid'], CategoryId: ['Missing'], other: ['Unknown'],
  })
  assert.deepEqual({ ...result.errors }, { name: 'Required', designation: 'Invalid', category: 'Missing' })
  assert.deepEqual(result.general, ['Unknown'])
})
