import type { RemoteDefinition } from '../federation/federationTypes'
export const CONTRACT_VERSION = 1
export type EventType = 'onLoad' | 'onChange' | 'onClick' | 'beforeSave' | 'afterSave'
export interface ExtensionContext {
  contractVersion: number
  tenantId: number
  projectCode: string
  formKey: string
  formData: Readonly<Record<string, string>>
  event: { type: EventType; fieldKey?: string; previousValue?: string; currentValue?: string }
}
export interface ExtensionResult {
  success: boolean
  message?: string
  fieldUpdates?: Record<string, string>
  validationErrors?: Record<string, string>
}
export interface ExtensionDefinition {
  code: string
  type: 'Component' | 'Method' | 'Page'
  module: string
  exportName: string
  label: string
  event?: EventType
  fieldKey?: string
  allowedUpdates?: string[]
}
export interface ProjectConfig extends RemoteDefinition {
  tenantId: number
  projectCode: string
  version: string
  contractVersion: number
  extensions: ExtensionDefinition[]
}
