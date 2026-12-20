import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/huninn/chinese-traditional.css'
import '@fontsource/huninn/latin.css'
import { App } from './ui/App'
import './ui/style.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
