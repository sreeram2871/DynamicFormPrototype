import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extensionsAt } from '../src/extensions/extensionLayout.ts'
import { resolveProject } from '../src/extensions/metadata.ts'
const component = (code, placement, displayOrder) => ({code,placement,displayOrder,type:'Component',module:'./Example',exportName:'default',label:code})
const project = {tenantId:2,projectCode:'PNG',containerName:'pngProject',remoteEntryPath:'http://localhost:3001/remoteEntry.js',version:'1.0.0',contractVersion:1,extensions:[component('WELCOME','hidden',0),component('UNPLACED',undefined,0),component('B','beforeSave',20),component('A','beforeSave',10),{...component('APPROVAL','navigation',1),type:'Page'}]}
test('business placement excludes hidden and unplaced technical modules and sorts by order',()=> {
  assert.deepEqual(extensionsAt(resolveProject(project,2),'beforeSave').map(e=>e.code),['A','B'])
  assert.deepEqual(extensionsAt(project,'navigation').map(e=>e.code),['APPROVAL'])
  assert.deepEqual(extensionsAt(null,'beforeSave'),[])
})
test('metadata rejects invalid placement and display order',()=> {
  assert.throws(()=>resolveProject({...project,extensions:[component('X','navigation',0)]},2))
  assert.throws(()=>resolveProject({...project,extensions:[component('X','beforeSave',-1)]},2))
})
