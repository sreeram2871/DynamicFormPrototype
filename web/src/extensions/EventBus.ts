export type ProjectEvent = 'form:valuesChanged' | 'form:saved' | 'project:calculationCompleted' | 'project:approvalCompleted'
const eventNames = new Set<string>(['form:valuesChanged','form:saved','project:calculationCompleted','project:approvalCompleted'])

/** A form-instance scoped event channel. Events never authorize or persist data. */
export class EventBus {
  private target = new EventTarget()
  publish(type: string, detail: Record<string, string>) {
    if (!eventNames.has(type) || !detail || typeof detail !== 'object' ||
        Object.values(detail).some(value => typeof value !== 'string' || value.length > 1000))
      throw new Error('Invalid project event.')
    this.target.dispatchEvent(new CustomEvent(type, { detail: Object.freeze({ ...detail }) }))
  }
  subscribe(type: ProjectEvent, listener: (detail: Readonly<Record<string, string>>) => void): () => void {
    if (!eventNames.has(type)) throw new Error('Invalid project event.')
    const handler = (event: Event) => {
      try { listener((event as CustomEvent<Record<string, string>>).detail) }
      catch (cause) { console.error('[Project event] Subscriber failed',cause) }
    }
    this.target.addEventListener(type, handler)
    return () => this.target.removeEventListener(type, handler)
  }
}
