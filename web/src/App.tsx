import { useEffect, useRef, useState } from 'react'
import { useProjectExtensions } from './extensions/useProjectExtensions'
import { ProjectSections } from './extensions/ProjectExtensionsPanel'
import { extensionsAt } from './extensions/extensionLayout'
import { ApiError, executeConfiguredApi, getConfig, getDependentFields, getRecord, saveRecordWithFiles, saveUnifiedRecordWithFiles } from './api/formApi'
import { buildUnifiedSavePayload } from './types/unifiedSave'
import { DynamicForm } from './components/DynamicForm'
import { AttachmentPanel } from './components/AttachmentPanel'
import { buildAttachmentChanges } from './types/attachment'
import type { PendingAttachment, SavedAttachment } from './types/attachment'
import { componentRegistry } from './components/componentRegistry'
import { resolveFormMetadata } from './componentMetadata'
import { buildInitialValues, toSavePayload } from './formValues'
import type { DynamicFieldConfig, FormConfig, FormField } from './types/formConfig'
import { buildGridValues, removeGridRow, validateGrids, saveLocalGridRow } from './gridValues'
import type { GridValues, GridRow } from './types/gridRecord'
import type { FormValues } from './types/formRecord'
import { getValidationFields, validateForm, mapServerErrors } from './formValidation'
import type { FieldErrors } from './types/validation'

import { affectedApiFields, loadApiFields, loadFieldOptions } from './dynamicOptions'
import type { OptionsState } from './dynamicOptions'

const isStatic = new URLSearchParams(window.location.search).get('static') !== 'false'

interface Notice {
  kind: 'success' | 'error'
  text: string
}

function resolveParentValue(key: string, config: FormConfig, values: FormValues): string {
  const selectedValue = values[key] ?? ''
  if (key.toLowerCase() !== 'category' || !selectedValue) return selectedValue

  const categoryId = Number(selectedValue)
  return config.categories.find((category) => category.id === categoryId)?.name ?? ''
}

async function resolveVisibleFields(config: FormConfig, values: FormValues): Promise<DynamicFieldConfig[]> {
  const staticFieldKeys = new Set(config.fields.map((field) => field.key.toLowerCase()))
  const visible = new Map<number, DynamicFieldConfig>()
  const visibleByLabel = new Map<string, DynamicFieldConfig>()

  // Evaluate controllers in configuration order. Static parents are evaluated first;
  // a dynamic parent can activate its children only after that parent has become visible.
  for (const key of config.controllingFields ?? []) {
    const normalizedKey = key.toLowerCase()
    const isStaticParent = staticFieldKeys.has(normalizedKey)

    if (!isStaticParent && !visibleByLabel.has(normalizedKey)) {
      continue
    }

    const selectedValue = resolveParentValue(key, config, values)
    if (!selectedValue) continue

    const fields = await getDependentFields(key, selectedValue)
    for (const field of fields) {
      const existing = visible.get(field.id)
      if (existing && existing.required !== field.required) {
        throw new Error(`Conflicting required rules are configured for ${field.title}.`)
      }

      visible.set(field.id, field)
      visibleByLabel.set(field.label.toLowerCase(), field)
    }
  }

  return [...visible.values()].sort(
    (left, right) => left.displayOrder - right.displayOrder || left.label.localeCompare(right.label),
  )
}

/**
 * Coordinates form initialization, tenant-scoped record retrieval,
 * metadata-driven options and conditional field visibility. Maintains the
 * current values and request state, delegates dependency ordering and option
 * retrieval to shared helpers, and preserves the existing record save workflow.
 * Renders the form and notices while preventing saves during outstanding
 * requests or invalid option loading. Derives client errors from current
 * metadata after the first save attempt and retains mapped server errors.
 * Expands reusable component definitions and restores persisted component and grid values.
 */
