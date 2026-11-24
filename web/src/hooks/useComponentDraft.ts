import { useEffect, useRef, useState } from 'react'
import { executeConfiguredApi } from '../api/formApi'
import { changeDraftValue, createComponentDraft, validateComponentDraft } from '../componentDraft'
import { loadApiFields, orderApiFields, type OptionsState } from '../dynamicOptions'
import type { ResolvedGrid } from '../types/gridConfig'
import type { GridRow } from '../types/gridRecord'
import type { FormValues } from '../types/formRecord'

/**
 * Owns one mounted popup's isolated component draft and read-only option state.
 * Reuses the dependency engine to reset descendants, load affected options and
 * ignore obsolete responses through request generations. Keeps failed lookups
 * visible and blocks local submission until loading completes. No grid state
 * or persistence request is performed inside this hook.
 */
export function useComponentDraft(grid: ResolvedGrid, original?: GridRow) {
  const [initial] = useState(() => createComponentDraft(grid, original))
  const component = initial.component
  const [values, setValues] = useState(initial.values)
  const valuesRef = useRef(initial.values)
  const [options, setOptions] = useState<OptionsState>({})
  const optionsRef = useRef<OptionsState>({})
  const [loading, setLoading] = useState(true)
  const loadingRef = useRef(true)
  const [attempted, setAttempted] = useState(false)
  const generation = useRef(0)
  const active = useRef(false)
  const errors = attempted ? validateComponentDraft(component, values, options) : {}
  const optionError = Object.values(options).some(state => state.error)

  /**
   * Loads selected API fields in graph order using a snapshot of the draft.
   * Marks pending controls disabled and accepts only the newest generation.
   * Commits fetched field values without overwriting unrelated text edits.
   * Preserves stored values on failed lookups so a retry can recover them,
   * rather than silently clearing existing selections.
   */
  async function refresh(targets: Set<string>, snapshot: FormValues, previous: OptionsState) {
    const request = ++generation.current
    loadingRef.current = true
    setLoading(true)
    const pending = { ...previous }
    for (const key of targets) pending[key] = { options: [], loading: true, disabled: true }
    optionsRef.current = pending
    setOptions(pending)
    const result = await loadApiFields(component.fields, snapshot, executeConfiguredApi, previous, targets)
    if (!active.current || request !== generation.current) return
    const next = { ...valuesRef.current }
    for (const key of targets) {
      // Retain the draft selection if an option source failed; retry can restore it.
      if (!result.state[key]?.error && !(component.fields.find(field => field.key === key)?.dependsOn ?? []).some(parent => result.state[parent]?.error)) {
        next[key] = result.values[key] ?? ''
      }
    }
    valuesRef.current = next
    optionsRef.current = result.state
    setValues(next)
    setOptions(result.state)
    loadingRef.current = false
    setLoading(false)
  }

  useEffect(() => {
    active.current = true
    void refresh(new Set(orderApiFields(component.fields).map(field => field.key)), valuesRef.current, {})
    return () => { active.current = false; generation.current += 1 }
    // One hook instance is mounted per editor session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * Changes one draft input and immediately removes selections affected by
   * that change. Restarts pending option requests alongside newly affected
   * descendants when another controlling input changes during loading.
   * Unrelated edits remain intact, and generation checks prevent earlier
   * requests from replacing the latest selections or option lists.
   */
  function change(key: string, value: string) {
    const changed = changeDraftValue(component, valuesRef.current, key, value)
    valuesRef.current = changed.values
    setValues(changed.values)
    if (!changed.affected.length) return
    const targets = new Set(changed.affected.map(field => field.key))
    for (const [fieldKey, state] of Object.entries(optionsRef.current)) {
      if (state.loading) targets.add(fieldKey)
    }
    const previous = { ...optionsRef.current }
    for (const target of targets) delete previous[target]
    void refresh(targets, changed.values, previous)
  }

  /**
   * Retries read-only option loading for the current draft without recreating
   * the popup or clearing unrelated user edits. Uses the same guarded loading
   * path as initialization so repeated retries cannot apply outdated results.
   * Provides a recovery path for network failures while keeping local save
   * disabled until a complete successful lookup is available.
   */
  function retry() {
    void refresh(new Set(orderApiFields(component.fields).map(field => field.key)), valuesRef.current, {})
  }

  /**
   * Evaluates the latest synchronous draft snapshot before the popup can save.
   * Exposes validation errors after the first attempt and rejects outstanding
   * option requests or lookup failures. Returns null when submission must
   * remain blocked, allowing the caller to focus the first invalid field
   * without mutating the owning grid collection.
   */
  function validate() {
    setAttempted(true)
    if (loadingRef.current || Object.values(optionsRef.current).some(state => state.error)) return null
    return validateComponentDraft(component, valuesRef.current, optionsRef.current)
  }

  return { component, values, options, errors, loading, optionError, change, retry, validate }
}
