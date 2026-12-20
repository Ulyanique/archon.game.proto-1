import { createRoot } from 'react-dom/client'
import { LevelEditorApp } from './LevelEditorApp'
import './level-editor.css'
import './level-editor-blueprint.css'
import './level-editor-ui.css'
import './level-editor-docking.css'
import './level-editor-monochrome.css'
import './level-editor-content-browser.css'
import './level-editor-recovery.css'
import './level-editor-hierarchy.css'

const root = document.getElementById('root')
if (!root) throw new Error('Level editor root element is missing')
createRoot(root).render(<LevelEditorApp />)
