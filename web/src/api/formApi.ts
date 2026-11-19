import type { FormConfig, DynamicFieldConfig } from '../types/formConfig'
import type { FormRecord, SaveRecordPayload } from '../types/formRecord'

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5196'
// POC tenant identification. All requests use the same tenant header.
const TENANT_ID = import.meta.env.VITE_TENANT_ID ?? '2'

async function request(path: string, init?: RequestInit): Promise<Response> {
  const headers = { ...(init?.headers ?? {}), 'X-Tenant-Id': TENANT_ID }
  try {
    return await fetch(\`\${API_BASE_URL}\${path}\`, { ...init, headers })
  } catch {
    throw new Error('Cannot reach the server. Check that the API is running and try again.')
  }
}

export async function getConfig(): Promise<FormConfig> {
  const response = await request('/api/config')
  if (!response.ok) {
    throw new Error(\`Loading the form configuration failed (\${response.status}).\`)
  }
  return (await response.json()) as FormConfig
}

export async function getDependentFields(
  parentFieldKey: string,
  selectedValue: string,
): Promise<DynamicFieldConfig[]> {
  const query = new URLSearchParams({ parentFieldKey, selectedValue })
  const response = await request(\`/api/config/dependent-fields?\${query.toString()}\`)
  if (!response.ok) {
    throw new Error(\`Loading fields for \${parentFieldKey} failed (\${response.status}).\`)
  }
  return (await response.json()) as DynamicFieldConfig[]
}

// Returns null when no record has been saved yet (404).
export async function getRecord(): Promise<FormRecord | null> {
  const response = await request('/api/record')
  if (response.status === 404) return null
  if (!response.ok) {
    throw new Error(\`Loading the record failed (\${response.status}).\`)
  }
  return (await response.json()) as FormRecord
}

export async function saveRecord(payload: SaveRecordPayload, isStatic: boolean): Promise<FormRecord> {
  const response = await request(\`/api/record?static=\${isStatic}\`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!response.ok) throw new Error(await readErrorMessage(response))
  return (await response.json()) as FormRecord
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { errors?: Record<string, string[]>; title?: string }
    const messages = Object.values(body.errors ?? {}).flat()
    if (messages.length > 0) return messages.join(' ')
    if (body.title) return body.title
  } catch {
    // Body was not JSON; use a status-based message.
  }
  return \`Saving failed (\${response.status}). Please try again.\`
}