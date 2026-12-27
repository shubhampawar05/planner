import '@fontsource-variable/fraunces/opsz.css'
import '@fontsource-variable/fraunces/opsz-italic.css'
import '@fontsource-variable/manrope/index.css'
import '@fontsource-variable/doto/index.css'
import './styles/base.css'
import './styles/pages.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { watchForUpdates } from './update'

watchForUpdates()
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
