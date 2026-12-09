void import('./bootstrap').catch(error => { console.error(error); const root = document.getElementById('root'); if (root) root.textContent = 'Unable to start Customer B.' })
