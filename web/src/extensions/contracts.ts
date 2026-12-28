import type { RemoteDefinition } from '../federation/federationTypes'
export const CONTRACT_VERSION = 1
export type { EventType, ExtensionContext, ExtensionResult, RemoteComponentProps, RemotePageProps } from '../../../packages/extension-contracts/index.ts'
import type { EventType } from '../../../packages/extension-contracts/index.ts'
export interface ExtensionDefinition {
  code: string
  type: 'Component' | 'Method' | 'Page'
  module: string
  exportName: string
  label: string
  event?: EventType
  fieldKey?: string
  allowedUpdates?: string[]
  draftFields?: { key: string; defaultValue: string; editable: boolean }[]
  actionKey?: string
  invalidates?: string[]
  placement?: 'afterFields' | 'beforeSave' | 'navigation' | 'hidden'
  displayOrder?: number
}
export interface ProjectConfig extends RemoteDefinition {
  tenantId: number
  projectCode: string
  version: string
  contractVersion: number
  extensions: ExtensionDefinition[]
}

/** TR-09 Phase 03: detached, metadata-owned values collected by Core before submission. */
export interface ProjectSaveData {
  projectCode: string
  contractVersion: number
  values: Record<string, string>
}
