import { useEffect, useState } from 'react'
import { projectStorage } from './storage'
import { DEFAULT_PROJECT, type ProjectDocument } from './types'

/** Проект для экранов игры. До загрузки и при ошибке действует встроенное меню. */
export function useProject(): ProjectDocument {
  const [project, setProject] = useState(DEFAULT_PROJECT)
  useEffect(() => {
    let alive = true
    const load = () => void projectStorage.project().then((value) => { if (alive) setProject(value) }).catch((error) => console.warn('[project]', error))
    load()
    window.addEventListener('archon:project-changed', load)
    return () => { alive = false; window.removeEventListener('archon:project-changed', load) }
  }, [])
  return project
}
