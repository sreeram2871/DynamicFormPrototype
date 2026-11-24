import { useEffect, useRef, useState } from 'react'
import { ComponentRenderer } from './ComponentRenderer'
import { ValidationAlert } from './ValidationAlert'
import { useComponentDraft } from '../hooks/useComponentDraft'
import { buildDraftRow } from '../componentDraft'
import type { ResolvedGrid } from '../types/gridConfig'
import type { GridRow } from '../types/gridRecord'

interface Props {
  grid: ResolvedGrid
  original?: GridRow
  onCancel: () => void
  onSave: (row: GridRow) => void
}

/**
 * Hosts a configured reusable component in a native modal dialog with its own
 * isolated draft and validation context. Uses browser modal focus containment
 * and restores the triggering control on cleanup. Submits only validated local
 * row values to the grid owner, while Cancel and Escape discard the draft
 * without making any database write.
 */
export function ComponentPopup({ grid, original, onCancel, onSave }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const draft = useComponentDraft(grid, original)
  const [saveError, setSaveError] = useState<string | null>(null)
  const heading = (original ? 'Edit ' : 'Add ') + grid.definition.type
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const trigger = document.activeElement
    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [])

  /**
   * Validates the current popup draft independently from the main form, keeps
   * the dialog open on errors and focuses the first invalid input or radio
   * control. Builds a stable grid row identifier only for new records and
   * delegates the local state update to the parent. Reports rejected local
   * changes without losing the user's draft.
   */
  function submit() {
    setSaveError(null)
    const errors = draft.validate()
    if (!errors) return
    const key = Object.keys(errors)[0]
    if (key) {
      const control = document.getElementById(key) ?? Array.from(document.getElementsByName(key)).find(element => element instanceof HTMLInputElement && !element.disabled)
      if (control instanceof HTMLElement && !control.matches(':disabled')) control.focus()
      else dialogRef.current?.querySelector<HTMLElement>('.popup-heading')?.focus()
      return
    }
    try {
      const id = original?.rowId ?? 'row-' + crypto.randomUUID()
      onSave(buildDraftRow(grid, draft.values, id, original))
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to update the local grid.')
    }
  }

  return (
    <dialog ref={dialogRef} className="component-popup" aria-labelledby="component-popup-title"
      onCancel={event => { event.preventDefault(); onCancel() }}>
      <form noValidate onSubmit={event => { event.preventDefault(); submit() }}>
        <div className="popup-header">
          <h2 className="popup-heading" id="component-popup-title" tabIndex={-1}>{heading}</h2>
          <button type="button" aria-label="Close popup" onClick={onCancel}>×</button>
        </div>
        <ValidationAlert errors={draft.errors} />
        {draft.loading && <p role="status">Loading options…</p>}
        {draft.optionError && <p role="alert" className="error">Option loading failed. <button type="button" disabled={draft.loading} onClick={draft.retry}>Retry</button></p>}
        {saveError && <p role="alert" className="error">{saveError}</p>}
        <ComponentRenderer component={draft.component} values={draft.values} optionsState={draft.options}
          fieldErrors={draft.errors} saving={false} onChange={draft.change} />
        <p className="muted">Changes are saved locally until you save the main form.</p>
        <div className="popup-actions">
          <button type="button" onClick={onCancel}>Cancel</button>
          <button type="submit" disabled={draft.loading || draft.optionError}>Save {grid.definition.type}</button>
        </div>
      </form>
    </dialog>
  )
}
