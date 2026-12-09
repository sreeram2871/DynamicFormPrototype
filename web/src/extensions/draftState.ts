import type { EventType, ProjectConfig } from './contracts'

/** Initializes metadata-owned fields without allowing collisions with core data. */
export function createDraft(project: ProjectConfig, core: Record<string,string>): Record<string,string> {
  const draft: Record<string,string> = Object.create(null)
  for (const e of project.extensions) for (const field of e.draftFields ?? []) {
    if (Object.hasOwn(core,field.key) || Object.hasOwn(draft,field.key)) throw new Error('Draft field conflicts with form.')
    draft[field.key] = field.defaultValue
  }
  return draft
}
export function isEditable(project: ProjectConfig, key: string) {
  return project.extensions.some(e => e.draftFields?.some(f => f.key === key && f.editable))
}
export function boundMethods(project: ProjectConfig, type: EventType, key?: string) {
  return project.extensions.filter(e => e.type === 'Method' && e.event === type &&
    (type === 'onClick' ? e.actionKey === key : !e.fieldKey || e.fieldKey === key))
    .sort((a,b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.code.localeCompare(b.code))
}
export function invalidateDraft(draft: Record<string,string>, keys: string[]) {
  return { ...draft, ...Object.fromEntries(keys.filter(k => Object.hasOwn(draft,k)).map(k => [k,''])) }
}
