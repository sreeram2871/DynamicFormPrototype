// Runtime remote resolution is handled by RemoteLoader; no build-time mapping.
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
  shared: {
    react: shared('react', reactVersion),
    'react/jsx-runtime': shared('react', reactVersion),
    'react/jsx-dev-runtime': shared('react', reactVersion),
    'react-dom': shared('react-dom', domVersion),
    'react-dom/client': shared('react-dom', domVersion),
  },
}
