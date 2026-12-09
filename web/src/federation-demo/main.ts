// Separate asynchronous entry: the ordinary core form remains unchanged.
void import('./bootstrap').catch((error: unknown) => {
  console.error('Unable to start the federation demo.', error)
  const root = document.getElementById('root')
  if (root) root.textContent = 'Unable to start the federation demo. Please reload.'
})
