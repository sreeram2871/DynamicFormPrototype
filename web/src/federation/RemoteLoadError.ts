export class RemoteLoadError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
    this.name = 'RemoteLoadError'
  }
}

/** A loaded or incompatible container cannot be safely replaced within the current page. */
export function requiresReload(error: unknown): boolean {
  return error instanceof RemoteLoadError &&
    ['CONTAINER_COLLISION','CONTAINER_INIT_FAILED','VERSION_CONFLICT','RUNTIME_UNAVAILABLE','SHARE_SCOPE_UNAVAILABLE'].includes(error.code)
}
