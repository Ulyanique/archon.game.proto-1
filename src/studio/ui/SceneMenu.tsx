import { useEffect, useRef, useState } from 'react'
import { SCENE_TEMPLATES } from '../../engine/scene/create'
import { deleteScene, duplicateScene, importSceneFile, newScene, openScene, revertScene } from '../state/session'
import { edit, studio, useStudio } from '../state/store'
import { ExampleGallery } from './ExampleGallery'
import { TextField, IconButton } from './fields'
import { Icon } from './icons'

function download() {
  const { document: scene } = studio()
  if (!scene) return
  const url = URL.createObjectURL(new Blob([JSON.stringify(scene)], { type: 'application/json' })), link = document.createElement('a')
  link.href = url; link.download = `${scene.id}.archon-scene.json`; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
/** Сцены проекта: открыть, создать по шаблону, переименовать, скопировать, удалить. */
export function SceneMenu() {
  const [open, setOpen] = useState(false), [name, setName] = useState(''), [confirm, setConfirm] = useState<string | null>(null)
  const scene = useStudio((state) => state.document), scenes = useStudio((state) => state.scenes), box = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false) }, key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false) } }
    window.addEventListener('pointerdown', close, true); window.addEventListener('keydown', key, true)
    return () => { window.removeEventListener('pointerdown', close, true); window.removeEventListener('keydown', key, true); setConfirm(null) }
  }, [open])
  const run = (act: () => unknown) => { setOpen(false); void act() }
  return (
    <div className="st-scene" ref={box}>
      <button type="button" className="st-scene-name" aria-expanded={open} onClick={() => setOpen(!open)}>{scene?.name ?? 'Загрузка…'}<Icon name="chevron" size={10} /></button>
      {open && <div className="st-pop" role="dialog" aria-label="Сцены">
        <TextField label="Имя сцены" value={scene?.name ?? ''} max={120} onChange={(value) => { if (value.trim()) edit('Имя сцены', (draft) => { draft.name = value.trim() }) }} />
        <small>Сцены</small>
        <div className="st-scenes">{scenes.map((item) => <div key={item.id}><button type="button" aria-current={item.id === scene?.id} onClick={() => run(() => openScene(item.id))}>{item.name}</button>{confirm === item.id ? <button type="button" className="st-danger" onClick={() => { setConfirm(null); void deleteScene(item.id) }}>Удалить?</button> : <IconButton icon="close" size={12} label={`Удалить «${item.name}»`} onClick={() => setConfirm(item.id)} />}</div>)}</div>
        <small>Новая сцена</small>
        <input className="st-text" value={name} placeholder="Название" aria-label="Название новой сцены" onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation(); if (event.key === 'Enter') run(() => newScene(name || 'Новая сцена', 'empty')) }} />
        <div className="st-templates">{SCENE_TEMPLATES.map((item) => <button key={item.id} type="button" onClick={() => run(() => newScene(name || item.name, item.id))}><b>{item.name}</b><span>{item.hint}</span></button>)}</div>
        <small>Примеры</small>
        <ExampleGallery onOpen={(id, title) => run(() => newScene(name || title, `example:${id}`))} />
        <small>Файл</small>
        <div className="st-buttons"><button type="button" onClick={() => run(duplicateScene)}>Сохранить как копию</button><button type="button" onClick={() => run(revertScene)}>Вернуть сохранённую</button><button type="button" onClick={() => run(download)}>Скачать</button><button type="button" onClick={() => file.current?.click()}>Открыть файл</button><a href="../tools/level-editor.html">Старый редактор бункера</a></div>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) run(() => importSceneFile(picked)) }} />
      </div>}
    </div>
  )
}
