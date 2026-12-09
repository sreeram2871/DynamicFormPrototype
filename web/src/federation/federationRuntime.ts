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
    await __webpack_init_sharing__('default')
    return __webpack_share_scopes__.default
  },
  loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script')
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
      script.onerror = () => finish(new RemoteLoadError('SCRIPT_ERROR', 'Remote entry could not be loaded.'))
      document.head.appendChild(script)
    })
  },
}
export const remoteLoader = new RemoteLoader(runtime)
