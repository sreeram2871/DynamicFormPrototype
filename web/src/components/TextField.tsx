import type { FieldProps } from './fieldProps'
import { RequiredMark } from './RequiredMark'

export function TextField({ field, value, onChange }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={field.key}>
        {field.label}
        <RequiredMark required={field.required} />
      </label>
      <input
        id={field.key}
        type="text"
        value={value}
        required={field.required}
        onChange={(e) => onChange(field.key, e.target.value)}
      />
    </div>
  )
}
