import { createRoot } from 'react-dom/client'
import WelcomeComponent from './components/WelcomeComponent'
const root = document.getElementById('root')
if (!root) throw new Error('Missing root.')
createRoot(root).render(<WelcomeComponent />)
