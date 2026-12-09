import { Component, useEffect, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import type { ExtensionContext, ExtensionDefinition, ProjectConfig } from './contracts'
import { remoteLoader } from '../federation/federationRuntime'

type Props = {
  context: ExtensionContext
  onChange: (key: string, value: string) => void
  publish: (type: string, detail: Record<string, string>) => void
}
class ExtensionErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <p role="alert">Project extension failed to render.</p> : this.props.children }
}

/** Loads a metadata-selected component or page, ignoring work after unmount. */
export function RemoteExtension({ project, extension, ...props }: Props & {
  project: ProjectConfig; extension: ExtensionDefinition
}) {
  const [Loaded, setLoaded] = useState<ComponentType<Props> | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setLoaded(null)
    setError('')
    void remoteLoader.getModuleExport(project, extension.module, extension.exportName).then(value => {
      if (typeof value !== 'function') throw new Error('Configured export is not a component.')
      if (active) setLoaded(() => value as ComponentType<Props>)
    }).catch(() => { if (active) setError('Unable to load project extension. Check the remote and reload.') })
    return () => { active = false }
  }, [project, extension])
  return <ExtensionErrorBoundary key={extension.code}>
    {error ? <p role="alert">{error}</p> : Loaded ? <Loaded {...props} /> : <p>Loading {extension.label}…</p>}
  </ExtensionErrorBoundary>
}
