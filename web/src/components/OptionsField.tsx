import type { FieldProps } from './fieldProps'
import { RequiredMark } from './RequiredMark'

export function OptionsField({ field, value, onChange }: FieldProps) {
  return (
    <fieldset className="field">
      <legend>
        {field.label}
        <RequiredMark required={field.required} />
      </legend>
      <div className="radio-group">
        {(field.options ?? []).map((option) => (
          <label key={option} className="radio">
            <input
              type="radio"
              name={field.key}
              value={option}
              checked={value === option}
              required={field.required}
              onChange={(e) => onChange(field.key, e.target.value)}
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
