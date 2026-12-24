import type { SaveRecordPayload } from './formRecord'
import type { ProjectSaveData } from '../extensions/contracts'

/** Proposed TR-09 unified JSON contract. Transport and persistence arrive in later phases. */
export interface UnifiedSavePayload {
  submissionId: string
  productData: SaveRecordPayload
  projectData: Record<string, string> | null
  projectContext: { projectCode: string; contractVersion: number } | null
}

/** Captures independent snapshots without changing the existing FORM_SAVE_WITH_FILES route. */
export function buildUnifiedSavePayload(
  submissionId: string,
  productData: SaveRecordPayload,
  project: ProjectSaveData | null,
): UnifiedSavePayload {
  if (!submissionId.trim()) throw new Error('Submission identifier is required.')
  return {
    submissionId,
    productData: structuredClone(productData),
    projectData: project ? { ...project.values } : null,
    projectContext: project ? { projectCode: project.projectCode, contractVersion: project.contractVersion } : null,
  }
}
