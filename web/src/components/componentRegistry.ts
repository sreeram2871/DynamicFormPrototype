import type { ComponentType } from 'react'
import type { ComponentProps } from '../types/componentConfig'
import { AddressComponent } from './AddressComponent'

export const componentRegistry: Readonly<Record<string, ComponentType<ComponentProps>>> = Object.freeze({
  address: AddressComponent,
})
