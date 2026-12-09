import type { ExtensionDefinition, ProjectConfig } from './contracts'
const events = new Set(['onLoad','onChange','onClick','beforeSave','afterSave'])
const token = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(v) && !['constructor','prototype','__proto__'].includes(v)
function object(v: unknown): v is Record<string, unknown> { return !!v && typeof v === 'object' && !Array.isArray(v) }

/** Rejects inconsistent metadata before any remote code is requested. */
export function resolveProject(raw: unknown, tenantId: number): ProjectConfig | null {
  if (raw === null) return null
  if (!object(raw) || raw.tenantId !== tenantId || !Number.isSafeInteger(tenantId) || tenantId < 1 ||
      raw.contractVersion !== 1 || !token(raw.projectCode) || !token(raw.containerName) ||
      typeof raw.remoteEntryPath !== 'string' || typeof raw.version !== 'string' ||
      !/^\d+\.\d+\.\d+$/.test(raw.version) || !Array.isArray(raw.extensions) || raw.extensions.length > 50)
    throw new Error('Invalid project configuration.')
  const codes = new Set<string>()
  const keys = new Set<string>()
  for (const e of raw.extensions) {
    if (!object(e) || !token(e.code) || codes.has(e.code) ||
        typeof e.type !== 'string' || !['Component','Method','Page'].includes(e.type) ||
        typeof e.module !== 'string' || !/^\.\/[A-Za-z][A-Za-z0-9_/-]{0,99}$/.test(e.module) ||
        !token(e.exportName) || typeof e.label !== 'string' || e.label.length > 100 ||
        (e.event !== undefined && (e.type !== 'Method' || typeof e.event !== 'string' || !events.has(e.event))) ||
        (e.fieldKey !== undefined && !token(e.fieldKey)) ||
        (e.allowedUpdates !== undefined && (!Array.isArray(e.allowedUpdates) || !e.allowedUpdates.every(token))) ||
        (e.placement !== undefined && (typeof e.placement !== 'string' || !['afterFields','beforeSave','navigation','hidden'].includes(e.placement) ||
          (e.type === 'Component' && e.placement === 'navigation') ||
          (e.type === 'Page' && !['navigation','hidden'].includes(e.placement)) ||
          e.type === 'Method')) ||
        (e.displayOrder !== undefined && (typeof e.displayOrder !== 'number' || !Number.isInteger(e.displayOrder) || e.displayOrder < 0 || e.displayOrder > 10000)))
      throw new Error('Invalid extension configuration.')
    if (e.fieldKey !== undefined && e.event !== 'onChange') throw new Error('Invalid field binding.')
    if (e.event === 'onClick' && !token(e.actionKey)) throw new Error('Missing action binding.')
    if (e.actionKey !== undefined && e.event !== 'onClick') throw new Error('Invalid action binding.')
    if (e.invalidates !== undefined && (e.type !== 'Method' || !Array.isArray(e.invalidates) || !e.invalidates.every(token))) throw new Error('Invalid draft invalidation.')
    if (e.draftFields !== undefined) {
      if (e.type !== 'Component' || !Array.isArray(e.draftFields) || e.draftFields.length > 100) throw new Error('Invalid draft definitions.')
      for (const field of e.draftFields) {
        if (!object(field) || !token(field.key) || keys.has(field.key) || typeof field.defaultValue !== 'string' || field.defaultValue.length > 1000 || typeof field.editable !== 'boolean') throw new Error('Invalid or duplicate draft field.')
        keys.add(field.key)
      }
    }
    codes.add(e.code)
  }
  const project = raw as unknown as ProjectConfig
  for (const e of project.extensions) {
    if ([...(e.allowedUpdates ?? []), ...(e.invalidates ?? [])].some(key => !keys.has(key))) throw new Error('Undeclared draft field.')
    if (e.event === 'beforeSave' && (e.allowedUpdates?.length || e.invalidates?.length)) throw new Error('Validation cannot modify draft fields.')
  }
  return project
}
export function findExtension(project: ProjectConfig, code: string, type: ExtensionDefinition['type']): ExtensionDefinition {
  const extension = project.extensions.find(e => e.code === code && e.type === type)
  if (!extension) throw new Error('Configured extension is missing.')
  return extension
}
