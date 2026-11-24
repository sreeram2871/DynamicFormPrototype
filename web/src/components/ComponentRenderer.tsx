import { componentRegistry } from './componentRegistry'
import type { ComponentProps } from '../types/componentConfig'

/**
 * Resolves an already validated component instance through the approved
 * component registry and renders the associated React implementation with the
 * common host contract. Rejects unknown types explicitly instead of silently
 * dropping configured content. Keeps the main form independent of concrete
 * reusable components and does not execute code or imports supplied by
 * metadata.
 */
export function ComponentRenderer(props: ComponentProps) {
  const type = props.component.type
  if (!Object.hasOwn(componentRegistry, type)) throw new Error('Unsupported component type: ' + type)
  const Component = componentRegistry[type]
  return <Component {...props} />
}
