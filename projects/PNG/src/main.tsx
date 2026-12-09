// Leave an asynchronous startup boundary for Phase 3 shared dependencies.
void import('./bootstrap').catch((error: unknown) => {
  console.error('Unable to start the PNG project preview.', error)
  const root = document.getElementById('root')
  if (root) root.textContent = 'Unable to start the project preview. Please reload.'
})
