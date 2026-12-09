import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveProject } from '../src/extensions/metadata.ts'
import { validateResult } from '../src/extensions/MethodExecutor.ts'
import { buildContext } from '../src/extensions/ContextBuilder.ts'
const extension = { code:'CALC', type:'Method', module:'./ExtensionMethods', exportName:'calculateDiscount', label:'Calculate', event:'onChange', fieldKey:'orderAmount', allowedUpdates:['discountAmount'] }
const config = { tenantId:2, projectCode:'PNG', containerName:'pngProject', remoteEntryPath:'http://localhost:3001/remoteEntry.js', version:'1.0.0', contractVersion:1, extensions:[extension,{code:'FIELDS',type:'Component',module:'./Panel',exportName:'default',label:'Fields',draftFields:[{key:'discountAmount',defaultValue:'',editable:false}]}] }
test('metadata resolves correct tenant and rejects mismatches and duplicates', () => {
  assert.equal(resolveProject(config,2),config)
  assert.equal(resolveProject(null,1),null)
  assert.throws(()=>resolveProject(config,3))
  assert.throws(()=>resolveProject({...config,extensions:[extension,extension]},2))
})
test('result permits only configured synthetic fields', () => {
  assert.equal(validateResult({success:true,fieldUpdates:{discountAmount:'100'}},extension,['discountAmount']).success,true)
  assert.throws(()=>validateResult({success:true,fieldUpdates:{name:'changed'}},extension,['discountAmount']))
  assert.throws(()=>validateResult({success:'yes'},extension,['discountAmount']))
})
test('context contains immutable snapshot and event details', () => {
  const values={name:'Example'}
  const context=buildContext(config,values,'onChange','name','Old','Example')
  values.name='Changed'
  assert.equal(context.formData.name,'Example')
  assert.equal(context.event.previousValue,'Old')
  assert.equal(Object.isFrozen(context.formData),true)
})
