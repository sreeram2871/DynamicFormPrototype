import type { DependentOption } from '../types/formConfig'

interface DependentDropdownProps {
  value: string
  options: DependentOption[]
  disabled: boolean
  loading: boolean
  onChange: (value: string) => void
}

export function DependentDropdown({
  value,
  options,
  disabled,
  loading,
  onChange,
}: DependentDropdownProps) {
  return (
    <div className="field">
      <label htmlFor="categoryDependentOptionId">Dependent Category</label>
      <select
        id="categoryDependentOptionId"
        value={value}
        disabled={disabled || loading}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        <option value="">
          {loading ? 'Loading options...' : disabled ? 'Select a category first...' : 'Select...'}
        </option>
        {options.map((option) => (
          <option key={option.id} value={String(option.id)}>
            {option.label}
          </option>
        ))}
      </select>
      {!loading && !disabled && options.length === 0 && (
        <small className="muted">No dependent options are configured for this category.</small>
      )}
    </div>
  )
}
