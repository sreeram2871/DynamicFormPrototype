import { useEffect, useRef, useState } from 'react'
import { getConfig, getRecord, saveRecord } from './api/formApi'
import { DynamicForm } from './components/DynamicForm'
import { buildInitialValues, toSavePayload } from './formValues'
import type { FormConfig } from './types/formConfig'
import type { FormValues } from './types/formRecord'

// Only the exact value "false" means dynamic mode; a missing or any other value is static.
const isStatic = new URLSearchParams(window.location.search).get('static') !== 'false'

interface Notice {
  kind: 'success' | 'error'
  text: string
}

function App() {
  const [config, setConfig] = useState<FormConfig | null>(null)
  const [values, setValues] = useState<FormValues>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  // A ref blocks a second submit that arrives before React has re-rendered the disabled button.
  const savingRef = useRef(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const loadedConfig = await getConfig()
        const record = await getRecord()
        if (cancelled) {
          return
        }
        setValues(buildInitialValues(loadedConfig, record))
        setConfig(loadedConfig)
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Something went wrong.')
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  function handleChange(key: string, value: string) {
    if (savingRef.current) {
      return
    }
    setNotice(null)
    setValues((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit() {
    if (!config || savingRef.current) {
      return
    }

    savingRef.current = true
    setSaving(true)
    setNotice(null)
    try {
      const saved = await saveRecord(toSavePayload(values, config), isStatic)
      // Show what the API actually stored; in static mode this keeps the preserved Expiry values.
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
          isStatic={isStatic}
          saving={saving}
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
