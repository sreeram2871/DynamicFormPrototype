import assert from 'node:assert/strict'
import test from 'node:test'
import {createComponentDraft,changeDraftValue,validateComponentDraft,buildDraftRow} from '../src/componentDraft.ts'
const parent={key:'category',label:'Category',type:'list',required:true,default:'',options:['6','7']}
const child={key:'child',label:'Child',type:'list',required:true,default:'',dependsOn:['category'],dataSource:{method:'GET',url:'/api/v1/categories/{id}/dependent-options',pathParameters:{id:'$category'},responseMapping:{items:'items',value:'id',label:'label'}}}
const city={key:'city',label:'City',type:'text',required:true,default:'Tirupati'}
const grid={instance:{key:'addresses',label:'Addresses',type:'grid',componentKey:'address',required:false,columns:[]},definition:{type:'address',fields:[parent,child,city]}}
const prefix='addresses.editor.'
test('draft defaults and required row semantics are independent of optional grid',()=>{
 const {component,values}=createComponentDraft(grid)
 assert.equal(component.instance.required,true)
 assert.equal(values[prefix+'city'],'Tirupati')
 assert.equal(component.fields[1].dataSource.pathParameters.id,'$'+prefix+'category')
 assert.equal(child.dataSource.pathParameters.id,'$category')
})
test('edit draft is isolated and cascades clear dependent values',()=>{
 const original={rowId:'one',componentKey:'address',values:{category:'6',child:'8',city:'Mysore',historical:'keep'}}
 const {component,values}=createComponentDraft(grid,original)
 const next=changeDraftValue(component,values,prefix+'category','7')
 assert.equal(next.values[prefix+'child'],'')
 assert.equal(values[prefix+'child'],'8')
 assert.equal(original.values.child,'8')
 const edited=buildDraftRow(grid,next.values,'ignored',original)
 assert.equal(edited.rowId,'one')
 assert.equal(edited.values.historical,'keep')
 assert.equal(edited.values.category,'7')
})
test('draft validates mandatory, static and API options',()=>{
 const {component,values}=createComponentDraft(grid)
 assert.ok(validateComponentDraft(component,values,{})[prefix+'category'])
 const selected={...values,[prefix+'category']:'invalid',[prefix+'child']:'8'}
 assert.ok(validateComponentDraft(component,selected,{})[prefix+'category'])
 assert.ok(validateComponentDraft(component,selected,{})[prefix+'child'])
 selected[prefix+'category']='6'
 assert.deepEqual(Object.keys(validateComponentDraft(component,selected,{[prefix+'child']:{options:[{value:'8',label:'Accounts'}],loading:false,disabled:false}})),[])
})
