// Structural contract version 1; kept independent of the core source tree.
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
export interface RemoteComponentProps {
  context: ExtensionContext
  onChange: (key: string, value: string) => void
}

export const CONTRACT_VERSION = 1
export interface RemotePageProps extends RemoteComponentProps {
  publish: (type: string, detail: Record<string, string>) => void
}
