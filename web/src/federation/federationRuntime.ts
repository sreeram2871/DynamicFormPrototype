import { RemoteLoader } from './RemoteLoader'
import { RemoteLoadError } from './RemoteLoadError'
import type { FederationRuntime } from './federationTypes'

declare const __webpack_init_sharing__: (scope: string) => Promise<void>
declare const __webpack_share_scopes__: { default: unknown }

/** Browser adapter; the loader itself is independent of DOM and Webpack globals. */
const runtime: FederationRuntime = {
  origin: window.location.origin,
  getContainer: name => Object.hasOwn(window, name) ? (window as unknown as Record<string, unknown>)[name] : undefined,
  async initializeShareScope() {
    if (typeof __webpack_init_sharing__ !== 'function' || typeof __webpack_share_scopes__ === 'undefined')
      throw new RemoteLoadError('RUNTIME_UNAVAILABLE', 'Webpack sharing runtime is unavailable. Start the core with npm run dev:core.')
    await __webpack_init_sharing__('default')
    const scope = __webpack_share_scopes__.default
    if (!scope) throw new RemoteLoadError('SHARE_SCOPE_UNAVAILABLE', 'Webpack default share scope is unavailable.')
    return scope
  },
  loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script')
      // Cross-origin classic scripts must use CORS to satisfy remote resource policy.
      if (new URL(url, window.location.href).origin !== window.location.origin)
        script.crossOrigin = 'anonymous'
      script.src = url
      script.async = true
      const finish = (error?: Error) => {
        window.clearTimeout(timeout)
        script.onload = null
        script.onerror = null
        if (error) { script.remove(); reject(error) }
        else resolve()
      }
      const timeout = window.setTimeout(() => finish(new RemoteLoadError('TIMEOUT', 'Remote entry timed out.')), 15000)
      script.onload = () => finish()
      script.onerror = () => finish(new RemoteLoadError('SCRIPT_ERROR', 'Remote entry could not be loaded: ' + url))
      document.head.appendChild(script)
    })
  },
}
export const remoteLoader = new RemoteLoader(runtime)
