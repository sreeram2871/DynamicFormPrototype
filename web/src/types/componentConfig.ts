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

import type { GridConfig } from './gridConfig'

export type FormItem = FormField | ComponentInstance | GridConfig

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
