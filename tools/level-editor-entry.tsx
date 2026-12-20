import { createRoot } from 'react-dom/client'
import { LevelEditorApp } from './LevelEditorApp'
import './level-editor.css'
import './level-editor-blueprint.css'

const root = document.getElementById('root')
if (!root) throw new Error('Level editor root element is missing')
createRoot(root).render(<LevelEditorApp />)
