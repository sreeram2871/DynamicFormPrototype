import type { FieldProps } from './fieldProps'

export function ListField({ field, value, onChange, options }: FieldProps) {
  const selectOptions = options ?? (field.options ?? []).map((option) => ({
    value: option,
    label: option,
  }))

  return (
    <div className="field">
      <label htmlFor={field.key}>{field.label}</label>
      <select
        id={field.key}
        value={value}
        required={field.required}
        onChange={(event) => onChange(field.key, event.currentTarget.value)}
      >
        <option value="">Select...</option>
        {selectOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}
