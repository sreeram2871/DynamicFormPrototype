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
  const [methodError, setMethodError] = useState('')
  const [configurationAttempt, setConfigurationAttempt] = useState(0)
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
    setReady(false)
    setError('')
    void getProjectConfig().then(raw => {
      const resolved = resolveProject(raw, getPrototypeTenantId())
      if (resolved) remoteLoader.validateRemotePath(resolved)
      if (active) { setProject(resolved); setReady(true) }
    }).catch(cause => {
      console.error('[Project configuration] Load failed', cause)
      if (active) setError('Some workspace information is unavailable. Retry to continue.')
    })
    return () => { active = false; revision.current++ }
  }, [enabled, configurationAttempt])
  useEffect(() => {
    const off = bus.subscribe('project:approvalCompleted', detail => setEventMessage(detail.status === 'approved' ? 'Review marked approved for this session. Not saved.' : ''))
    return off
  }, [bus])

  async function dispatch(type: EventType, values: Record<string, string>, fieldKey?: string,
    previousValue?: string, currentValue?: string) {
    if (!project) return
    const methods = project.extensions.filter(e => e.type === 'Method' && e.event === type &&
      (!e.fieldKey || e.fieldKey === fieldKey))
    if (!methods.length) return
    const request = ++revision.current
    busyRef.current = true
    setBusy(true)
    setMethodError('')
    try {
      let next = { ...draftRef.current }
      for (const method of methods) {
        const result = await executeMethod(remoteLoader, project, method,
          buildContext(project, { ...values, ...next }, type, fieldKey, previousValue, currentValue))
        if (request !== revision.current) return
        if (!result.success) {
          setMethodError(result.message ?? 'Check the order details.')
          return
        }
        next = { ...next, ...result.fieldUpdates }
      }
      draftRef.current = next
      setDraft(next)
      bus.publish('project:calculationCompleted', { status: 'completed' })
    } catch (e) {
      console.error('[Project calculation] Failed', e)
      if (request === revision.current) setMethodError('Unable to calculate totals. Change the order details to retry.')
    }
    finally { if (request === revision.current) { busyRef.current = false; setBusy(false) } }
  }

  function changeDraft(key: string, value: string, values: Record<string, string>) {
    if (!['orderAmount', 'customerType'].includes(key)) return
    const previous = draftRef.current[key]
    draftRef.current = { ...draftRef.current, [key]: value, discountAmount: '', netAmount: '' }
    setDraft(draftRef.current)
    bus.publish('form:valuesChanged', { fieldKey: key, previousValue: previous ?? '', currentValue: value })
    void dispatch('onChange', values, key, previous, value)
  }

  async function beforeSave(values: Record<string, string>) {
    if (!enabled) return
    if (!ready || busyRef.current) throw new Error('Project configuration or calculation is not ready.')
    if (!project) return
    for (const method of project.extensions.filter(e => e.type === 'Method' && e.event === 'beforeSave')) {
      let result
      try {
        result = await executeMethod(remoteLoader, project, method,
          buildContext(project, { ...values, ...draftRef.current }, 'beforeSave'))
      } catch (cause) {
        console.error('[Project validation] Failed', cause)
        throw new Error('Unable to verify the form. Please try saving again.')
      }
      if (!result.success || Object.keys(result.validationErrors ?? {}).length)
        throw new Error(Object.values(result.validationErrors ?? {}).join(' ') || result.message || 'Project validation failed.')
    }
  }

  return { project, ready, error, methodError, draft, busy, eventMessage, bus, changeDraft, beforeSave,
    retryConfiguration() { setConfigurationAttempt(value => value + 1) },
    onCoreChange(key: string, previous: string, value: string, values: Record<string, string>) {
      if (!project) return
      bus.publish('form:valuesChanged', { fieldKey: key, previousValue: previous, currentValue: value })
      void dispatch('onChange', values, key, previous, value)
    },
    afterSave() { if (project) bus.publish('form:saved', { status: 'saved' }) },
  }
}
