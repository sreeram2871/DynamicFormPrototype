const { dependencies } = require('./package.json')

const shared = (packageName, requiredVersion) => ({
  packageName,
  singleton: true,
  strictVersion: true,
  requiredVersion,
})

module.exports = {
  name: 'pngProject',
  filename: 'remoteEntry.js',
  exposes: {
    './WelcomeComponent': './src/components/WelcomeComponent.tsx',
    './SampleMethods': './src/methods/sampleMethods.ts',
    './DiscountPanel': './src/components/DiscountPanel.tsx',
    './ExtensionMethods': './src/methods/extensionMethods.ts',
    './ApprovalPage': './src/components/ApprovalPage.tsx',
  },
  shared: {
    react: shared('react', dependencies.react),
    'react/jsx-runtime': shared('react', dependencies.react),
    'react/jsx-dev-runtime': shared('react', dependencies.react),
    'react-dom': shared('react-dom', dependencies['react-dom']),
    'react-dom/client': shared('react-dom', dependencies['react-dom']),
  },
}
