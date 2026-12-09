import { Component, useEffect, useState } from 'react'
import type { ComponentType, ErrorInfo, ReactNode } from 'react'
import type { ExtensionContext, ExtensionDefinition, ProjectConfig } from './contracts'
import type { ProjectEvents } from '../../../packages/extension-contracts/index.ts'
import { requiresReload } from '../federation/RemoteLoadError'
import { remoteLoader } from '../federation/federationRuntime'

type Props = {
  context: ExtensionContext
  onChange: (key: string, value: string) => void
  onAction: (key: string) => void
  events: ProjectEvents
  publish: (type: string, detail: Record<string, string>) => void
}
type LoadedSection = { definition: ExtensionDefinition; View: ComponentType<Props> }

function Unavailable({ retry, reload = false }: { retry: () => void; reload?: boolean }) {
  return <div className="workspace-unavailable" role="alert">
    <strong>Additional information is temporarily unavailable.</strong>
    <p>Your existing form information has been retained.</p>
    {reload && <p>Reloading will discard unsaved changes.</p>}
    <button className="workspace-secondary" type="button" onClick={reload ? () => { if (window.confirm('Reload and discard unsaved changes?')) window.location.reload() } : retry}>{reload ? 'Reload page' : 'Retry'}</button>
  </div>
}

class ExtensionErrorBoundary extends Component<{ children: ReactNode; retry: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Project UI] Rendering failed', error, info.componentStack)
  }
  render() { return this.state.failed ? <Unavailable retry={this.props.retry} /> : this.props.children }
}

/** Loads one business placement as a group, with one error and retry for the
 * entire placement. A retry does not reload the page or discard form data. */
export function RemoteExtensionGroup({ project, definitions, disabled, ...props }: Props & {
  project: ProjectConfig
  definitions: ExtensionDefinition[]
  disabled: boolean
}) {
  const [loaded, setLoaded] = useState<LoadedSection[] | null>(null)
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setLoaded(null)
    setError(false)
    setReload(false)
    void Promise.all(definitions.map(async definition => {
      try {
        const value = await remoteLoader.getModuleExport(project, definition.module, definition.exportName)
        if (typeof value !== 'function') throw new Error('Configured export is not a component.')
        return { definition, View: value as ComponentType<Props> }
      } catch (cause) {
        console.error('[Project UI] Module load failed', {
          project: project.projectCode, version: project.version, remote: project.remoteEntryPath,
          module: definition.module, exportName: definition.exportName,
        }, cause)
        throw cause
      }
    })).then(result => { if (active) setLoaded(result) })
      .catch(cause => { if (active) { setReload(requiresReload(cause)); setError(true) } })
    return () => { active = false }
  }, [project, definitions, attempt])
  const retry = () => setAttempt(value => value + 1)
  if (error) return <Unavailable retry={retry} reload={reload} />
  if (!loaded) return <p className="workspace-loading" role="status">Loading details…</p>
  return <ExtensionErrorBoundary key={attempt} retry={retry}>
    <fieldset className="workspace-fields" disabled={disabled}>
      {loaded.map(({ definition, View }) => <section className="workspace-section" key={definition.code}>
        <h2>{definition.label}</h2>
        <View {...props} />
      </section>)}
    </fieldset>
  </ExtensionErrorBoundary>
}
