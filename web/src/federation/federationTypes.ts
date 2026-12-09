export interface RemoteDefinition {
  containerName: string
  remoteEntryPath: string
}
export type ModuleExports = Record<string, unknown>
export interface RemoteContainer {
  init(scope: unknown): void | Promise<void>
  get(module: string): Promise<() => unknown>
}
export interface FederationRuntime {
  origin: string
  loadScript(url: string): Promise<void>
  getContainer(name: string): unknown
  initializeShareScope(): Promise<unknown>
}
