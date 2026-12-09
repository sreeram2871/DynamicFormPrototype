import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveProject } from '../src/extensions/metadata.ts'
import { createDraft, isEditable, boundMethods, invalidateDraft } from '../src/extensions/draftState.ts'
import { validateResult } from '../src/extensions/MethodExecutor.ts'
import { buildContext } from '../src/extensions/ContextBuilder.ts'
import { EventBus } from '../src/extensions/EventBus.ts'
import { RemoteLoadError, requiresReload } from '../src/federation/RemoteLoadError.ts'

const component={code:'FIELDS',type:'Component',module:'./Panel',exportName:'default',label:'Fields',draftFields:[
  {key:'taxInput',defaultValue:'100',editable:true},{key:'taxTotal',defaultValue:'',editable:false}]}
const method=(event, extra={})=>({code:'M_'+event,type:'Method',module:'./Methods',exportName:'calculate',label:'Method',event,...extra})
const project={tenantId:3,projectCode:'Other',containerName:'otherProject',remoteEntryPath:'/projects/Other/1.0.0/remoteEntry.js',version:'1.0.0',contractVersion:1,
  extensions:[component,method('onLoad',{allowedUpdates:['taxTotal']}),method('onChange',{fieldKey:'taxInput',allowedUpdates:['taxTotal'],invalidates:['taxTotal']}),method('onClick',{actionKey:'calculate',allowedUpdates:['taxTotal']}),method('beforeSave'),method('afterSave')]}
test('another project supplies its own defaults and editable fields',()=>{
  const resolved=resolveProject(project,3)
  assert.deepEqual({...createDraft(resolved,{name:'Test'})},{taxInput:'100',taxTotal:''})
  assert.equal(isEditable(resolved,'taxInput'),true)
  assert.equal(isEditable(resolved,'taxTotal'),false)
  assert.throws(()=>createDraft(resolved,{taxInput:'core value'}),/conflicts/i)
  assert.deepEqual(invalidateDraft({taxInput:'100',taxTotal:'25'},['taxTotal']),{taxInput:'100',taxTotal:''})
})
test('all lifecycle events bind to the configured keys',()=>{
  for (const [type,key] of [['onLoad',undefined],['onChange','taxInput'],['onClick','calculate'],['beforeSave',undefined],['afterSave',undefined]])
    assert.equal(boundMethods(project,type,key).length,1)
  assert.equal(boundMethods(project,'onClick','other').length,0)
  assert.equal(boundMethods(project,'onChange','other').length,0)
  assert.equal(buildContext(project,{},'onClick',undefined,undefined,undefined,'calculate').event.actionKey,'calculate')
})
test('rejects undeclared updates and duplicate draft definitions',()=>{
  assert.throws(()=>resolveProject({...project,extensions:[method('onLoad',{allowedUpdates:['name']})]},3),/undeclared/i)
  assert.throws(()=>resolveProject({...project,extensions:[component,{...component,code:'SECOND'}]},3),/duplicate/i)
  assert.equal(validateResult({success:true,fieldUpdates:{taxTotal:'25'}},project.extensions[1],['taxTotal']).success,true)
  assert.throws(()=>validateResult({success:true,fieldUpdates:{name:'new'}},project.extensions[1],['taxTotal']))
})
test('scoped events deliver frozen payloads and unsubscribe',()=>{
  const bus=new EventBus(), other=new EventBus()
  let received=0
  const off=bus.subscribe('form:saved',detail=>{assert.equal(Object.isFrozen(detail),true);received++})
  other.publish('form:saved',{status:'saved'})
  bus.publish('form:saved',{status:'saved'})
  off()
  bus.publish('form:saved',{status:'saved'})
  assert.equal(received,1)
})
test('reload is required only for poisoned or incompatible runtime states',()=>{
  assert.equal(requiresReload(new RemoteLoadError('CONTAINER_INIT_FAILED','bad sharing')),true)
  assert.equal(requiresReload(new RemoteLoadError('VERSION_CONFLICT','version')),true)
  assert.equal(requiresReload(new RemoteLoadError('SCRIPT_ERROR','offline')),false)
  assert.equal(requiresReload(new Error('ordinary error')),false)
})
