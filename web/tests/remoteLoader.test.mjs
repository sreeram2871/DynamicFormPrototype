import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RemoteLoader } from '../src/federation/RemoteLoader.ts'
const remote = { containerName: 'pngProject', remoteEntryPath: 'http://localhost:3001/remoteEntry.js' }
function fixture() {
  let loaded = false
  const calls = { script: 0, init: 0, get: 0 }
  const container = {
    async init() { calls.init++ },
    async get(module) { calls.get++; if (module !== './SampleMethods') throw Error('missing module'); return () => ({ multiplyByTwo: n => n * 2 }) },
  }
  const loader = new RemoteLoader({
    origin: 'http://localhost:5173',
    async loadScript() { calls.script++; loaded = true },
    getContainer() { return loaded ? container : undefined },
    async initializeShareScope() { return {} },
  })
  return { loader, calls }
}
test('concurrent module loads share one script, initialization and factory', async () => {
  const { loader, calls } = fixture()
  const [a,b] = await Promise.all([loader.loadModule(remote,'./SampleMethods'),loader.loadModule(remote,'./SampleMethods')])
  assert.equal(a,b)
  assert.equal(a.multiplyByTwo(100),200)
  assert.deepEqual(calls,{script:1,init:1,get:1})
})
test('invalid origins and paths are rejected before script loading', async () => {
  const { loader,calls } = fixture()
  for (const path of ['https://example.org/remoteEntry.js','/projects/PNG/../remoteEntry.js','http://localhost:3001/other/remoteEntry.js']) {
    await assert.rejects(loader.loadModule({...remote,remoteEntryPath:path},'./SampleMethods'))
  }
  assert.equal(calls.script,0)
})
test('missing module and export fail explicitly', async () => {
  const {loader} = fixture()
  await assert.rejects(loader.loadModule(remote,'./Missing'))
  await assert.rejects(loader.getModuleExport(remote,'./SampleMethods','missing'),/missing/i)
})
test('changing container version in a loaded page is rejected', async () => {
  const {loader} = fixture()
  await loader.loadModule(remote,'./SampleMethods')
  await assert.rejects(loader.loadModule({...remote,remoteEntryPath:'/projects/PNG/2.0.0/remoteEntry.js'},'./SampleMethods'),/reload/i)
})
