// Keep Vite's existing main.tsx untouched. The asynchronous boundary prepares
// the Webpack entry for shared Module Federation dependencies in a later phase.
document.documentElement.dataset.federation = 'enabled'
void import('./main.tsx').catch((error: unknown) => {
  console.error('Unable to start the core application.', error)
  const root = document.getElementById('root')
  if (root) root.textContent = 'Unable to start the application. Please reload and try again.'
})
