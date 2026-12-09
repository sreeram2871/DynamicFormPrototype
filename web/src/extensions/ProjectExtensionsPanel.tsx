import { useMemo } from 'react'
import { buildContext } from './ContextBuilder'
import { RemoteExtensionGroup } from './RemoteExtension'
import { extensionsAt } from './extensionLayout'
import type { useProjectExtensions } from './useProjectExtensions'

export type ProjectExtensionsState = ReturnType<typeof useProjectExtensions>

/** Renders configured business sections inside the existing form or page, not
 * a separate technical panel. Stable metadata arrays avoid reloading on edits. */
export function ProjectSections({ extensions, values, disabled, placement, pageCode }: {
  extensions: ProjectExtensionsState
  values: Record<string, string>
  disabled: boolean
  placement: 'afterFields' | 'beforeSave' | 'navigation'
  pageCode?: string
}) {
  const { project, draft, bus, busy, methodError } = extensions
  const definitions = useMemo(() => extensionsAt(project, placement)
    .filter(item => placement !== 'navigation' || item.code === pageCode), [project, placement, pageCode])
  if (!project || !definitions.length || !extensions.draftReady) return null
  const context = buildContext(project, { ...draft, ...values }, 'onLoad')
  return <>
    <RemoteExtensionGroup key={placement + ':' + (pageCode ?? '')} project={project}
      definitions={definitions} context={context} disabled={disabled || (!extensions.ready && busy) || (placement === 'navigation' && !extensions.ready) || (placement === 'navigation' && busy)}
      onChange={(key, value) => { if (!disabled && (extensions.ready || !busy)) extensions.changeDraft(key, value, values) }}
      onAction={key => { if (!disabled) extensions.onAction(key, values) }}
      events={{ publish: (type, detail) => { if (!disabled && extensions.ready) bus.publish(type, detail) }, subscribe: (type, listener) => bus.subscribe(type, listener) }}
      publish={(type, detail) => { if (!disabled && extensions.ready) bus.publish(type, detail) }} />
    {placement === 'beforeSave' && busy && <p className="workspace-loading" role="status">Updating details…</p>}
    {placement === 'beforeSave' && methodError && <p className="field-error" role="alert">{methodError} {extensions.reloadRequired && <button type="button" onClick={extensions.retryConfiguration}>Reload page</button>}</p>}
  </>
}
