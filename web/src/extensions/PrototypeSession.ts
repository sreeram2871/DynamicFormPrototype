/** Local prototype identity comes from deployment configuration, not URL input.
 * This is not an authenticated session. Configure VITE_TENANT_ID before startup. */
export function resolvePrototypeTenant(configured: string): string {
  return configured
}
