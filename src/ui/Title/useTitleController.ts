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
import { runWithLoadingTransition } from '../loading-transition'
import type { Mode } from './types'

function startStandardGame() {
  void runWithLoadingTransition('Создание нового мира', () => {
    engine.newGame(standardCharacter())
    engine.lock()
  }).catch((error) => console.error('Не удалось начать новую игру', error))
}
function loadSave(slot: string) {
  void runWithLoadingTransition('Загрузка сохранения', () => engine.loadGame(slot)).catch((error) => console.error('Не удалось загрузить сохранение', error))
}
function loadBunkerSaveToSurface(slot: string) {
  void runWithLoadingTransition('Выход на поверхность', async () => {
    const loaded = await engine.loadGame(slot)
    if (loaded && useGame.getState().flags.bunker_mode === true) engine.exitBunkerToSurface()
  }).catch((error) => console.error('Не удалось выйти из бункера', error))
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
  const bunkerSave = saves.find((save) => save.ok && save.bunkerMode)

  const saveHint = lastSave
    ? /ур\./i.test(lastSave.label)
      ? lastSave.label
      : `${lastSave.label} · ур. ${lastSave.level}`
    : 'Нет сохранённого путешествия'

  const editorAvailable = typeof __ARCHON_EDITOR_AVAILABLE__ !== 'undefined' && __ARCHON_EDITOR_AVAILABLE__
  const surfaceExitAvailable = ready && !!bunkerSave
  const rows = useMemo(
    () => [
      { code: 'KeyN', need: ready, act: startStandardGame },
      { code: 'KeyC', need: ready && !!lastSave, act: () => lastSave && loadSave(lastSave.slot) },
      { code: 'KeyL', need: ready && !!saves.length, act: () => setMode('load') },
      { code: 'KeyO', need: true, act: () => setMode('settings') },
      { code: 'KeyH', need: true, act: () => setMode('controls') },
      { code: 'KeyA', need: true, act: () => setMode('about') },
      ...(surfaceExitAvailable ? [{ code: 'KeyB', need: true, act: () => bunkerSave && loadBunkerSaveToSurface(bunkerSave.slot) }] : []),
      ...(editorAvailable ? [{ code: 'KeyE', need: true, act: () => window.dispatchEvent(new CustomEvent('archon:open-editor')) }] : []),
    ],
    [saves.length, lastSave, bunkerSave, ready, editorAvailable, surfaceExitAvailable],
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
    ...(surfaceExitAvailable ? ['Загрузить последнее сохранение и сразу выйти к южным воротам'] : []),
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
    loadSave,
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
    surfaceExitAvailable,
    rows,
    back,
    selectionHint,
    dialogName,
  }
}
export type TitleViewState = ReturnType<typeof useTitleController>
