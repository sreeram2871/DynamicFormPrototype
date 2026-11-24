import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveFormMetadata, retainComponentValues } from '../src/componentMetadata.ts'
import { getValidationFields, validateForm } from '../src/formValidation.ts'
import { affectedApiFields, loadApiFields } from '../src/dynamicOptions.ts'
import { buildInitialValues, toSavePayload } from '../src/formValues.ts'

const city = { key: 'city', label: 'City', type: 'text', required: true, default: '' }
const country = { key: 'country', label: 'Country', type: 'list', required: true, default: '', options: ['India'] }
const primary = { key: 'primaryAddress', label: 'Primary Address', type: 'component', componentKey: 'address', required: true }
const shipping = { ...primary, key: 'shippingAddress', label: 'Shipping Address', required: false }
const raw = { fields: [primary, shipping], dynamicFields: [], controllingFields: [], componentDefinitions: { address: { type: 'address', fields: [city, country] } } }

test('one definition produces independent instance keys without mutation', () => {
  const before = JSON.stringify(raw)
  const config = resolveFormMetadata(raw, ['address'])
  assert.deepEqual(config.fields.map(field => field.key), ['primaryAddress.city', 'primaryAddress.country', 'shippingAddress.city', 'shippingAddress.country'])
  assert.equal(JSON.stringify(raw), before)
  assert.equal(config.components.length, 2)
})

test('older primitive-only configuration works', () => {
  const config = resolveFormMetadata({ fields: [city], dynamicFields: [], controllingFields: [] }, ['address'])
  assert.equal(config.fields[0].key, 'city')
  assert.equal(config.components.length, 0)
})

test('missing, unsupported and duplicate definitions fail explicitly', () => {
  assert.throws(() => resolveFormMetadata({ ...raw, componentDefinitions: {} }, ['address']), /Invalid component reference/)
  assert.throws(() => resolveFormMetadata(raw, []), /Unsupported/)
  assert.throws(() => resolveFormMetadata({ ...raw, fields: [primary, primary] }, ['address']), /duplicate/)
  assert.throws(() => resolveFormMetadata({ ...raw, componentDefinitions: { address: { type: 'address', fields: [city, city] } } }, ['address']), /Duplicate/)
  assert.throws(() => resolveFormMetadata({ ...raw, componentDefinitions: { address: { type: 'address', fields: [primary] } } }, ['address']), /Invalid primitive/)
})

test('mandatory and optional instances share the existing validator', () => {
  const config = resolveFormMetadata(raw, ['address'])
  const values = { 'primaryAddress.city': 'Tirupati', 'primaryAddress.country': 'India' }
  assert.equal(validateForm(getValidationFields(config, [], true, values), values).isValid, true)
  const partial = { ...values, 'shippingAddress.city': 'Hyderabad' }
  const invalid = validateForm(getValidationFields(config, [], true, partial), partial)
  assert.equal(invalid.firstInvalidField, 'shippingAddress.country')
  assert.match(invalid.errors['shippingAddress.country'], /Shipping Address/)
  assert.equal(validateForm(getValidationFields(config, [], false, {}), {}).firstInvalidField, 'primaryAddress.city')
})

test('local values survive saved record refresh but are excluded from save payload', () => {
  const config = resolveFormMetadata(raw, ['address'])
  const initial = buildInitialValues(config, null)
  assert.equal(initial['primaryAddress.city'], '')
  const previous = { ...initial, 'primaryAddress.city': 'Tirupati', 'shippingAddress.city': 'Hyderabad', name: 'Old' }
  const retained = retainComponentValues(config, { ...initial, name: 'Saved' }, previous)
  assert.equal(retained.name, 'Saved')
  assert.equal(retained['primaryAddress.city'], 'Tirupati')
  assert.equal(retained['shippingAddress.city'], 'Hyderabad')
  assert.equal(JSON.stringify(toSavePayload(retained, [], config)).includes('Address.city'), false)
})

test('API dependencies and bindings are scoped to their own instance', async () => {
  const parent = { ...country, options: undefined, dataSource: { method: 'GET', url: '/api/v1/categories', responseMapping: { items: 'items', value: 'id', label: 'name' } } }
  const child = { ...city, type: 'list', dependsOn: ['country'], dataSource: { method: 'GET', url: '/api/v1/categories/{id}/dependent-options', pathParameters: { id: '$country' }, queryParameters: { literal: 'fixed' }, responseMapping: { items: 'items', value: 'id', label: 'label' } } }
  const config = resolveFormMetadata({ ...raw, componentDefinitions: { address: { type: 'address', fields: [parent, child] } } }, ['address'])
  const primaryChild = config.fields.find(field => field.key === 'primaryAddress.city')
  assert.deepEqual(primaryChild.dependsOn, ['primaryAddress.country'])
  assert.equal(primaryChild.dataSource.pathParameters.id, '$primaryAddress.country')
  assert.equal(primaryChild.dataSource.queryParameters.literal, 'fixed')
  assert.deepEqual(affectedApiFields(config.fields, 'shippingAddress.country').map(field => field.key), ['shippingAddress.city'])
  const result = await loadApiFields(config.fields, { 'primaryAddress.country': '1', 'shippingAddress.country': '2' }, async (source, values) => {
    if (!source.pathParameters) return [{ value: '1', label: 'One' }, { value: '2', label: 'Two' }]
    const id = values[source.pathParameters.id.slice(1)]
    return [{ value: id + '0', label: id }]
  })
  assert.equal(result.state['primaryAddress.city'].options[0].value, '10')
  assert.equal(result.state['shippingAddress.city'].options[0].value, '20')
})

test('unknown and circular dependencies are rejected before requests', () => {
  const source = { method: 'GET', url: '/api/v1/categories', responseMapping: { items: 'items', value: 'id', label: 'name' } }
  const child = { ...country, dependsOn: ['missing'], dataSource: source }
  assert.throws(() => resolveFormMetadata({ ...raw, componentDefinitions: { address: { type: 'address', fields: [child] } } }, ['address']), /Unknown component dependency/)
  assert.throws(() => resolveFormMetadata({ ...raw, componentDefinitions: { address: { type: 'address', fields: [{ ...child, dependsOn: ['country'] }] } } }, ['address']), /Circular/)
})
