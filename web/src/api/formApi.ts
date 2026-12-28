import type { AttachmentChanges, PendingAttachment } from '../types/attachment'
import type { UnifiedSavePayload } from '../types/unifiedSave'
import type { FileUploadResult, UploadMode } from '../types/fileUpload'
import type {
  ApiConfiguration,
  FieldOption,
  DynamicFieldConfig,
  RawFormConfig,
  PagedResponse,
} from '../types/formConfig'
import type { FormRecord, SaveRecordPayload } from '../types/formRecord'
import type { ApiProblemDetails } from '../types/validation'

import { resolvePrototypeTenant } from '../extensions/PrototypeSession'

const API_BASE_URL = import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:5296'
const TENANT_ID = import.meta.env.VITE_TENANT_ID ?? '2'
const PAGE_SIZE = 100

async function request(path: string, init?: RequestInit): Promise<Response> {
  const headers = { ...(init?.headers ?? {}), 'X-Tenant-Id': resolvePrototypeTenant(TENANT_ID) }
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, headers, redirect: 'error' })
  } catch (error) {
    if (init?.signal?.aborted) throw error
    throw new Error('Cannot reach the server. Check that the API is running and try again.')
  }
}

/**
 * Executes a request through the existing tenant-aware transport and parses
 * successful responses into the requested generic type. Converts unsuccessful
 * responses into structured API errors using the shared parser, preserving
 * validation details while retaining compatibility with existing message-based
 * error handling. Does not alter endpoint configuration, request payloads or
 * tenant selection.
 */
async function requestJson<T>(path: string, message: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init)
  if (!response.ok) throw await readApiError(response, message)
  return (await response.json()) as T
}

/**
 * Retrieves the raw form configuration including optional reusable component
 * definitions and instance references. Leaves metadata expansion to the shared
 * component processor before the application initializes values or API
 * dependencies. Uses the existing tenant-aware request helper and versioned
 * endpoint, preserving compatibility with configurations containing only
 * primitive fields and conditional definitions.
 */
export async function getConfig(): Promise<RawFormConfig> {
  return requestJson<RawFormConfig>(
    '/api/gateway/GET_FORM_CONFIG',
    'Loading the form configuration failed.'
  )
}

export async function getDependentFields(
  parentFieldKey: string,
  selectedValue: string,
): Promise<DynamicFieldConfig[]> {
  const fields: DynamicFieldConfig[] = []
  let page = 1
  let total = 0

  do {
    const query = new URLSearchParams({
      parentFieldKey,
      selectedValue,
      page: String(page),
      limit: String(PAGE_SIZE),
    })
    const result = await requestJson<PagedResponse<DynamicFieldConfig>>(
      `/api/gateway/GET_CONDITIONAL_FIELDS?${query.toString()}`,
      `Loading fields for ${parentFieldKey} failed.`,
    )
    fields.push(...result.items)
    total = result.total
    page += 1
  } while (fields.length < total)

  return fields
}

/**
 * Resolves a metadata parameter binding against current form values. Bindings
 * beginning with a dollar sign refer to a field key, while other strings are
 * treated as literal values. Returns undefined for missing field references,
 * allowing the API executor to reject incomplete requests before sending them
 * to the local backend.
 */
function resolveBinding(binding: string, values: Record<string, string>): string | undefined {
  return binding.startsWith('$') ? values[binding.slice(1)] : binding
}

/**
 * Executes an approved read-only local API described by field metadata. Resolves
 * path and query bindings from current form values, fetches bounded pages
 * through the shared tenant-aware HTTP client, and maps response properties into
 * normalized options. Rejects missing parameters, unsupported endpoints,
 * malformed results and inconsistent pagination rather than silently returning
 * invalid selections.
 */
