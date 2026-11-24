import type { FormField } from './formConfig'
import type { FormValues } from './formRecord'
import type { OptionsState } from '../dynamicOptions'
import type { FieldErrors } from './validation'

export interface ComponentDefinition {
  type: string
  fields: FormField[]
}

export interface ComponentInstance {
  key: string
  label: string
  type: 'component'
  componentKey: string
  required: boolean
}

export type FormItem = FormField | ComponentInstance

export interface ResolvedComponent {
  instance: ComponentInstance
  type: string
  fields: FormField[]
}

export interface ComponentProps {
  component: ResolvedComponent
  values: FormValues
  optionsState: OptionsState
  fieldErrors: FieldErrors
  saving: boolean
  onChange: (key: string, value: string) => void
}
