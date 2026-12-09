import { useEffect, useRef, useState } from 'react'
import { getProjectConfig, getPrototypeTenantId } from '../api/formApi'
import type { EventType, ProjectConfig } from './contracts'
import { resolveProject } from './metadata'
import { buildContext } from './ContextBuilder'
import { executeMethod } from './MethodExecutor'
import { remoteLoader } from '../federation/federationRuntime'
import { EventBus } from './EventBus'

const initialDraft = { orderAmount: '10000', customerType: 'Retail', discountAmount: '', netAmount: '' }

/** Optional extension orchestration; ordinary form startup does not fetch project metadata. */
export function useProjectExtensions(enabled: boolean) {
  const [project, setProject] = useState<ProjectConfig | null>(null)
  const [ready, setReady] = useState(!enabled)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Record<string, string>>(initialDraft)
  const draftRef = useRef<Record<string, string>>({ ...initialDraft })
  const revision = useRef(0)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [eventMessage, setEventMessage] = useState('')
  const [bus] = useState(() => new EventBus())
  useEffect(() => {
    if (!enabled) return
    let active = true
    void getProjectConfig().then(raw => {
      const resolved = resolveProject(raw, getPrototypeTenantId())
      if (resolved) remoteLoader.validateRemotePath(resolved)
      if (active) { setProject(resolved); setReady(true) }
    }).catch(() => { if (active) setError('Project configuration unavailable. Reload or use the ordinary form.') })
    return () => { active = false; revision.current++ }
  }, [enabled])
  useEffect(() => {
    const off = bus.subscribe('project:approvalCompleted', detail => setEventMessage('Approval event: ' + detail.status))
    return off
  }, [bus])

  async function dispatch(type: EventType, values: Record<string, string>, fieldKey?: string,
    previousValue?: string, currentValue?: string) {
    if (!project) return
    const request = ++revision.current
    const methods = project.extensions.filter(e => e.type === 'Method' && e.event === type &&
      (!e.fieldKey || e.fieldKey === fieldKey))
    if (!methods.length) { busyRef.current = false; setBusy(false); return }
    busyRef.current = true
    setBusy(true)
    setError('')
    try {
      let next = { ...draftRef.current }
      for (const method of methods) {
        const result = await executeMethod(remoteLoader, project, method,
          buildContext(project, { ...values, ...next }, type, fieldKey, previousValue, currentValue))
        if (request !== revision.current) return
        if (!result.success) throw new Error(result.message ?? 'Project calculation failed.')
        next = { ...next, ...result.fieldUpdates }
      }
      draftRef.current = next
      setDraft(next)
      bus.publish('project:calculationCompleted', { status: 'completed' })
    } catch (e) { if (request === revision.current) setError(e instanceof Error ? e.message : 'Project method failed.') }
    finally { if (request === revision.current) { busyRef.current = false; setBusy(false) } }
  }

  function changeDraft(key: string, value: string, values: Record<string, string>) {
    if (!['orderAmount', 'customerType'].includes(key)) return
    const previous = draftRef.current[key]
    draftRef.current = { ...draftRef.current, [key]: value, discountAmount: '', netAmount: '' }
    setDraft(draftRef.current)
    bus.publish('form:valuesChanged', { fieldKey: key, previousValue: previous, currentValue: value })
    void dispatch('onChange', values, key, previous, value)
  }

  async function beforeSave(values: Record<string, string>) {
    if (!enabled) return
    if (!ready || busyRef.current) throw new Error('Project configuration or calculation is not ready.')
    if (!project) return
    for (const method of project.extensions.filter(e => e.type === 'Method' && e.event === 'beforeSave')) {
      const result = await executeMethod(remoteLoader, project, method,
        buildContext(project, { ...values, ...draftRef.current }, 'beforeSave'))
      if (!result.success || Object.keys(result.validationErrors ?? {}).length)
        throw new Error(Object.values(result.validationErrors ?? {}).join(' ') || result.message || 'Project validation failed.')
    }
  }

  return { project, ready, error, draft, busy, eventMessage, bus, changeDraft, beforeSave,
    onCoreChange(key: string, previous: string, value: string, values: Record<string, string>) {
      if (!project) return
      bus.publish('form:valuesChanged', { fieldKey: key, previousValue: previous, currentValue: value })
      void dispatch('onChange', values, key, previous, value)
    },
    afterSave() { if (project) bus.publish('form:saved', { status: 'saved' }) },
  }
}
