import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { FederationDemo } from './FederationDemo'
import './demo.css'

const root = document.getElementById('root')
if (!root) throw new Error('Federation demo root is missing.')

createRoot(root).render(
  <StrictMode>
    <FederationDemo />
  </StrictMode>,
)
