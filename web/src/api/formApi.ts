import type { FormConfig } from '../types/formConfig'
import type { FormRecord, SaveRecordPayload } from '../types/formRecord'

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5196'
// Simple POC-level tenant identification: a single header sent with every request. Centralized
// here so no component needs to know about it individually.
const TENANT_ID = import.meta.env.VITE_TENANT_ID ?? '2'

// fetch only rejects when the server cannot be reached; give that a readable message.
async function request(path: string, init?: RequestInit): Promise<Response> {
  const headers = { ...(init?.headers ?? {}), 'X-Tenant-Id': TENANT_ID }
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, headers })
  } catch {
    throw new Error('Cannot reach the server. Check that the API is running and try again.')
  }
}

export async function getConfig(): Promise<FormConfig> {
  const response = await request('/api/config')
  if (!response.ok) {
    throw new Error(`Loading the form configuration failed (${response.status}).`)
  }
  return (await response.json()) as FormConfig
}

// Returns null when no record has been saved yet (404).
export async function getRecord(): Promise<FormRecord | null> {
  const response = await request('/api/record')
  if (response.status === 404) {
    return null
  }
  if (!response.ok) {
    throw new Error(`Loading the record failed (${response.status}).`)
  }
  return (await response.json()) as FormRecord
}

// Creates or updates the single record and returns what the API stored.
export async function saveRecord(payload: SaveRecordPayload, isStatic: boolean): Promise<FormRecord> {
  const response = await request(`/api/record?static=${isStatic}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error(await readErrorMessage(response))
  }
  return (await response.json()) as FormRecord
}

// Turns an ASP.NET validation response ({ errors: { Name: ["..."] } }) into readable text.
async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { errors?: Record<string, string[]> }
    const messages = Object.values(body.errors ?? {}).flat()
    if (messages.length > 0) {
      return messages.join(' ')
    }
  } catch {
    // Body was not JSON; fall through to the generic message.
  }
  return `Saving failed (${response.status}). Please try again.`
}
