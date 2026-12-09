import type { EventType, ExtensionContext, ProjectConfig } from './contracts'

/** Snapshots values and event details so remote code cannot mutate host state by reference. */
export function buildContext(project: ProjectConfig, values: Record<string, string>,
  type: EventType, fieldKey?: string, previousValue?: string, currentValue?: string, actionKey?: string): ExtensionContext {
  return Object.freeze({
    contractVersion: project.contractVersion,
    tenantId: project.tenantId,
    projectCode: project.projectCode,
    formKey: 'dynamic-form',
    formData: Object.freeze({ ...values }),
    event: Object.freeze({ type, fieldKey, previousValue, currentValue, actionKey }),
  })
}
