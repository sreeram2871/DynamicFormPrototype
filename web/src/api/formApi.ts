import type {
  CategoryOption,
  DependentOption,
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

export async function getCategories(): Promise<CategoryOption[]> {
  const categories: CategoryOption[] = []
  let page = 1
  let total = 0

  do {
    const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
    const result = await requestJson<PagedResponse<CategoryOption>>(
      `/api/v1/categories?${query.toString()}`,
      'Loading categories failed.',
    )
    categories.push(...result.items)
    total = result.total
    page += 1
  } while (categories.length < total)

  return categories
}

export async function getDependentOptions(parentCategoryId: number): Promise<DependentOption[]> {
  const options: DependentOption[] = []
  let page = 1
  let total = 0

  do {
    const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
    const result = await requestJson<PagedResponse<DependentOption>>(
      `/api/v1/categories/${parentCategoryId}/dependent-options?${query.toString()}`,
      'Loading dependent dropdown options failed.',
    )
    options.push(...result.items)
    total = result.total
    page += 1
  } while (options.length < total)

  return options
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
