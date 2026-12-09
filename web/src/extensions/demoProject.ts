import type { ProjectConfig } from './contracts'
// Synthetic development fixture; actual form integration resolves configuration via the Gateway.
export const demoProject: ProjectConfig = {
  tenantId: 2, projectCode: 'PNG', containerName: 'pngProject',
  remoteEntryPath: 'http://localhost:3001/remoteEntry.js', version: '1.0.0', contractVersion: 1,
  extensions: [
    { code: 'WELCOME_UI', type: 'Component', module: './WelcomeComponent', exportName: 'default', label: 'Welcome' },
    { code: 'MULTIPLY_VALUE', type: 'Method', module: './SampleMethods', exportName: 'multiplyByTwo', label: 'Multiply value' },
  ],
}
