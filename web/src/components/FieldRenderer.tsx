import { TextField } from './TextField'
import { ListField } from './ListField'
import { OptionsField } from './OptionsField'
import type { FormField } from '../types/formConfig'
import type { ComponentProps } from '../types/componentConfig'

type Props = Omit<ComponentProps, 'component'> & { field: FormField }

/**
 * Renders one primitive field using the existing text, list or radio
 * components. Reads its qualified value, validation message and API option
 * state from the supplied form context, preserving independent loading and
 * error behaviour. Shares the same rendering path between base fields and
 * reusable components without introducing separate input implementations or
 * validation logic.
 */
export function FieldRenderer({ field, values, optionsState, fieldErrors, saving, onChange }: Props) {
  const props = { field, value: values[field.key] ?? '', onChange, validationError: fieldErrors[field.key] }
  switch (field.type) {
    case 'text': return <TextField {...props} />
    case 'options': return <OptionsField {...props} />
    case 'list': {
      const state = optionsState[field.key]
      return <ListField {...props} options={field.dataSource ? state?.options ?? [] : undefined}
        disabled={saving || state?.disabled} loading={state?.loading} error={state?.error} />
    }
  }
}
