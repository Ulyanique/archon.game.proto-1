import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from '../ui/ErrorBoundary'
import { App } from './ui/App'
import './studio.css'

createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>)