export async function executeConfiguredApi(
  config: ApiConfiguration,
  values: Record<string, string>,
): Promise<FieldOption[]> {
  if (!config.responseMapping?.items || !config.responseMapping.value || !config.responseMapping.label) {
    throw new Error('Incomplete response mapping.')
  }
  // Legacy metadata is restricted to the two existing known option operations.
  const code = config.apiCode ?? (config.url === '/api/v1/categories' ? 'GET_CATEGORIES' :
    /^\/api\/v1\/categories\/\{(?:parentCategoryId|id)\}\/dependent-options$/.test(config.url ?? '') ? 'GET_DEPENDENT_OPTIONS' : '')
  if (config.method !== 'GET' || !['GET_CATEGORIES', 'GET_DEPENDENT_OPTIONS'].includes(code)) {
    throw new Error('Unsupported configured API code.')
  }
  const path = '/api/gateway/' + code
  const query = new URLSearchParams()
  for (const [key, binding] of Object.entries(config.pathParameters ?? {})) {
    if (code !== 'GET_DEPENDENT_OPTIONS' || !['id', 'parentCategoryId'].includes(key))
      throw new Error('Unsupported API path parameter.')
    const value = resolveBinding(binding, values)
    if (!value) throw new Error('Missing API path parameter: ' + key)
    query.set('parentCategoryId', value)
  }
  for (const [key, binding] of Object.entries(config.queryParameters ?? {})) {
    if (['page', 'limit', 'tenantid', 'parentcategoryid', 'id'].includes(key.toLowerCase()))
      throw new Error('Reserved API parameter: ' + key)
    const value = resolveBinding(binding, values)
    if (!value) throw new Error('Missing API query parameter: ' + key)
    query.set(key, value)
  }
  const options: FieldOption[] = []
  const seen = new Set<string>()
  for (let page = 1; page <= 1000; page++) {
    query.set('page', String(page))
    query.set('limit', String(PAGE_SIZE))
    const result = await requestJson<Record<string, unknown>>(
      path + '?' + query,
      'Loading configured options failed.',
      { redirect: 'error' }
    )
    const items = result[config.responseMapping.items]
    const total = result.total
    if (!Array.isArray(items) || typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) {
      throw new Error('Invalid configured API response.')
    }
    for (const item of items) {
      const value: unknown = item?.[config.responseMapping.value]
      const label: unknown = item?.[config.responseMapping.label]
      if ((typeof value !== 'string' && typeof value !== 'number') ||
          typeof label !== 'string' || !String(value) || seen.has(String(value))) {
        throw new Error('Invalid or duplicate configured option.')
      }
      seen.add(String(value))
      options.push({ value: String(value), label })
    }
    if (options.length > total) throw new Error('Inconsistent configured API pagination.')
    if (options.length === total) return options
    if (!items.length) throw new Error('Incomplete configured API response.')
  }
  throw new Error('Configured API pagination limit exceeded.')
}

/**
 * Loads the current tenant's saved form record using the existing record
 * endpoint. Treats HTTP 404 as the expected absence of a record and returns
 * null, while preserving other failures as structured API errors. Successful
 * responses retain the existing record contract so initialization and
 * persistence behaviour remain unchanged.
 */
export async function getRecord(): Promise<FormRecord | null> {
  const response = await request('/api/gateway/GET_FORM_RECORD')
  if (response.status === 404) return null
  if (!response.ok) throw await readApiError(response, 'Loading the record failed.')
  return (await response.json()) as FormRecord
}

export async function saveRecord(payload: SaveRecordPayload, isStatic: boolean): Promise<FormRecord> {
  return requestJson<FormRecord>(
    `/api/gateway/FORM_SAVE?static=${isStatic}`,
    'Saving the form failed.',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  )
}

export class ApiError extends Error {
  readonly status: number
  readonly problem: ApiProblemDetails

  /**
   * Constructs a typed API failure that retains both the HTTP status and
   * structured problem details supplied by the backend. Keeps the ordinary Error
   * message available to existing callers, including the dynamic option loader,
   * while allowing save orchestration to inspect field-specific validation data
   * without reparsing a response body or losing error identifiers.
   */
  constructor(message: string, status: number, problem: ApiProblemDetails) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
  }
}

/**
 * Reads an unsuccessful HTTP response once and preserves its Problem Details
 * payload, including validation errors and machine-readable codes. Builds a
 * human-readable fallback when the response is not valid JSON or lacks useful
 * details. Returns a typed error compatible with existing message-based
 * consumers while enabling field-specific handling during form submission.
 */
