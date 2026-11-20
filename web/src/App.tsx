import { useEffect, useRef, useState } from 'react'
import { getCategories, getConfig, getDependentFields, getDependentOptions, getRecord, saveRecord } from './api/formApi'
import { DynamicForm } from './components/DynamicForm'
import { buildInitialValues, toSavePayload } from './formValues'
import type { DependentOption, DynamicFieldConfig, FormConfig } from './types/formConfig'
import type { FormValues } from './types/formRecord'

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

function App() {
  const [config, setConfig] = useState<FormConfig | null>(null)
  const [values, setValues] = useState<FormValues>({})
  const [visibleDynamicFields, setVisibleDynamicFields] = useState<DynamicFieldConfig[]>([])
  const [dependentOptions, setDependentOptions] = useState<DependentOption[]>([])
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

  async function refreshDependentOptions(categoryIdValue: string, selectedOptionId = '') {
    const requestId = ++categoryOptionsRequestRef.current
    const categoryId = Number(categoryIdValue)

    setDependentOptions([])
    if (!categoryIdValue || !Number.isInteger(categoryId) || categoryId <= 0) {
      setLoadingDependentOptions(false)
      return
    }

    setLoadingDependentOptions(true)
    try {
      const options = await getDependentOptions(categoryId)
      if (requestId !== categoryOptionsRequestRef.current) return

      setDependentOptions(options)
      if (
        selectedOptionId &&
        !options.some((option) => option.id === Number(selectedOptionId))
      ) {
        setValues((current) => ({ ...current, categoryDependentOptionId: '' }))
      }
    } catch (e) {
      if (requestId === categoryOptionsRequestRef.current) {
        setDependentOptions([])
        setNotice({
          kind: 'error',
          text: e instanceof Error ? e.message : 'Loading dependent dropdown options failed.',
        })
      }
    } finally {
      if (requestId === categoryOptionsRequestRef.current) setLoadingDependentOptions(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [baseConfig, record, categories] = await Promise.all([
          getConfig(),
          getRecord(),
          getCategories(),
        ])
        if (cancelled) return

        const loadedConfig: FormConfig = { ...baseConfig, categories }
        const initialValues = buildInitialValues(loadedConfig, record)

        const initialOptions = initialValues.category
          ? await getDependentOptions(Number(initialValues.category))
          : []
        if (
          initialValues.categoryDependentOptionId &&
          !initialOptions.some((option) => option.id === Number(initialValues.categoryDependentOptionId))
        ) {
          initialValues.categoryDependentOptionId = ''
        }

        const initialFields = !isStatic
          ? await resolveVisibleFields(loadedConfig, initialValues)
          : []

        if (cancelled) return
        setConfig(loadedConfig)
        setValues(initialValues)
        setDependentOptions(initialOptions)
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

  function handleChange(key: string, value: string) {
    if (savingRef.current) return

    setNotice(null)
    const nextValues = { ...values, [key]: value }

    if (key === 'category') {
      // Reset the child immediately, before starting the network request for its new options.
      nextValues.categoryDependentOptionId = ''
      setDependentOptions([])
      void refreshDependentOptions(value)
    }

    setValues(nextValues)

    if (
      !isStatic &&
      config?.controllingFields?.some((field) => field.toLowerCase() === key.toLowerCase())
    ) {
      void refreshVisibleFields(config, nextValues)
    }
  }

  async function handleSubmit() {
    if (!config || savingRef.current || loadingDependencies || loadingDependentOptions) return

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
          dependentOptions={dependentOptions}
          isStatic={isStatic}
          saving={saving}
          loadingDependencies={loadingDependencies}
          loadingDependentOptions={loadingDependentOptions}
          onChange={handleChange}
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
