import type { ChangeEvent, ReactNode } from 'react'
import type { DynamicFieldConfig } from '../types/formConfig'

export interface DynamicFieldProps {
  field: DynamicFieldConfig
  value: string
  onChange: (label: string, value: string) => void
}

// Renders one entry from a record's `dynamicFields` array. `type` selects the input; for
// `type: "input"` the `format` decides whether it behaves as a time (seconds included) or
// plain text. Field types not recognised here are skipped instead of crashing the form.
export function DynamicField({ field, value, onChange }: DynamicFieldProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => onChange(field.label, e.target.value)

  let input: ReactNode
  switch (field.type) {
    case 'Calander':
      input = <input id={field.label} type="date" value={value} required={field.required} onChange={handleChange} />
      break
    case 'input':
      input = isTimeFormat(field.format) ? (
        // step="1" keeps seconds editable; without it the time picker drops them.
        <input id={field.label} type="time" step="1" value={value} required={field.required} onChange={handleChange} />
      ) : (
        <input id={field.label} type="text" value={value} required={field.required} onChange={handleChange} />
      )
      break
    default:
      return null
  }

  return (
    <div className="field">
      <label htmlFor={field.label}>{field.title}</label>
      {input}
    </div>
  )
}

function isTimeFormat(format: string): boolean {
  return format.toLowerCase().includes('hh')
}
