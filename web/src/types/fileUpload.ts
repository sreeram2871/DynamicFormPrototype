export interface FileUploadResult {
  success: boolean
  message: string
  tenantId: number
  fileName: string | null
  contentType: string | null
  fileSizeBytes: number
  sha256: string
  correlationId: string
}

export type UploadMode = 'multipart' | 'raw'
