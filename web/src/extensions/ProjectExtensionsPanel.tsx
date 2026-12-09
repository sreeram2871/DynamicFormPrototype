import { useState } from 'react'
import { buildContext } from './ContextBuilder'
import { RemoteExtension } from './RemoteExtension'
import type { useProjectExtensions } from './useProjectExtensions'

export function ProjectExtensionsPanel({ extensions, values, disabled }: {
  extensions: ReturnType<typeof useProjectExtensions>
  values: Record<string, string>
  disabled: boolean
}) {
  const [page, setPage] = useState('')
  const { project, ready, error, busy, draft, eventMessage, bus } = extensions
  if (!ready) return <p role={error ? 'alert' : 'status'}>{error || 'Loading project configuration…'}</p>
  if (!project) return <p>Core only — no active project configured for this tenant.</p>
  const context = buildContext(project, { ...values, ...draft }, 'onLoad')
  const pages = project.extensions.filter(e => e.type === 'Page')
  const components = project.extensions.filter(e => e.type === 'Component')
  const props = { project, context,
    onChange: (key: string, value: string) => { if (!disabled) extensions.changeDraft(key, value, values) },
    publish: (type: string, detail: Record<string, string>) => { if (!disabled) bus.publish(type, detail) },
  }
  return <section aria-label="Project extensions">
    <h2>Project extensions — {project.projectCode} {project.version}</h2>
    <p>Development prototype · tenant {project.tenantId}</p>
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">Executing project method…</p>}
    {eventMessage && <p role="status">{eventMessage}</p>}
    <fieldset disabled={disabled}>
      <legend>Project navigation</legend>
      <button type="button" onClick={() => setPage('')}>Form extensions</button>
      {pages.map(e => <button key={e.code} type="button" onClick={() => setPage(e.code)}>{e.label}</button>)}
      {(page ? pages.filter(e => e.code === page) : components).map(e =>
        <RemoteExtension key={e.code} extension={e} {...props} />)}
    </fieldset>
  </section>
}
