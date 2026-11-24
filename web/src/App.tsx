import { useEffect, useRef, useState } from 'react'
import { getConfig, getDependentFields, getRecord, saveRecord } from './api/formApi'
import { DynamicForm } from './components/DynamicForm'
import { buildInitialValues, toSavePayload } from './formValues'
import type { DynamicFieldConfig, FormConfig } from './types/formConfig'
import type { FormValues } from './types/formRecord'

import { affectedApiFields, loadApiFields } from './dynamicOptions'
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
 * requests or invalid option loading.
 */
function App() {
  const [config, setConfig] = useState<FormConfig | null>(null)
  const [values, setValues] = useState<FormValues>({})
  const [visibleDynamicFields, setVisibleDynamicFields] = useState<DynamicFieldConfig[]>([])
  const [optionsState, setOptionsState] = useState<OptionsState>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [loadingDependencies, setLoadingDependencies] = useState(false)
  const [loadingDependentOptions, setLoadingDependentOptions] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const savingRef = useRef(false)
  const dependencyRequestRef = useRef(0)
  const categoryOptionsRequestRef = useRef(0)

  async function refreshVisibleFields(currentConfig: FormConfig, currentValues: FormValues) {
    const requestId = ++dependencyRequestRef.current
    setLoadingDependencies(true)
    setNotice(null)

    try {
      const fields = await resolveVisibleFields(currentConfig, currentValues)
      if (requestId === dependencyRequestRef.current) setVisibleDynamicFields(fields)
    } catch (e) {
      if (requestId === dependencyRequestRef.current) {
        setVisibleDynamicFields([])
        setNotice({
          kind: 'error',
          text: e instanceof Error ? e.message : 'Loading dependent fields failed.',
        })
      }
    } finally {
      if (requestId === dependencyRequestRef.current) setLoadingDependencies(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [baseConfig, record] = await Promise.all([getConfig(), getRecord()])
        if (cancelled) return

        const master = await loadApiFields(baseConfig.fields, {}, {}, new Set(baseConfig.fields.filter(field => field.dataSource && !field.dependsOn?.length).map(field => field.key)))
        const categories = (master.state.category?.options ?? []).map(option => ({ id: Number(option.value), name: option.label }))
        const loadedConfig: FormConfig = { ...baseConfig, categories }
        const initialValues = buildInitialValues(loadedConfig, record)
        const loaded = await loadApiFields(loadedConfig.fields, initialValues, master.state, new Set(loadedConfig.fields.filter(field => field.dataSource && field.dependsOn?.length).map(field => field.key)))
        const initialFields = !isStatic
          ? await resolveVisibleFields(loadedConfig, loaded.values)
          : []

        if (cancelled) return
        setConfig(loadedConfig)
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
      categoryOptionsRequestRef.current += 1
    }
  }, [])

/**
 * Applies a changed form value and discovers affected API-backed descendants
 * using metadata rather than category-specific conditions. Clears their
 * selections immediately, prevents concurrent edits during refresh, and accepts
 * only the latest response. Recalculates conditional visibility using the
 * resulting values while retaining the existing save contract and error
 * notification behaviour.
 */
  async function handleChange(key: string, value: string) {
    if (savingRef.current || !config || loadingDependentOptions) return
    setNotice(null)
    const nextValues = { ...values, [key]: value }
    const affected = affectedApiFields(config.fields, key)
    if (affected.length) {
      const requestId = ++categoryOptionsRequestRef.current
      const pending = { ...optionsState }
      for (const field of affected) {
        nextValues[field.key] = ''
        pending[field.key] = { options: [], loading: true, disabled: true }
      }
      setValues(nextValues)
      setOptionsState(pending)
      setLoadingDependentOptions(true)
      try {
        const loaded = await loadApiFields(config.fields, nextValues, pending, new Set(affected.map(field => field.key)))
        if (requestId !== categoryOptionsRequestRef.current) return
        setValues(loaded.values)
        setOptionsState(loaded.state)
        if (!isStatic) await refreshVisibleFields(config, loaded.values)
      } finally {
        if (requestId === categoryOptionsRequestRef.current) setLoadingDependentOptions(false)
      }
      return
    }
    setValues(nextValues)
    if (!isStatic && config.controllingFields?.some(field => field.toLowerCase() === key.toLowerCase())) {
      void refreshVisibleFields(config, nextValues)
    }
  }

  /**
 * Validates applicable required fields and checks for outstanding or failed
 * option requests before submitting the record. Uses the existing payload mapper
 * and save endpoint to preserve tenant-specific persistence and hidden values.
 * Updates the displayed values after a successful response and reports errors
 * without clearing user input when the request fails.
 */
  async function handleSubmit() {
    if (!config || savingRef.current || loadingDependencies || loadingDependentOptions) return
    if (Object.values(optionsState).some(field => field.error)) {
      setNotice({ kind: 'error', text: 'Resolve option loading errors before saving.' })
      return
    }

    const requiredStaticFields = config.fields
      .filter((field) => field.required)
      .filter((field) => !(values[field.key] ?? '').trim())
      .map((field) => field.label)

    const requiredDynamicFields = isStatic
      ? []
      : visibleDynamicFields
          .filter((field) => field.required)
          .filter((field) => !(values[field.label] ?? '').trim())
          .map((field) => field.title)

    const missingFields = [...requiredStaticFields, ...requiredDynamicFields]
    if (missingFields.length > 0) {
      setNotice({
        kind: 'error',
        text: `Please fill in all mandatory fields before saving: ${missingFields.join(', ')}.`,
      })
      return
    }

    savingRef.current = true
    setSaving(true)
    setNotice(null)

    try {
      const payload = toSavePayload(values, isStatic ? [] : visibleDynamicFields, config)
      const saved = await saveRecord(payload, isStatic)
      setValues(buildInitialValues(config, saved))
      setNotice({ kind: 'success', text: 'Saved successfully.' })
    } catch (e) {
      setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Saving failed.' })
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <main>
      <h1>Dynamic Form</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!error && !config && <p>Loading...</p>}
      {config && (
        <DynamicForm
          config={config}
          values={values}
          visibleDynamicFields={visibleDynamicFields}
          optionsState={optionsState}
          isStatic={isStatic}
          saving={saving}
          loadingDependencies={loadingDependencies}
          loadingDependentOptions={loadingDependentOptions}
          onChange={(key, value) => void handleChange(key, value)}
          onSubmit={() => void handleSubmit()}
        />
      )}
      {notice && (
        <p className={`notice ${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </p>
      )}
    </main>
  )
}

export default App
