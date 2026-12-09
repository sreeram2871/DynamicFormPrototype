const { dependencies } = require('./package.json')
const shared = (packageName, requiredVersion) => ({ packageName, requiredVersion, singleton: true, strictVersion: true })
module.exports = {
  name: 'customerBProject', filename: 'remoteEntry.js',
  exposes: { './WelcomeComponent': './src/components/WelcomeComponent.tsx', './CustomerSummary': './src/components/CustomerSummary.tsx' },
  shared: {
    react: shared('react', dependencies.react),
    'react/jsx-runtime': shared('react', dependencies.react),
    'react/jsx-dev-runtime': shared('react', dependencies.react),
    'react-dom': shared('react-dom', dependencies['react-dom']),
    'react-dom/client': shared('react-dom', dependencies['react-dom']),
  },
}
