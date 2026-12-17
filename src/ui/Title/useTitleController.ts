import { useMemo, useRef, useState } from 'react'
import { engine } from '../../engine/engine'
import { standardCharacter } from '../../game/creation'
import { type SaveMeta } from '../../engine/saves'
import { useGame } from '../../game/store'
import { useAmbientAudio } from './hooks/ambient-audio'
import { useArtVisibility } from './hooks/art-visibility'
import { useBackdropView } from './hooks/backdrop-view'
import { useDialogFocus } from './hooks/dialog-focus'
import { useMenuNavigation } from './hooks/menu-navigation'
import { useReducedMotion } from './hooks/reduced-motion'
import { useSaveList } from './hooks/save-list'
import { qualityName } from './menu-row'
import type { Mode } from './types'

function startStandardGame() {
  engine.newGame(standardCharacter())
  engine.lock()
}

export function useTitleController(ready: boolean) {
  const screen = useGame((s) => s.screen)

  const titleReady = useGame((s) => s.titleReady)

  const quality = useGame((s) => s.settings.quality)

  const [mode, setMode] = useState<Mode>('menu')

  const [saves, setSaves] = useState<SaveMeta[]>([])

  const [sel, setSel] = useState(0)

  const [artReady, setArtReady] = useState(false)

  useArtVisibility({ screen, artReady })

  const nav = useRef<HTMLElement>(null)

  const dialog = useRef<HTMLDivElement>(null)

  useSaveList({ screen, setMode, setSaves, setSel })

  useBackdropView({ titleReady, mode })

  useReducedMotion({ screen, titleReady })

  const lastSave = saves[0]

  const saveHint = lastSave
    ? /ур\./i.test(lastSave.label)
      ? lastSave.label
      : `${lastSave.label} · ур. ${lastSave.level}`
    : 'Нет сохранённого путешествия'

  const editorAvailable = Boolean((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV)
  const rows = useMemo(
    () => [
      { code: 'KeyN', need: ready, act: startStandardGame },
      { code: 'KeyC', need: ready && !!lastSave, act: () => lastSave && engine.loadGame(lastSave.slot) },
      { code: 'KeyL', need: ready && !!saves.length, act: () => setMode('load') },
      { code: 'KeyO', need: true, act: () => setMode('settings') },
      { code: 'KeyH', need: true, act: () => setMode('controls') },
      { code: 'KeyA', need: true, act: () => setMode('about') },
      ...(editorAvailable ? [{ code: 'KeyE', need: true, act: () => window.open('/tools/level-editor.html', '_blank', 'noopener') }] : []),
    ],
    [saves.length, lastSave, ready, editorAvailable],
  )

  useMenuNavigation({ screen, mode, sel, setSel, nav, rows })

  // Диалог не отдаёт Tab фоновому меню; Esc и возврат фокуса работают во всех окнах.
  useDialogFocus({ screen, mode, setMode, dialog })

  useAmbientAudio({ screen })

  const back = () => setMode('menu')

  const selectionHint = [
    'ПРИЁМНАЯ-9 / СЕКТОР 07 · АЛЬФА 01',
    saveHint,
    saves.length ? `Доступно сохранений: ${saves.length}` : 'Архив сохранений пуст',
    `Графика: ${qualityName(quality)}`,
    'Клавиатура, мышь и основные действия',
    'Мир и возможности ARCHON',
    ...(editorAvailable ? ['Процедурный редактор сцен · сохранение в репозиторий'] : []),
  ][sel]

  const dialogName = {
    menu: '',
    create: 'Новая игра',
    load: 'Загрузка',
    settings: 'Настройки',
    about: 'О проекте',
    controls: 'Управление',
  }[mode]
  return {
    ready,
    screen,
    titleReady,
    quality,
    mode,
    setMode,
    saves,
    setSaves,
    sel,
    setSel,
    artReady,
    setArtReady,
    nav,
    dialog,
    lastSave,
    saveHint,
    rows,
    back,
    selectionHint,
    dialogName,
  }
}
export type TitleViewState = ReturnType<typeof useTitleController>
