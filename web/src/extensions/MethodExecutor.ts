import type { ExtensionContext, ExtensionDefinition, ExtensionResult, ProjectConfig } from './contracts'
import type { RemoteLoader } from '../federation/RemoteLoader'

function stringMap(value: unknown): value is Record<string, string> {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.entries(value).every(([key, text]) => /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(key) &&
      !['constructor', 'prototype', '__proto__'].includes(key) && typeof text === 'string' && text.length <= 1000)
}

/** Validates remote results and limits field updates to the configured draft fields. */
export function validateResult(raw: unknown, extension: ExtensionDefinition, draftKeys: readonly string[]): ExtensionResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid extension result.')
  const result = raw as ExtensionResult
  if (typeof result.success !== 'boolean' ||
      (result.message !== undefined && (typeof result.message !== 'string' || result.message.length > 1000)) ||
      (result.validationErrors !== undefined && !stringMap(result.validationErrors)) ||
      (result.fieldUpdates !== undefined && (!stringMap(result.fieldUpdates) ||
        Object.keys(result.fieldUpdates).some(key => !extension.allowedUpdates?.includes(key) ||
          !draftKeys.includes(key)))))
    throw new Error('Invalid extension result or unauthorized field update.')
  return result
}

/** Loads and invokes a configured method; a timeout cannot interrupt synchronous remote JavaScript. */
export async function executeMethod(loader: RemoteLoader, project: ProjectConfig,
  extension: ExtensionDefinition, context: ExtensionContext): Promise<ExtensionResult> {
  if (extension.type !== 'Method') throw new Error('Expected a configured method.')
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      (async () => {
        const method = await loader.getModuleExport(project, extension.module, extension.exportName)
        if (typeof method !== 'function') throw new Error('Configured export is not a method.')
        return validateResult(await method(context), extension, project.extensions.flatMap(e => (e.draftFields ?? []).map(f => f.key)))
      })(),
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('Extension timed out.')), 20000) }),
    ])
  } finally { if (timeout !== undefined) clearTimeout(timeout) }
}
