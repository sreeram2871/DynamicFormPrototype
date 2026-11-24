import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveGridLabels } from '../src/gridLabels.ts'
const parent = {key:'category',label:'Category',type:'list',required:false,default:'',dataSource:{method:'GET',url:'/api/v1/categories',responseMapping:{items:'items',value:'id',label:'name'}}}
const child = {key:'child',label:'Child',type:'list',required:false,default:'',dependsOn:['category'],dataSource:{method:'GET',url:'/api/v1/categories/{id}/dependent-options',pathParameters:{id:'$category'},responseMapping:{items:'items',value:'id',label:'label'}}}
const rows = [{rowId:'one',componentKey:'address',values:{category:'6',child:'7'}},{rowId:'two',componentKey:'address',values:{category:'7',child:'9'}}]
test('API labels resolve independently without changing identifiers',async()=>{
 const before=JSON.stringify(rows)
 const labels=await resolveGridLabels([parent,child],rows,async(source,values)=>source.pathParameters ? [{value:values.category==='6'?'7':'9',label:values.category==='6'?'Accounts':'Production'}] : [{value:'6',label:'Finance'},{value:'7',label:'Operations'}])
 assert.equal(labels.one.category,'Finance')
 assert.equal(labels.one.child,'Accounts')
 assert.equal(labels.two.child,'Production')
 assert.equal(JSON.stringify(rows),before)
})
test('failed option lookups preserve stored values with unavailable marker',async()=>{
 const labels=await resolveGridLabels([parent,child],rows,async()=>{throw Error('offline')})
 assert.equal(labels.one.category,'6 (unavailable)')
 assert.equal(labels.one.child,'7 (unavailable)')
})
test('static-only definitions issue no option requests',async()=>{
 assert.deepEqual(await resolveGridLabels([{...parent,dataSource:undefined}],rows,async()=>{throw Error('unexpected')}),{})
})
