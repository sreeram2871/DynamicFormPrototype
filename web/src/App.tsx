import { useEffect, useRef, useState } from 'react'
import { getConfig, getDependentFields, getRecord, saveRecord } from './api/formApi'
import { DynamicForm } from './components/DynamicForm'
import { buildInitialValues, toSavePayload } from './formValues'
import type { FormConfig, DynamicFieldConfig } from './types/formConfig'
import type { FormValues } from './types/formRecord'

const isStatic = new URLSearchParams(window.location.search).get('static') !== 'false'

interface Notice {
  kind: 'success' | 'error'
  text: string
}

async function resolveVisibleFields(config: FormConfig, values: FormValues): Promise<DynamicFieldConfig[]> {
  const requests = (config.controllingFields ?? []).map((key) => {
    const selectedValue = values[key]
    return selectedValue ? getDependentFields(key, selectedValue) : Promise.resolve([])
  })
  const results = await Promise.all(requests)
  const unique = new Map<number, DynamicFieldConfig>()
  for (const field of results.flat()) {
    if (!unique.has(field.id)) unique.set(field.id, field)
  }
  return [...unique.values()].sort(
    (left, right) => left.displayOrder - right.displayOrder || left.label.localeCompare(right.label),
  )
}

function App() {
  const [config, setConfig] = useState<FormConfig | null>(null)
  const [values, setValues] = useState<FormValues>({})
  const [visibleDynamicFields, setVisibleDynamicFields] = useState<DynamicFieldConfig[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [loadingDependencies, setLoadingDependencies] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const savingRef = useRef(false)
  const dependencyRequestRef = useRef(0)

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
        const loadedConfig = await getConfig()
        const record = await getRecord()
        if (cancelled) return

        const initialValues = buildInitialValues(loadedConfig, record)
        setValues(initialValues)
        setConfig(loadedConfig)

        if (!isStatic) {
          const requestId = ++dependencyRequestRef.current
          setLoadingDependencies(true)
          try {
            const fields = await resolveVisibleFields(loadedConfig, initialValues)
            if (!cancelled && requestId === dependencyRequestRef.current) setVisibleDynamicFields(fields)
          } catch (e) {
            if (!cancelled && requestId === dependencyRequestRef.current) {
              setNotice({
                kind: 'error',
                text: e instanceof Error ? e.message : 'Loading dependent fields failed.',
              })
            }
          } finally {
            if (!cancelled && requestId === dependencyRequestRef.current) setLoadingDependencies(false)
          }
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Something went wrong.')
      }
    }

    void load()
    return () => {
      cancelled = true
      dependencyRequestRef.current += 1
    }
  }, [])

  function handleChange(key: string, value: string) {
    if (savingRef.current) return

    setNotice(null)
    const nextValues = { ...values, [key]: value }
    setValues(nextValues)

    if (!isStatic && config?.controllingFields?.some((field) => field.toLowerCase() === key.toLowerCase())) {
      void refreshVisibleFields(config, nextValues)
    }
  }

  async function handleSubmit() {
    if (!config || savingRef.current || loadingDependencies) return

    savingRef.current = true
    setSaving(true)
    setNotice(null)
    try {
      const saved = await saveRecord(toSavePayload(values, visibleDynamicFields), isStatic)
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
      {error && <p className="error">{error}</p>}
      {!error && !config && <p>Loading...</p>}
      {config && (
        <DynamicForm
          config={config}
          values={values}
          visibleDynamicFields={visibleDynamicFields}
          isStatic={isStatic}
          saving={saving}
          loadingDependencies={loadingDependencies}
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