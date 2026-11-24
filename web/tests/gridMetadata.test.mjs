import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveFormMetadata } from '../src/componentMetadata.ts'
const city = { key: 'city', label: 'City', type: 'text', required: true, default: '' }
const country = { key: 'country', label: 'Country', type: 'list', required: true, default: '', options: ['India'] }
const grid = { key: 'addresses', label: 'Addresses', type: 'grid', componentKey: 'address', required: true, columns: [{key:'country',label:'Country'}, {key:'city',label:'City'}] }
const raw = { fields: [grid], dynamicFields: [], controllingFields: [], componentDefinitions: { address: { type: 'address', fields: [city,country] } } }
test('grid metadata preserves column order and does not flatten rows into primitive fields', () => {
 const before = JSON.stringify(raw)
 const config = resolveFormMetadata(raw,['address'])
 assert.deepEqual(config.grids[0].instance.columns.map(c=>c.key), ['country','city'])
 assert.equal(config.fields.length,0)
 assert.equal(JSON.stringify(raw),before)
})
test('rejects unknown definitions, columns and duplicate identifiers', () => {
 assert.throws(()=>resolveFormMetadata({...raw,componentDefinitions:{}},['address']),/reference/)
 assert.throws(()=>resolveFormMetadata({...raw,fields:[grid,grid]},['address']),/duplicate/)
 assert.throws(()=>resolveFormMetadata({...raw,fields:[{...grid,columns:[{key:'bad',label:'Bad'}]}]},['address']),/column/)
 assert.throws(()=>resolveFormMetadata({...raw,fields:[{...grid,columns:[grid.columns[0],grid.columns[0]]}]},['address']),/duplicate/)
})
test('standalone components and multiple grids coexist', () => {
 const config=resolveFormMetadata({...raw,fields:[grid,{...grid,key:'other'}, {key:'single',label:'Single',type:'component',componentKey:'address',required:false}]},['address'])
 assert.equal(config.grids.length,2)
 assert.equal(config.components.length,1)
 assert.deepEqual(config.fields.map(f=>f.key),['single.city','single.country'])
})
test('rejects a cyclic dependency in a grid definition', () => {
 const field={...city,type:'list',dependsOn:['city'],dataSource:{method:'GET',url:'/api/v1/categories',responseMapping:{items:'items',value:'id',label:'name'}}}
 assert.throws(()=>resolveFormMetadata({...raw,componentDefinitions:{address:{type:'address',fields:[field,country]}}},['address']),/Circular/)
})
