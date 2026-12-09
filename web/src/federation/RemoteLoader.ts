import type { FederationRuntime, ModuleExports, RemoteContainer, RemoteDefinition } from './federationTypes.ts'
import { RemoteLoadError } from './RemoteLoadError.ts'

/** Loads trusted, configured Webpack containers and caches successful work per page. */
export class RemoteLoader {
  private readonly runtime: FederationRuntime
  private readonly containers = new Map<string, Promise<RemoteContainer>>()
  private readonly locations = new Map<string, string>()
  private readonly modules = new Map<string, Promise<ModuleExports>>()
  private shareScope?: Promise<unknown>

  constructor(runtime: FederationRuntime) { this.runtime = runtime }

  validateRemotePath(remote: RemoteDefinition): string {
    if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(remote.containerName))
      throw new RemoteLoadError('INVALID_CONTAINER', 'Invalid container name.')
    const path = remote.remoteEntryPath
    if (typeof path !== 'string' || /[%\\?#]/.test(path) || path.includes('..') || !path.endsWith('/remoteEntry.js'))
      throw new RemoteLoadError('INVALID_PATH', 'Invalid remote entry path.')
    let url: URL
    try { url = new URL(path, this.runtime.origin) } catch { throw new RemoteLoadError('INVALID_PATH', 'Invalid remote entry URL.') }
    const local = this.runtime.origin === 'http://localhost:5173' && ['http://localhost:3001', 'http://localhost:3002'].includes(url.origin) && url.pathname === '/remoteEntry.js'
    const sameOrigin = url.origin === this.runtime.origin && /^\/projects\/[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+\/remoteEntry\.js$/.test(url.pathname)
    if (url.username || url.password || !(local || sameOrigin))
      throw new RemoteLoadError('UNAPPROVED_ORIGIN', 'Remote entry is outside the prototype allowlist.')
    return url.href
  }

  private async initializeShareScope(): Promise<unknown> {
    if (!this.shareScope) {
      this.shareScope = this.runtime.initializeShareScope().catch(error => {
        this.shareScope = undefined
        throw error
      })
    }
    return this.shareScope
  }

  private async loadRemoteEntry(remote: RemoteDefinition, url: string): Promise<RemoteContainer> {
    const scope = await this.initializeShareScope()
    if (this.runtime.getContainer(remote.containerName))
      throw new RemoteLoadError('CONTAINER_COLLISION', 'Container already exists outside this loader. Reload the page.')
    await this.runtime.loadScript(url)
    const candidate = this.runtime.getContainer(remote.containerName) as Partial<RemoteContainer> | undefined
    if (!candidate || typeof candidate.init !== 'function' || typeof candidate.get !== 'function')
      throw new RemoteLoadError('INVALID_CONTAINER', 'Remote container is missing or invalid.')
    const container = candidate as RemoteContainer
    try { await container.init(scope) }
    catch (cause) { throw new RemoteLoadError('CONTAINER_INIT_FAILED', 'Unable to initialize ' + remote.containerName + ': ' + String(cause)) }
    return container
  }

  private getContainer(remote: RemoteDefinition): Promise<RemoteContainer> {
    const url = this.validateRemotePath(remote)
    const previous = this.locations.get(remote.containerName)
    if (previous && previous !== url)
      throw new RemoteLoadError('VERSION_CONFLICT', 'Changing a loaded remote version requires a full page reload.')
    const cached = this.containers.get(remote.containerName)
    if (cached) return cached
    this.locations.set(remote.containerName, url)
    const pending = this.loadRemoteEntry(remote, url).catch(error => {
      this.containers.delete(remote.containerName)
      if (!this.runtime.getContainer(remote.containerName)) this.locations.delete(remote.containerName)
      throw error
    })
    this.containers.set(remote.containerName, pending)
    return pending
  }

  async loadModule(remote: RemoteDefinition, module: string): Promise<ModuleExports> {
    if (!/^\.\/[A-Za-z][A-Za-z0-9_/-]{0,99}$/.test(module) || module.includes('//'))
      throw new RemoteLoadError('INVALID_MODULE', 'Invalid exposed module name.')
    const url = this.validateRemotePath(remote)
    const key = JSON.stringify([remote.containerName, url, module])
    const cached = this.modules.get(key)
    if (cached) return cached
    const pending = (async () => {
      const container = await this.getContainer(remote)
      const factory = await container.get(module)
      if (typeof factory !== 'function') throw new RemoteLoadError('INVALID_FACTORY', 'Invalid module factory.')
      const exports = factory()
      if (!exports || typeof exports !== 'object')
        throw new RemoteLoadError('INVALID_EXPORTS', 'Invalid module exports.')
      return exports as ModuleExports
    })().catch(error => { this.modules.delete(key); throw error })
    this.modules.set(key, pending)
    return pending
  }

  async getModuleExport(remote: RemoteDefinition, module: string, name: string): Promise<unknown> {
    const exports = await this.loadModule(remote, module)
    if (!Object.hasOwn(exports, name)) throw new RemoteLoadError('MISSING_EXPORT', 'Configured export is missing.')
    return exports[name]
  }
}
