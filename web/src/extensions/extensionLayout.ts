import type { ExtensionDefinition, ProjectConfig } from './contracts'

/** Only explicitly placed business modules appear in the application. Technical
 * exposures remain available to the separate federation diagnostic page. */
export function extensionsAt(project: ProjectConfig | null, placement: 'afterFields' | 'beforeSave' | 'navigation'): ExtensionDefinition[] {
  return (project?.extensions ?? []).filter(item => item.placement === placement &&
    item.type === (placement === 'navigation' ? 'Page' : 'Component'))
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.code.localeCompare(b.code))
}
