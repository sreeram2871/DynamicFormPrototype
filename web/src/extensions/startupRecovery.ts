import { RemoteLoadError, requiresReload } from '../federation/RemoteLoadError.ts'

/** Give business users a useful recovery action without exposing raw stack traces. */
export function startupFailureMessage(cause: unknown): string {
  if (requiresReload(cause)) return 'Additional details need a fresh application session.'
  if (cause instanceof RemoteLoadError) {
    if (['SCRIPT_ERROR','TIMEOUT','INVALID_CONTAINER'].includes(cause.code))
      return 'The additional details service is unavailable. Retry initialization when it is running.'
    if (['MISSING_EXPORT','INVALID_MODULE','INVALID_FACTORY','INVALID_EXPORTS'].includes(cause.code))
      return 'The additional details service is not compatible with the current configuration.'
  }
  if (cause instanceof Error && (cause.name === 'ChunkLoadError' || /Loading chunk .* failed/i.test(cause.message)))
    return 'Additional details could not be downloaded. Retry initialization.'
  return 'Unable to initialize additional details. Check the values and retry initialization.'
}