function App() {
  // Webpack automatically resolves the configured tenant's business modules.
  // The original Vite workflow remains independent of federation.
  const extensionMode = document.documentElement.dataset.federation === 'enabled'
  const [config, setConfig] = useState<FormConfig | null>(null)
  const [values, setValues] = useState<FormValues>({})
  const extensions = useProjectExtensions(extensionMode, !!config, values)
  const unifiedAttemptRef = useRef<{ fingerprint: string; id: string } | null>(null)
  const [activePage, setActivePage] = useState('')
  const pages = extensionsAt(extensions.project, 'navigation')
  const selectedPage = pages.find(page => page.code === activePage)
  const [gridValues, setGridValues] = useState<GridValues>({})
  const gridValuesRef = useRef<GridValues>({})
  const [visibleDynamicFields, setVisibleDynamicFields] = useState<DynamicFieldConfig[]>([])
  const [optionsState, setOptionsState] = useState<OptionsState>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [addressEditorOpen, setAddressEditorOpen] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [savedAttachments, setSavedAttachments] = useState<SavedAttachment[]>([])
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([])
  const [removedAttachments, setRemovedAttachments] = useState<number[]>([])
  const [loadingDependencies, setLoadingDependencies] = useState(false)
  const [conditionalLoadError, setConditionalLoadError] = useState<string | null>(null)
  const conditionalLoadingRef = useRef(false)
  const conditionalErrorRef = useRef<string | null>(null)
  const loadingDependentOptions = Object.values(optionsState).some(field => field.loading)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [saveAttempted, setSaveAttempted] = useState(false)
  const [serverErrors, setServerErrors] = useState<FieldErrors>({})
  const [focusField, setFocusField] = useState<string | null>(null)
  const validationFields = config ? getValidationFields(config, loadingDependencies ? [] : visibleDynamicFields, isStatic, values) : []
  const clientErrors: FieldErrors = saveAttempted ? validateForm(validationFields, values).errors : Object.create(null)
  const fieldErrors: FieldErrors = Object.create(null)
  for (const field of validationFields) {
    const message = clientErrors[field.key] ?? serverErrors[field.key]
    if (message) fieldErrors[field.key] = message
  }
  if (config) {
    for (const [key, message] of Object.entries(serverErrors)) {
      if (config.grids?.some(grid => key === grid.instance.key || key.startsWith(grid.instance.key + '.'))) fieldErrors[key] = message
    }
    if (saveAttempted) Object.assign(fieldErrors, validateGrids(config, gridValues))
  }
  const savingRef = useRef(false)
  const dependencyRequestRef = useRef(0)
  const optionRequestIds = useRef(new Map<string, number>())
  const valuesRef = useRef<FormValues>({})
  const optionsRef = useRef<OptionsState>({})

  useEffect(() => {
    if (!focusField) return
    const element = document.getElementById(focusField)
    const radio = Array.from(document.getElementsByName(focusField)).find(item => item instanceof HTMLInputElement && !item.disabled)
    const target = element instanceof HTMLElement && !element.matches(':disabled') ? element : radio
    if (target instanceof HTMLElement) target.focus()
    else document.querySelector<HTMLElement>('.validation-alert')?.focus()
    setFocusField(null)
  }, [focusField])

  /**
   * Loads applicable dynamic field definitions for the current form values and
   * applies only the latest conditional response. Clears obsolete server
   * validation errors when conditional fields disappear or cease to be mandatory,
   * and reports lookup failures through the existing notice mechanism. Keeps
   * hidden stored values intact and does not change database persistence.
   */
  async function refreshVisibleFields(currentConfig: FormConfig, currentValues: FormValues) {
    const requestId = ++dependencyRequestRef.current
    conditionalLoadingRef.current = true
    conditionalErrorRef.current = null
    setLoadingDependencies(true)
    setConditionalLoadError(null)
    setNotice(null)

    try {
      const fields = await resolveVisibleFields(currentConfig, currentValues)
      if (requestId === dependencyRequestRef.current) {
        setVisibleDynamicFields(fields)
        setServerErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => (currentConfig.fields.some(field => field.key === key) || currentConfig.grids?.some(grid => key === grid.instance.key || key.startsWith(grid.instance.key + '.'))) || fields.some(field => field.label === key && field.required))))
      }
    } catch (e) {
      if (requestId === dependencyRequestRef.current) {
        const message = e instanceof Error ? e.message : 'Loading dependent fields failed.'
        conditionalErrorRef.current = message
        setConditionalLoadError(message)
        setVisibleDynamicFields([])
        setServerErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) => (currentConfig.fields.some(field => field.key === key) || currentConfig.grids?.some(grid => key === grid.instance.key || key.startsWith(grid.instance.key + '.'))))))
        setNotice({
          kind: 'error',
          text: e instanceof Error ? e.message : 'Loading dependent fields failed.',
        })
      }
    } finally {
      if (requestId === dependencyRequestRef.current) {
        conditionalLoadingRef.current = false
        setLoadingDependencies(false)
      }
    }
  }

  useEffect(() => {
    let cancelled = false

    /**
     * Retrieves configuration and the current record concurrently, loads master
     * option sources, restores saved selections, and initializes dependent options
     * in graph order. Resolves applicable conditional fields only after the
     * initial values are ready. Expands reusable metadata before loading options.
     * Ignores results after component cleanup and
     * exposes initialization failures through the existing error state rather than
     * rendering incomplete data.
     */
    async function load() {
      try {
        const [rawConfig, record] = await Promise.all([getConfig(), getRecord()])
        if (cancelled) return
        const baseConfig = resolveFormMetadata(rawConfig, Object.keys(componentRegistry))

        const master = await loadApiFields(baseConfig.fields, {}, executeConfiguredApi, {}, new Set(baseConfig.fields.filter(field => field.dataSource && !field.dependsOn?.length).map(field => field.key)))
        const categories = (master.state.category?.options ?? []).map(option => ({ id: Number(option.value), name: option.label }))
        const loadedConfig: FormConfig = { ...baseConfig, categories }
        const initialValues = buildInitialValues(loadedConfig, record)
        // Normalize master selections before loading any dependent options.
        for (const field of loadedConfig.fields) {
          if (!field.dataSource || field.dependsOn?.length) continue
          const state = master.state[field.key]
          const value = initialValues[field.key] ?? ''
          initialValues[field.key] = state?.options.some(option => option.value === value) ? value : ''
        }
        const loaded = await loadApiFields(loadedConfig.fields, initialValues, executeConfiguredApi, master.state, new Set(loadedConfig.fields.filter(field => field.dataSource && field.dependsOn?.length).map(field => field.key)))
        const initialFields = !isStatic
          ? await resolveVisibleFields(loadedConfig, loaded.values)
          : []

        if (cancelled) return
        setSavedAttachments(record?.attachments ?? [])
        gridValuesRef.current = buildGridValues(loadedConfig, record)
        setGridValues(gridValuesRef.current)
        setConfig(loadedConfig)
        valuesRef.current = loaded.values
        optionsRef.current = loaded.state
        setValues(loaded.values)
        setOptionsState(loaded.state)
        setVisibleDynamicFields(initialFields)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Something went wrong.')
      }
    }

    void load()
    return () => {
      cancelled = true
      dependencyRequestRef.current += 1
      optionRequestIds.current.clear()
    }
  }, [])

  /**
   * Applies a field change and discovers every affected API-backed descendant
   * from the current metadata. Clears stale selections immediately, invalidates
   * earlier requests for those fields, and schedules independent lookups without
   * blocking unrelated inputs. Recalculates conditional visibility using the
   * latest values, invalidates server errors for changed fields, and retains
   * independent validation messages while obsolete responses are ignored.
   */
  function handleChange(key: string, value: string) {
    if (savingRef.current || !config) return
    setNotice(null)
    const previousValue = valuesRef.current[key] ?? ''
    const nextValues = { ...valuesRef.current, [key]: value }
    const affected = affectedApiFields(config.fields, key)
    setServerErrors(previous => Object.fromEntries(Object.entries(previous).filter(([errorKey]) => errorKey !== key && !affected.some(field => field.key === errorKey))))
    const nextState = { ...optionsRef.current }
    for (const field of affected) {
      nextValues[field.key] = ''
      const requestId = (optionRequestIds.current.get(field.key) ?? 0) + 1
      optionRequestIds.current.set(field.key, requestId)
      const disabled = (field.dependsOn ?? []).some(parent => !nextValues[parent])
      nextState[field.key] = { options: [], loading: !disabled, disabled: true }
    }
    valuesRef.current = nextValues
    optionsRef.current = nextState
    setValues(nextValues)
    setOptionsState(nextState)
    if (extensionMode) extensions.onCoreChange(key, previousValue, value, nextValues)
    for (const field of affected) {
      if (nextState[field.key].loading) {
        void refreshFieldOptions(field, optionRequestIds.current.get(field.key)!)
      }
    }
    if (!isStatic && (affected.length || config.controllingFields?.some(field => field.toLowerCase() === key.toLowerCase()))) {
      void refreshVisibleFields(config, nextValues)
    }
  }

  /**
   * Refreshes one configured dropdown using the latest values and the request
   * identifier assigned when its parent changed. Delegates fetching and option
   * validation to the shared loader, then commits only this field's result if
   * its identifier still matches. Unrelated field values and concurrent option
   * requests remain intact when the response completes.
   */
  async function refreshFieldOptions(field: FormField, requestId: number) {
    const result = await loadFieldOptions(field, valuesRef.current, optionsRef.current, executeConfiguredApi)
    if (optionRequestIds.current.get(field.key) !== requestId) return
    optionsRef.current = { ...optionsRef.current, [field.key]: result.state }
    valuesRef.current = { ...valuesRef.current, [field.key]: result.value }
    setOptionsState(optionsRef.current)
    setValues(valuesRef.current)
  }

  /**
   * Removes a confirmed grid row from the current local form state and clears
   * obsolete server messages associated with that collection. Uses the same
   * save guard as primitive input changes and updates the latest state reference
   * before rendering. Does not send a request until the main form is saved.
   */
  function handleDeleteGridRow(gridKey: string, rowId: string) {
    if (savingRef.current) return
    if (extensionMode) extensions.invalidateReview()
    gridValuesRef.current = removeGridRow(gridValuesRef.current, gridKey, rowId)
    setGridValues(gridValuesRef.current)
    setNotice(null)
    setServerErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) =>
      key !== gridKey && !key.startsWith(gridKey + '.'))))
  }

  /**
   * Applies a validated popup row to the latest grid state without sending a
   * network request. Delegates identifier and collection checks to the shared
   * immutable state utility, updates the synchronous reference and removes
   * obsolete validation messages for the affected row. Existing main form
   * submission remains the exclusive database persistence path.
   */
  function handleSaveGridRow(gridKey: string, row: GridRow, editing: boolean) {
    if (!config || savingRef.current) throw new Error('The form is currently saving.')
    if (extensionMode) extensions.invalidateReview()
    gridValuesRef.current = saveLocalGridRow(config, gridValuesRef.current, gridKey, row, editing)
    setGridValues(gridValuesRef.current)
    setNotice(null)
    const prefix = gridKey + '.' + row.rowId
    setServerErrors(previous => Object.fromEntries(Object.entries(previous).filter(([key]) =>
      key !== gridKey && key !== prefix && !key.startsWith(prefix + '.'))))
  }

  /**
   * Validates all applicable required fields using the shared validator before
   * submitting the existing save payload. Focuses the first invalid control and
   * stops invalid requests. Preserves structured server validation messages, maps
   * them to visible fields, and clears validation state after successful
   * persistence while restoring server-returned component values and maintaining
   * existing loading guards. Validates and restores independent grid collections as well.
   */
  async function handleSubmit() {
    if (!config || uploadOpen || savingRef.current || conditionalLoadingRef.current || Object.values(optionsRef.current).some(field => field.loading)) return
    if (conditionalErrorRef.current) {
      setNotice({ kind: 'error', text: 'Resolve conditional field loading errors before saving.' })
      return
    }
    if (Object.values(optionsRef.current).some(field => field.error)) {
      setNotice({ kind: 'error', text: 'Resolve option loading errors before saving.' })
      return
    }

    setSaveAttempted(true)
    setServerErrors({})
    setNotice(null)
    const result = validateForm(getValidationFields(config, visibleDynamicFields, isStatic, valuesRef.current), valuesRef.current)
    if (!result.isValid) {
      setFocusField(result.firstInvalidField)
      return
    }

    const gridErrors = validateGrids(config, gridValuesRef.current)
    if (Object.keys(gridErrors).length) {
      setFocusField(Object.keys(gridErrors)[0].split('.')[0])
      return
    }

    savingRef.current = true
    setSaving(true)
    setNotice(null)

    try {
      if (extensionMode) await extensions.beforeSave(valuesRef.current)
      const payload = toSavePayload(valuesRef.current, isStatic ? [] : visibleDynamicFields, config, gridValuesRef.current)
      const projectSnapshot = extensionMode ? extensions.getProjectSaveData() : null
      const changes = buildAttachmentChanges(pendingAttachments, removedAttachments)
      // Reuse the submission ID only for an unchanged retry after a transport failure.
      const fingerprint = JSON.stringify({ payload, projectSnapshot, changes,
        files: pendingAttachments.map(item => ({ clientId: item.clientId, name: item.file.name,
          size: item.file.size, lastModified: item.file.lastModified })) })
      if (projectSnapshot && unifiedAttemptRef.current?.fingerprint !== fingerprint)
        unifiedAttemptRef.current = { fingerprint, id: crypto.randomUUID() }
      const saved = projectSnapshot
        ? await saveUnifiedRecordWithFiles(
            buildUnifiedSavePayload(unifiedAttemptRef.current!.id, payload, projectSnapshot), changes, pendingAttachments, isStatic)
        : await saveRecordWithFiles(payload, changes, pendingAttachments, isStatic)
      unifiedAttemptRef.current = null
      setSavedAttachments(saved.attachments ?? [])
      setPendingAttachments([])
      setRemovedAttachments([])
      gridValuesRef.current = buildGridValues(config, saved)
      setGridValues(gridValuesRef.current)
      valuesRef.current = buildInitialValues(config, saved)
      setValues(valuesRef.current)
      setSaveAttempted(false)
      setServerErrors({})
      setNotice({ kind: 'success', text: 'Saved successfully.' })
      if (extensionMode) await extensions.afterSave(valuesRef.current)
    } catch (e) {
      if (e instanceof ApiError && (e.status === 400 || e.status === 422)) {
        const field = e.problem.field ?? (e.problem.code === 'INVALID_STUDENT_STATUS' ? 'studentStatus' : e.problem.code === 'CATEGORY_NOT_FOUND' ? 'category' : e.problem.code === 'DEPENDENT_OPTION_PARENT_MISMATCH' ? 'categoryDependentOptionId' : undefined)
        const problemErrors = e.problem.errors ?? (field ? { [field]: [e.message] } : {})
        const gridErrors = Object.fromEntries(Object.entries(problemErrors).filter(([key]) => config.grids?.some(grid => key === grid.instance.key || key.startsWith(grid.instance.key + '.'))).map(([key, messages]) => [key, messages.join(' ')]))
        const mapped = mapServerErrors(getValidationFields(config, visibleDynamicFields, isStatic, valuesRef.current), Object.fromEntries(Object.entries(problemErrors).filter(([key]) => !Object.hasOwn(gridErrors, key))))
        setServerErrors({ ...mapped.errors, ...gridErrors })
        const first = validationFields.find(field => mapped.errors[field.key])?.key
        const gridFocus = Object.keys(gridErrors)[0]?.split('.')[0]
        if (first || gridFocus) setFocusField(first ?? gridFocus)
        if (mapped.general.length || (!first && !gridFocus)) setNotice({ kind: 'error', text: mapped.general.join(' ') || e.message })
      } else {
        setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Saving failed.' })
      }
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <main className={extensionMode ? 'business-workspace' : undefined}>
      {extensionMode && <header className="workspace-header">
        <h1>Dynamic Form</h1>
        {pages.length > 0 && <nav aria-label="Workspace navigation" className="workspace-nav">
          <button type="button" aria-current={!selectedPage ? 'page' : undefined}
            disabled={saving || addressEditorOpen || uploadOpen} onClick={() => setActivePage('')}>Form details</button>
          {pages.map(page => <button key={page.code} type="button" aria-current={selectedPage?.code === page.code ? 'page' : undefined}
            disabled={saving || addressEditorOpen || uploadOpen} onClick={() => setActivePage(page.code)}>{page.label}</button>)}
        </nav>}
      </header>}
      {extensionMode && !extensions.ready && !extensions.draftReady && <div className="workspace-unavailable" role={extensions.error ? 'alert' : 'status'}>
        {extensions.error || 'Loading workspace…'}
        {extensions.error && <button className="workspace-secondary" type="button" onClick={extensions.retryConfiguration}>{extensions.reloadRequired ? 'Reload page' : 'Retry'}</button>}
      </div>}
      {extensionMode && extensions.startupError && <div className="workspace-unavailable" role="alert">
        <strong>{extensions.startupError}</strong>
        <p>Your form values are retained. Complete initialization before saving.</p>
        {extensions.reloadRequired && <p>Reloading discards unsaved changes.</p>}
        <button className="workspace-secondary" type="button" disabled={extensions.busy} onClick={extensions.retryStartup}>{extensions.reloadRequired ? 'Reload page' : 'Retry initialization'}</button>
      </div>}
      <div hidden={!!selectedPage}>
      <AttachmentPanel
        disabled={!config || !!error || saving || loadingDependencies || loadingDependentOptions || addressEditorOpen}
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        saved={savedAttachments}
        pending={pendingAttachments}
        removed={removedAttachments}
        onPendingChange={setPendingAttachments}
        onRemovedChange={setRemovedAttachments}
      />
      {error && <p className="error" role="alert">{error}</p>}
      {!error && !config && <p>Loading...</p>}
      {config && (
        <DynamicForm
          config={config}
          values={values}
          visibleDynamicFields={visibleDynamicFields}
          optionsState={optionsState}
          fieldErrors={fieldErrors}
          isStatic={isStatic}
          saving={saving}
          uploadOpen={uploadOpen}
          onEditorOpenChange={setAddressEditorOpen}
          loadingDependencies={loadingDependencies}
          loadingDependentOptions={loadingDependentOptions}
          onChange={(key, value) => void handleChange(key, value)}
          gridValues={gridValues}
          onDeleteGridRow={handleDeleteGridRow}
          onSaveGridRow={handleSaveGridRow}
          onSubmit={() => void handleSubmit()}
          additionalSaveBlocked={extensionMode && (!extensions.ready || extensions.busy)}
          afterFields={extensionMode && <ProjectSections extensions={extensions} values={values} disabled={saving || uploadOpen || addressEditorOpen} placement="afterFields" />}
          beforeSave={extensionMode && <ProjectSections extensions={extensions} values={values} disabled={saving || uploadOpen || addressEditorOpen} placement="beforeSave" />}
        />
      )}
      {conditionalLoadError && !notice && <p className="notice error" role="alert">{conditionalLoadError}</p>}
      {notice && (
        <p className={`notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </p>
      )}
      </div>
      {selectedPage && config && <div className="workspace-page">
        <ProjectSections extensions={extensions} values={values} disabled={saving || uploadOpen || addressEditorOpen} placement="navigation" pageCode={selectedPage.code} />
        {extensions.eventMessage && <p className="notice success" role="status">{extensions.eventMessage}</p>}
        <button className="workspace-secondary" type="button" onClick={() => setActivePage('')}>Return to form details</button>
      </div>}
    </main>
  )
}

export default App
