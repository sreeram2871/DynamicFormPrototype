import type { ChangeEvent, ReactNode } from 'react'
import type { DynamicFieldConfig } from '../types/formConfig'
import { RequiredMark } from './RequiredMark'
import { FieldError } from './FieldError'

export interface DynamicFieldProps {
  field: DynamicFieldConfig
  value: string
  validationError?: string
  onChange: (label: string, value: string) => void
}

/**
 * Renders the supported dynamic field types using the effective metadata
 * returned by conditional rules. Applies the same field validation message and
 * accessibility attributes to text, date, time, number, list, radio and
 * checkbox controls. Keeps input conversion and required markers intact while
 * delegating all validation decisions to the shared form validator.
 */
export function DynamicField({ field, value, onChange, validationError }: DynamicFieldProps) {
  /**
   * Receives a change event from an input control and forwards the updated string
   * value under the dynamic definition label. Uses the current event target
   * rather than reading unrelated component state. Leaves conditional dependency
   * evaluation and validation to the application so input controls remain
   * reusable and do not make network requests themselves.
   */
  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) =>
    onChange(field.label, event.currentTarget.value)

  let input: ReactNode
  const type = field.type.toLowerCase()

  switch (type) {
    case 'calendar':
    case 'calander':
    case 'date':
      input = (
        <input id={field.label} type="date" value={value} required={field.required} aria-invalid={!!validationError} aria-describedby={validationError ? field.label + '-validation-error' : undefined} onChange={handleInputChange} />
      )
      break
    case 'time':
      input = (
        <input id={field.label} type="time" step="1" value={value} required={field.required} aria-invalid={!!validationError} aria-describedby={validationError ? field.label + '-validation-error' : undefined} onChange={handleInputChange} />
      )
      break
    case 'input':
    case 'text':
      input = isTimeFormat(field.format) ? (
        <input id={field.label} type="time" step="1" value={value} required={field.required} aria-invalid={!!validationError} aria-describedby={validationError ? field.label + '-validation-error' : undefined} onChange={handleInputChange} />
      ) : (
        <input id={field.label} type="text" value={value} required={field.required} aria-invalid={!!validationError} aria-describedby={validationError ? field.label + '-validation-error' : undefined} onChange={handleInputChange} />
      )
      break
    case 'number':
      input = (
        <input id={field.label} type="number" value={value} required={field.required} aria-invalid={!!validationError} aria-describedby={validationError ? field.label + '-validation-error' : undefined} onChange={handleInputChange} />
      )
      break
    case 'textarea':
      input = (
        <textarea
          id={field.label}
          value={value}
          required={field.required}
          aria-invalid={!!validationError}
          aria-describedby={validationError ? field.label + '-validation-error' : undefined}
          onChange={(event) => onChange(field.label, event.currentTarget.value)}
        />
      )
      break
    case 'list':
    case 'dropdown':
      input = (
        <select
          id={field.label}
          value={value}
          required={field.required}
          aria-invalid={!!validationError}
          aria-describedby={validationError ? field.label + '-validation-error' : undefined}
          onChange={(event) => onChange(field.label, event.currentTarget.value)}
        >
          <option value="">Select...</option>
          {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      )
      break
    case 'options':
    case 'radio':
      input = (
        <fieldset className="dynamic-options">
          <legend>
            {field.title}
            <RequiredMark required={field.required} />
          </legend>
          {(field.options ?? []).map((option) => (
            <label key={option} className="radio">
              <input
                type="radio"
                name={field.label}
                value={option}
                checked={value === option}
                required={field.required}
                aria-invalid={!!validationError}
                aria-describedby={validationError ? field.label + '-validation-error' : undefined}
                onChange={handleInputChange}
              />
              {option}
            </label>
          ))}
        </fieldset>
      )
      break
    case 'checkbox':
      input = (
        <label className="radio">
          <input
            id={field.label}
            type="checkbox"
            checked={value === 'true'}
            required={field.required}
            aria-invalid={!!validationError}
            aria-describedby={validationError ? field.label + '-validation-error' : undefined}
            onChange={(event) => onChange(field.label, String(event.currentTarget.checked))}
          />
          {field.title}
          <RequiredMark required={field.required} />
        </label>
      )
      break
    default:
      return null
  }

  return (
    <div className={validationError ? "field field-invalid" : "field"}>
      {type !== 'options' && type !== 'radio' && type !== 'checkbox' && (
        <label htmlFor={field.label}>
          {field.title}
          <RequiredMark required={field.required} />
        </label>
      )}
      {input}
      <FieldError fieldKey={field.label} message={validationError} />
    </div>
  )
}

function isTimeFormat(format: string): boolean {
  return format.toLowerCase().includes('hh')
}