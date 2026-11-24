import assert from 'node:assert/strict'
import test from 'node:test'
import { buildGridValues, toGridPayload, removeGridRow, validateGrids, saveLocalGridRow } from '../src/gridValues.ts'
import { toSavePayload } from '../src/formValues.ts'
const field={key:'city',label:'City',required:true,type:'text',default:''}
const grid={instance:{key:'addresses',label:'Addresses',type:'grid',componentKey:'address',required:true,columns:[]},definition:{type:'address',fields:[field]}}
const config={fields:[],dynamicFields:[],categories:[],controllingFields:[],grids:[grid,{...grid,instance:{...grid.instance,key:'other',required:false}}]}
const row={rowId:'one',componentKey:'address',values:{city:'Tirupati',historical:'keep'}}
const record={grids:[{gridKey:'addresses',rows:[row]},{gridKey:'other',rows:[{...row,rowId:'two'}]}]}
test('restores independent row objects and empty configured collections',()=>{
 const values=buildGridValues(config,record)
 values.addresses[0].values.city='Changed'
 assert.equal(record.grids[0].rows[0].values.city,'Tirupati')
 assert.equal(values.other[0].values.city,'Tirupati')
 assert.deepEqual(buildGridValues(config,null),{addresses:[],other:[]})
})
test('payload excludes historical keys but includes configured hidden fields and explicit empty collections',()=>{
 const values=buildGridValues(config,record)
 values.other=[]
 const payload=toGridPayload(config,values)
 assert.deepEqual(payload,[{gridKey:'addresses',rows:[{rowId:'one',componentKey:'address',values:{city:'Tirupati'}}]},{gridKey:'other',rows:[]}])
 assert.equal(values.addresses[0].values.historical,'keep')
 assert.deepEqual(toSavePayload({},[],config,values).grids,payload)
})
test('row removal is immutable and isolated',()=>{
 const values=buildGridValues(config,record)
 const next=removeGridRow(values,'addresses','one')
 assert.equal(values.addresses.length,1)
 assert.equal(next.addresses.length,0)
 assert.equal(next.other.length,1)
})
test('required grids and child fields produce stable error paths',()=>{
 assert.ok(validateGrids(config,{}).addresses)
 assert.ok(validateGrids(config,{addresses:[{...row,values:{city:' '}}]} )['addresses.one.city'])
 assert.deepEqual(Object.keys(validateGrids(config,buildGridValues(config,record))),[])
})

test('local insert and edit preserve other rows, order and original state',()=>{
 const values=buildGridValues(config,record)
 const inserted=saveLocalGridRow(config,values,'addresses',{...row,rowId:'new-row'},false)
 const edited=saveLocalGridRow(config,inserted,'addresses',{...row,values:{city:'Mysore'}},true)
 assert.deepEqual(edited.addresses.map(item=>item.rowId),['one','new-row'])
 assert.equal(edited.addresses[0].values.city,'Mysore')
 assert.equal(values.addresses[0].values.city,'Tirupati')
 assert.equal(edited.other,values.other)
})
test('local row save rejects cross-grid collisions, missing edits and row limit',()=>{
 const values=buildGridValues(config,record)
 assert.throws(()=>saveLocalGridRow(config,values,'addresses',{...row,rowId:'TWO'},false))
 assert.throws(()=>saveLocalGridRow(config,values,'addresses',{...row,rowId:'missing'},true))
 const full={...values,addresses:Array.from({length:100},(_,i)=>({...row,rowId:'row-'+i}))}
 assert.throws(()=>saveLocalGridRow(config,full,'addresses',{...row,rowId:'extra'},false))
 assert.equal(saveLocalGridRow(config,full,'addresses',{...row,rowId:'row-0'},true).addresses.length,100)
})
