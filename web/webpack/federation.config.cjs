// Phase 3 local-only mapping; Phase 4 will replace it with runtime metadata.
const locked = require('../package-lock.json').packages
const reactVersion = locked['node_modules/react'].version
const domVersion = locked['node_modules/react-dom'].version

const shared = (packageName, requiredVersion) => ({
  packageName,
  singleton: true,
  strictVersion: true,
  requiredVersion,
})

module.exports = {
  name: 'dynamicFormCore',
  remotes: {
    pngProject: 'pngProject@http://localhost:3001/remoteEntry.js',
  },
  shared: {
    react: shared('react', reactVersion),
    'react/jsx-runtime': shared('react', reactVersion),
    'react/jsx-dev-runtime': shared('react', reactVersion),
    'react-dom': shared('react-dom', domVersion),
    'react-dom/client': shared('react-dom', domVersion),
  },
}