async function readApiError(response: Response, fallback: string): Promise<ApiError> {
  try {
    const body = await response.json() as ApiProblemDetails
    const messages = Object.values(body.errors ?? {}).flat()
    return new ApiError(
      messages.join(' ') || body.detail || body.title || fallback,
      response.status,
      body
    )
  } catch {
    return new ApiError(fallback + ' (HTTP ' + response.status + ').', response.status, {})
  }
}

/** Uploads one opaque file through the existing tenant-aware gateway transport. */
export async function uploadFile(file: File, mode: UploadMode, signal: AbortSignal): Promise<FileUploadResult> {
  const body = mode === 'multipart' ? new FormData() : file
  if (body instanceof FormData) body.append('file', file)
  return requestJson<FileUploadResult>(
    mode === 'multipart' ? '/api/gateway/FILE_UPLOAD' : '/api/gateway/FILE_UPLOAD_RAW',
    'File upload failed.',
    {
      method: 'POST',
      body,
      signal,
      ...(mode === 'raw' ? { headers: { 'Content-Type': 'application/octet-stream' } } : {}),
    },
  )
}

/** Sends form values and new file bytes in one tenant-aware request. */
export async function saveRecordWithFiles(payload: SaveRecordPayload, changes: AttachmentChanges,
  files: PendingAttachment[], isStatic: boolean): Promise<FormRecord> {
  const body = new FormData()
  body.append('payload', JSON.stringify(payload))
  body.append('attachmentChanges', JSON.stringify(changes))
  for (const item of files) body.append(`files[${item.clientId}]`, item.file, item.file.name)
  return requestJson<FormRecord>(`/api/gateway/FORM_SAVE_WITH_FILES?static=${isStatic}`,
    'Saving form and attachments failed.', { method: 'PUT', body })
}

/** Retrieves a saved attachment through the existing tenant-aware transport. */
export async function getAttachmentFile(id: number, download: boolean, signal?: AbortSignal): Promise<Blob> {
  const response = await request(`/api/gateway/${download ? 'FILE_DOWNLOAD' : 'FILE_VIEW'}?attachmentId=${id}`, { signal })
  if (!response.ok) throw await readApiError(response, 'Unable to retrieve attachment.')
  return response.blob()
}

/** Retrieves optional project metadata using the same tenant-aware gateway transport. */
export function getProjectConfig(): Promise<unknown> {
  return requestJson<unknown>('/api/gateway/GET_PROJECT_CONFIG', 'Loading project configuration failed.')
}

export function getPrototypeTenantId(): number { return Number(resolvePrototypeTenant(TENANT_ID)) }

/** TR-09: one multipart gateway call for Core, project and attachment changes. */
export async function saveUnifiedRecordWithFiles(payload: UnifiedSavePayload, changes: AttachmentChanges,
  files: PendingAttachment[], isStatic: boolean): Promise<FormRecord> {
  const body = new FormData()
  body.append('payload', JSON.stringify(payload))
  body.append('attachmentChanges', JSON.stringify(changes))
  for (const item of files) body.append(`files[${item.clientId}]`, item.file, item.file.name)
  const result = await requestJson<{ success: boolean; record: FormRecord }>(
    `/api/gateway/FORM_SAVE_WITH_PROJECT_AND_FILES?static=${isStatic}`,
    'Saving Core and project details failed.', { method: 'POST', body })
  if (!result.success || !result.record) throw new Error('Unified save did not complete.')
  return result.record
}

/** Returns the active tenant project's saved draft, if a record exists. */
export async function getSavedProjectData(): Promise<{ projectCode: string; contractVersion: number; values: Record<string, string> } | null> {
  const response = await request('/api/gateway/GET_PROJECT_RECORD')
  if (response.status === 404) return null
  if (!response.ok) throw await readApiError(response, 'Loading saved project details failed.')
  return (await response.json()) as { projectCode: string; contractVersion: number; values: Record<string, string> }
}
