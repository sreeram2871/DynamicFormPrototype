import type { FieldProps } from './fieldProps'

export function ListField({ field, value, onChange }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={field.key}>{field.label}</label>
      <select
        id={field.key}
        value={value}
        required={field.required}
        onChange={(e) => onChange(field.key, e.target.value)}
      >
        <option value="">Select...</option>
        {(field.options ?? []).map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  )
}
