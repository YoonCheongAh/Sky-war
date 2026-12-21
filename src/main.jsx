import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import SkyWarApp from './SkyWar/SkyWarApp'
import { AuthProvider } from './auth/AuthContext'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <SkyWarApp />
    </AuthProvider>
  </StrictMode>
)
