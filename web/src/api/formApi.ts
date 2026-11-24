import type {
  ApiConfiguration,
  FieldOption,
  DynamicFieldConfig,
  FormConfig,
  PagedResponse,
} from '../types/formConfig'
import type { FormRecord, SaveRecordPayload } from '../types/formRecord'

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5196'
const TENANT_ID = import.meta.env.VITE_TENANT_ID ?? '2'
const PAGE_SIZE = 100

async function request(path: string, init?: RequestInit): Promise<Response> {
  const headers = { ...(init?.headers ?? {}), 'X-Tenant-Id': TENANT_ID }
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, headers })
  } catch {
    throw new Error('Cannot reach the server. Check that the API is running and try again.')
  }
}

async function requestJson<T>(path: string, message: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init)
  if (!response.ok) throw new Error(await readErrorMessage(response, message))
  return (await response.json()) as T
}

export async function getConfig(): Promise<FormConfig> {
  return requestJson<FormConfig>('/api/v1/form-configurations', 'Loading the form configuration failed.')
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
      `/api/v1/conditional-field-rules?${query.toString()}`,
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
  return binding.startsWith(' read-only local API described by field metadata. Resolves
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
  let path = config.url
  for (const [key, binding] of Object.entries(config.pathParameters ?? {})) {
    const value = resolveBinding(binding, values)
    if (!value) throw new Error('Missing API path parameter: ' + key)
    path = path.replaceAll('{' + key + '}', encodeURIComponent(value))
  }
  // Trusted server metadata may select versioned local read endpoints, never external URLs.
  if (config.method !== 'GET' || !/^\/api\/v1\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+$/.test(path)) {
    throw new Error('Unsupported configured API endpoint.')
  }
  const query = new URLSearchParams()
  for (const [key, binding] of Object.entries(config.queryParameters ?? {})) {
    if (['page', 'limit', 'tenantid'].includes(key.toLowerCase())) throw new Error('Reserved API parameter: ' + key)
    const value = resolveBinding(binding, values)
    if (!value) throw new Error('Missing API query parameter: ' + key)
    query.set(key, value)
  }
  const options: FieldOption[] = []
  const seen = new Set<string>()
  for (let page = 1; page <= 1000; page++) {
    query.set('page', String(page))
    query.set('limit', String(PAGE_SIZE))
    const result = await requestJson<Record<string, unknown>>(path + '?' + query, 'Loading configured options failed.', { redirect: 'error' })
    const items = result[config.responseMapping.items]
    const total = result.total
    if (!Array.isArray(items) || typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) {
      throw new Error('Invalid configured API response.')
    }
    for (const item of items) {
      const value: unknown = item?.[config.responseMapping.value]
      const label: unknown = item?.[config.responseMapping.label]
      if ((typeof value !== 'string' && typeof value !== 'number') || typeof label !== 'string' || !String(value) || seen.has(String(value))) {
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

export async function getRecord(): Promise<FormRecord | null> {
  const response = await request('/api/v1/form-records/current')
  if (response.status === 404) return null
  if (!response.ok) throw new Error(await readErrorMessage(response, 'Loading the record failed.'))
  return (await response.json()) as FormRecord
}

export async function saveRecord(payload: SaveRecordPayload, isStatic: boolean): Promise<FormRecord> {
  return requestJson<FormRecord>(
    `/api/v1/form-records/current?static=${isStatic}`,
    'Saving the form failed.',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  )
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as {
      title?: string
      detail?: string
      errors?: Record<string, string[]>
      code?: string
    }
    const messages = Object.values(body.errors ?? {}).flat()
    if (messages.length > 0) return messages.join(' ')
    return body.detail ?? body.title ?? fallback
  } catch {
    return `${fallback} (HTTP ${response.status}).`
  }
}
) ? values[binding.slice(1)] : binding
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
  let path = config.url
  for (const [key, binding] of Object.entries(config.pathParameters ?? {})) {
    const value = resolveBinding(binding, values)
    if (!value) throw new Error('Missing API path parameter: ' + key)
    path = path.replaceAll('{' + key + '}', encodeURIComponent(value))
  }
  // Trusted server metadata may select versioned local read endpoints, never external URLs.
  if (config.method !== 'GET' || !/^\/api\/v1\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+$/.test(path)) {
    throw new Error('Unsupported configured API endpoint.')
  }
  const query = new URLSearchParams()
  for (const [key, binding] of Object.entries(config.queryParameters ?? {})) {
    if (['page', 'limit', 'tenantid'].includes(key.toLowerCase())) throw new Error('Reserved API parameter: ' + key)
    const value = resolveBinding(binding, values)
    if (!value) throw new Error('Missing API query parameter: ' + key)
    query.set(key, value)
  }
  const options: FieldOption[] = []
  const seen = new Set<string>()
  for (let page = 1; page <= 1000; page++) {
    query.set('page', String(page))
    query.set('limit', String(PAGE_SIZE))
    const result = await requestJson<Record<string, unknown>>(path + '?' + query, 'Loading configured options failed.', { redirect: 'error' })
    const items = result[config.responseMapping.items]
    const total = result.total
    if (!Array.isArray(items) || typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) {
      throw new Error('Invalid configured API response.')
    }
    for (const item of items) {
      const value: unknown = item?.[config.responseMapping.value]
      const label: unknown = item?.[config.responseMapping.label]
      if ((typeof value !== 'string' && typeof value !== 'number') || typeof label !== 'string' || !String(value) || seen.has(String(value))) {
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

export async function getRecord(): Promise<FormRecord | null> {
  const response = await request('/api/v1/form-records/current')
  if (response.status === 404) return null
  if (!response.ok) throw new Error(await readErrorMessage(response, 'Loading the record failed.'))
  return (await response.json()) as FormRecord
}

export async function saveRecord(payload: SaveRecordPayload, isStatic: boolean): Promise<FormRecord> {
  return requestJson<FormRecord>(
    `/api/v1/form-records/current?static=${isStatic}`,
    'Saving the form failed.',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  )
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as {
      title?: string
      detail?: string
      errors?: Record<string, string[]>
      code?: string
    }
    const messages = Object.values(body.errors ?? {}).flat()
    if (messages.length > 0) return messages.join(' ')
    return body.detail ?? body.title ?? fallback
  } catch {
    return `${fallback} (HTTP ${response.status}).`
  }
}
