// Type declarations for the two Phase 3 remote module contracts.
declare module 'pngProject/WelcomeComponent' {
  import type { ComponentType } from 'react'
  const WelcomeComponent: ComponentType
  export default WelcomeComponent
}

declare module 'pngProject/SampleMethods' {
  export function multiplyByTwo(value: number): number
}
