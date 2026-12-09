import { useState } from 'react'
import type { ReactNode } from 'react'
import { ComponentPopup } from './ComponentPopup'
import type { GridRow } from '../types/gridRecord'
import { DynamicField } from './DynamicField'
import { FieldRenderer } from './FieldRenderer'
import { ComponentRenderer } from './ComponentRenderer'
import { DynamicGrid } from './DynamicGrid'
import type { GridValues } from '../types/gridRecord'
import { ValidationAlert } from './ValidationAlert'
import type { FieldErrors } from '../types/validation'
import type { FormConfig, DynamicFieldConfig } from '../types/formConfig'
import type { OptionsState } from '../dynamicOptions'
import type { FormValues } from '../types/formRecord'

interface DynamicFormProps {
  config: FormConfig
  values: FormValues
  visibleDynamicFields: DynamicFieldConfig[]
  optionsState: OptionsState
  fieldErrors: FieldErrors
  isStatic: boolean
  saving: boolean
  uploadOpen: boolean
  onEditorOpenChange: (open: boolean) => void
  loadingDependencies: boolean
  loadingDependentOptions: boolean
  onChange: (key: string, value: string) => void
  gridValues: GridValues
  onDeleteGridRow: (gridKey: string, rowId: string) => void
  onSaveGridRow: (gridKey: string, row: GridRow, editing: boolean) => void
  onSubmit: () => void
  afterFields?: ReactNode
  beforeSave?: ReactNode
  additionalSaveBlocked?: boolean
}

/**
 * Renders the base primitive fields, applicable SQL conditional fields and
 * reusable composite instances using their shared rendering contracts.
 * Supplies the current values, validation errors and option states to each
 * renderer, keeping component editing state in the host form. Preserves save
 * guards and mode behaviour while allowing the shared record submission flow
 * to persist all configured component values and render independent grid collections.
 * Hosts a single isolated editor outside the main form and blocks main submission
 * until that editor is saved locally or dismissed.
 */
export function DynamicForm({
  config,
  values,
  visibleDynamicFields,
  optionsState,
  fieldErrors,
  isStatic,
  saving,
  uploadOpen,
  onEditorOpenChange,
  loadingDependencies,
  loadingDependentOptions,
  onChange,
  gridValues,
  onDeleteGridRow,
  onSaveGridRow,
  onSubmit,
  afterFields,
  beforeSave,
  additionalSaveBlocked = false,
}: DynamicFormProps) {
  const [editor, setEditor] = useState<{ gridKey: string; original?: GridRow } | null>(null)
  const editorGrid = config.grids?.find(grid => grid.instance.key === editor?.gridKey)

  /**
   * Opens a single editor session for a configured grid and optional row.
   * Captures the original row for editing without mutating it and refuses
   * missing edit targets or concurrent saves. The popup remains separate from
   * the main form, so its submit action cannot accidentally persist the record.
   */
  function openEditor(gridKey: string, rowId?: string) {
    if (saving || editor || uploadOpen) return
    const original = rowId ? gridValues[gridKey]?.find(row => row.rowId === rowId) : undefined
    if (rowId && !original) return
    setEditor({ gridKey, original })
    onEditorOpenChange(true)
  }

  return (
    <>
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!editor && !uploadOpen && !additionalSaveBlocked) onSubmit()
      }}
    >
      <ValidationAlert errors={fieldErrors} />
      {(config.items ?? config.fields).filter(item => item.type !== 'component' && item.type !== 'grid').map(item => (
        <FieldRenderer key={item.key} field={item} values={values} optionsState={optionsState}
          fieldErrors={fieldErrors} saving={saving} onChange={onChange} />
      ))}

      {!isStatic && (
        <section aria-label="Conditional fields">
          {loadingDependencies && <p role="status">Updating applicable fields...</p>}
          {!loadingDependencies && visibleDynamicFields.length === 0 && (
            <p className="muted">No additional fields apply to the current selections.</p>
          )}
          {!loadingDependencies && visibleDynamicFields.map((field) => (
            <DynamicField
              key={field.id}
              field={field}
              value={values[field.label] ?? ''}
              validationError={fieldErrors[field.label]}
              onChange={onChange}
            />
          ))}
        </section>
      )}

      {afterFields}

      {!!config.components?.length && (
        <section aria-label="Reusable components">
          <h2>Address Information</h2>
          {config.components.map(component => (
            <ComponentRenderer key={component.instance.key} component={component} values={values}
              optionsState={optionsState} fieldErrors={fieldErrors} saving={saving} onChange={onChange} />
          ))}
        </section>
      )}

      {(config.grids ?? []).map(grid => <DynamicGrid key={grid.instance.key} grid={grid}
        rows={gridValues[grid.instance.key] ?? []} errors={fieldErrors} saving={saving} onDelete={onDeleteGridRow}
        onAdd={openEditor} onEdit={openEditor} />)}

      {beforeSave}

      <button
        type="submit"
        disabled={saving || loadingDependencies || loadingDependentOptions || !!editor || uploadOpen || additionalSaveBlocked}
        aria-busy={saving || loadingDependencies || loadingDependentOptions}
      >
        {saving
          ? 'Saving...'
          : loadingDependencies || loadingDependentOptions
            ? 'Updating fields...'
            : 'Save'}
      </button>
    </form>
    {editor && editorGrid && <ComponentPopup grid={editorGrid} original={editor.original}
      onCancel={() => { setEditor(null); onEditorOpenChange(false) }} onSave={row => {
        onSaveGridRow(editor.gridKey, row, !!editor.original)
        setEditor(null)
        onEditorOpenChange(false)
      }} />}
    </>
  )
}
