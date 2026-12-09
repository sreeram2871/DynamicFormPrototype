/** Explicit, synthetic development session; not authentication or authorization. */
export function resolvePrototypeTenant(configured: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return configured
  if (document.documentElement.dataset.federation !== 'enabled' ||
      new URLSearchParams(window.location.search).get('extensions') !== '1') return configured
  const requested = new URLSearchParams(window.location.search).get('demoTenant')
  return requested && ['1', '2', '3'].includes(requested) ? requested : configured
}
