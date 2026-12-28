import { useCallback, useEffect, useRef, useState } from 'react'
import { getProjectConfig, getPrototypeTenantId, getSavedProjectData } from '../api/formApi'
import type { EventType, ProjectConfig, ProjectSaveData } from './contracts'
import { resolveProject } from './metadata'
import { buildContext } from './ContextBuilder'
import { executeMethod } from './MethodExecutor'
import { requiresReload } from '../federation/RemoteLoadError'
import { startupFailureMessage } from './startupRecovery'
import { remoteLoader } from '../federation/federationRuntime'
import { EventBus } from './EventBus'
import { boundMethods, createDraft, isEditable, invalidateDraft } from './draftState'

/** Coordinates configured lifecycle methods without modifying core persistence. */
export function useProjectExtensions(enabled: boolean, formReady: boolean, values: Record<string,string>) {
  const [project, setProject] = useState<ProjectConfig | null>(null)
  const [metadataReady, setMetadataReady] = useState(!enabled)
  const [initialized, setInitialized] = useState(false)
  const [draftReady, setDraftReady] = useState(false)
  const [startupError, setStartupError] = useState('')
  const [startupAttempt, setStartupAttempt] = useState(0)
  const initializedDraftProject = useRef<ProjectConfig | null>(null)
  const [error, setError] = useState('')
  const [methodError, setMethodError] = useState('')
  const [reloadRequired, setReloadRequired] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [draft, setDraft] = useState<Record<string,string>>({})
  const draftRef = useRef<Record<string,string>>({})
  const latest = useRef(values)
  useEffect(() => { latest.current = values }, [values])
  const revision = useRef(0)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [eventMessage, setEventMessage] = useState('')
  const [bus] = useState(() => new EventBus())
  const ready = !enabled || (metadataReady && initialized)

  useEffect(() => {
    if (!enabled) return
    let active = true
    setMetadataReady(false)
    setInitialized(false)
    setDraftReady(false)
    setStartupError('')
    initializedDraftProject.current = null
    setProject(null)
    setError('')
    setMethodError('')
    setReloadRequired(false)
    setEventMessage('')
    setDraft({})
    draftRef.current = {}
    busyRef.current = false
    setBusy(false)
    void getProjectConfig().then(raw => {
      const resolved = resolveProject(raw, getPrototypeTenantId())
      if (resolved) remoteLoader.validateRemotePath(resolved)
      if (active) { setProject(resolved); setMetadataReady(true) }
    }).catch(cause => {
      console.error('[Project configuration] Load failed', cause)
      if (active) { setReloadRequired(requiresReload(cause)); setError('Some workspace information is unavailable. Retry to continue.') }
    })
    return () => { active = false; revision.current++ }
  }, [enabled, attempt])
  useEffect(() => bus.subscribe('project:approvalCompleted', detail =>
    setEventMessage(detail.status === 'approved' ? 'Review marked approved for this session. Not saved.' : '')
  ), [bus])

  const dispatch = useCallback(async (current: ProjectConfig, type: EventType,
    core: Record<string,string>, key?: string, previous?: string, value?: string) => {
    const methods = boundMethods(current,type,key)
    if (!methods.length) return
    const request = ++revision.current
    busyRef.current = true
    setBusy(true)
    setMethodError('')
    setReloadRequired(false)
    const updates: Record<string,string> = {}
    let next = invalidateDraft(draftRef.current, methods.flatMap(e => e.invalidates ?? []))
    draftRef.current = next
    setDraft(next)
    try {
      for (const method of methods) {
        let result
        try {
          result = await executeMethod(remoteLoader,current,method,
            buildContext(current,{...next,...core},type,type === 'onChange' ? key : undefined,
              previous,value,type === 'onClick' ? key : undefined))
        } catch (cause) {
          console.error('[Project method] Invocation failed', { project: current.projectCode, version: current.version, event: type, extension: method.code, module: method.module, exportName: method.exportName, remote: current.remoteEntryPath }, cause)
          throw cause
        }
        if (request !== revision.current) return
        if (!result.success || Object.keys(result.validationErrors ?? {}).length)
          throw new Error(result.message || Object.values(result.validationErrors ?? {}).join(' ') || 'Unable to update details.')
        Object.assign(updates,result.fieldUpdates)
        next = {...next,...result.fieldUpdates}
      }
      if (request !== revision.current) return
      draftRef.current = {...draftRef.current,...updates}
      setDraft(draftRef.current)
      if (Object.keys(updates).length) setEventMessage('')
      bus.publish('project:calculationCompleted',{status:'completed',event:type})
    } catch (cause) {
      console.error('[Project method] Failed',cause)
      if (request === revision.current) {
        setReloadRequired(requiresReload(cause))
        if (type !== 'onLoad') setMethodError(requiresReload(cause) ? 'Reload the page to restore additional details.' : 'Unable to update the details. Please try again.')
      }
      if (type === 'onLoad') throw cause
    } finally {
      if (request === revision.current) { busyRef.current = false; setBusy(false) }
    }
  }, [bus])

  useEffect(() => {
    if (!enabled || !metadataReady || !formReady) return
    if (!project) { setInitialized(true); setDraftReady(true); return }
    let active = true
    const timer = setTimeout(() => {
      if (!active) return
      void (async () => {
        try {
          if (initializedDraftProject.current !== project) {
            const initial = createDraft(project,latest.current)
            const saved = await getSavedProjectData()
            if (!active) return
            if (saved && (saved.projectCode !== project.projectCode || saved.contractVersion !== project.contractVersion))
              throw new Error('Saved project data does not match active configuration.')
            const restored = saved ? Object.fromEntries(Object.entries(saved.values).filter(([key, value]) =>
              Object.hasOwn(initial, key) && typeof value === 'string' && value.length <= 1000)) : {}
            draftRef.current = { ...initial, ...restored }
            setDraft(draftRef.current)
            initializedDraftProject.current = project
            setDraftReady(true)
          }
          setStartupError('')
          await dispatch(project,'onLoad',latest.current)
          if (active) setInitialized(true)
        } catch (cause) {
          console.error('[Project initialization] Failed',cause)
          if (active) {
            setReloadRequired(requiresReload(cause))
            if (initializedDraftProject.current === project) setStartupError(startupFailureMessage(cause))
            else setError('Additional field configuration conflicts with the form. Retry after correcting the configuration.')
          }
        }
      })()
    },0)
    return () => { active = false; clearTimeout(timer); revision.current++ }
  }, [enabled, metadataReady, formReady, project, dispatch, startupAttempt])

  function changeDraft(key: string, value: string, core: Record<string,string>) {
    if (!draftReady || (!ready && busyRef.current) || !project || !isEditable(project,key) || Object.hasOwn(core,key) || typeof value !== 'string' || value.length > 1000) return
    const previous = draftRef.current[key] ?? ''
    if (previous === value) return
    setEventMessage('')
    draftRef.current = {...draftRef.current,[key]:value}
    setDraft(draftRef.current)
    bus.publish('form:valuesChanged',{fieldKey:key,previousValue:previous,currentValue:value})
    if (ready) void dispatch(project,'onChange',core,key,previous,value)
  }
  /** Returns a detached snapshot of metadata-owned project fields after Remote validation. */
  function getProjectSaveData(): ProjectSaveData | null {
    if (!enabled || !project) return null
    if (!ready || !draftReady || busyRef.current || methodError || startupError || reloadRequired)
      throw new Error('Project details are not ready to save.')
    return {
      projectCode: project.projectCode,
      contractVersion: project.contractVersion,
      values: { ...draftRef.current },
    }
  }

  async function beforeSave(core: Record<string,string>) {
    if (!enabled) return
    if (!ready || busyRef.current) throw new Error('Please wait until the form is ready.')
    if (!project) return
    for (const method of boundMethods(project,'beforeSave')) {
      let result
      try {
        result = await executeMethod(remoteLoader,project,method,buildContext(project,{...draftRef.current,...core},'beforeSave'))
      } catch (cause) {
        console.error('[Project validation] Failed',cause)
        throw new Error('Unable to verify the form. Please try saving again.')
      }
      if (!result.success || Object.keys(result.validationErrors ?? {}).length)
        throw new Error(Object.values(result.validationErrors ?? {}).join(' ') || result.message || 'Additional validation failed.')
    }
  }
  return {project,ready,draftReady,startupError,error,methodError,reloadRequired,draft,busy,eventMessage,bus,changeDraft,beforeSave,getProjectSaveData,
    retryConfiguration() {
      if (reloadRequired) { if (window.confirm('Reload and discard unsaved changes?')) window.location.reload() }
      else setAttempt(n => n+1)
    },
    retryStartup() {
      if (reloadRequired) { if (window.confirm('Reload and discard unsaved changes?')) window.location.reload() }
      else if (!busyRef.current) { setStartupError(''); setStartupAttempt(n => n+1) }
    },
    invalidateReview() { setEventMessage('') },
    onAction(key: string, core: Record<string,string>) {
      if (!ready || !project || busyRef.current) return
      setEventMessage('')
      void dispatch(project,'onClick',core,key)
    },
    onCoreChange(key: string, previous: string, value: string, core: Record<string,string>) {
      if (previous === value) return
      setEventMessage('')
      if (!ready || !project) return
      bus.publish('form:valuesChanged',{fieldKey:key,previousValue:previous,currentValue:value})
      void dispatch(project,'onChange',core,key,previous,value)
    },
    async afterSave(core: Record<string,string>) {
      if (!project) return
      setEventMessage('')
      bus.publish('form:saved',{status:'saved'})
      await dispatch(project,'afterSave',core)
    },
  }
}
