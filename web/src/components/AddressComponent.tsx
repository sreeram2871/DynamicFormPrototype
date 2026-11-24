import { FieldRenderer } from './FieldRenderer'
import { isComponentActive } from '../componentMetadata'
import type { ComponentProps } from '../types/componentConfig'

/**
 * Renders an address instance as an accessible field group using the reusable
 * primitive field renderer. Applies effective required flags according to the
 * instance's current values, while keeping labels and field order driven by
 * metadata. Receives shared form handlers and state from the host so the same
 * component can later render inside a popup.
 */
export function AddressComponent({ component, ...context }: ComponentProps) {
  const active = isComponentActive(component, context.values)
  return (
    <fieldset className="address-component" disabled={context.saving}>
      <legend>{component.instance.label} <span className="muted">({component.instance.required ? 'Required' : 'Optional'})</span></legend>
      <div className="address-fields">
        {component.fields.map(field => (
          <div key={field.key} className={field.key.endsWith('.addressLine1') || field.key.endsWith('.addressLine2') ? 'address-wide' : undefined}>
            <FieldRenderer {...context} field={{ ...field, required: active && field.required }} />
          </div>
        ))}
      </div>
    </fieldset>
  )
}
