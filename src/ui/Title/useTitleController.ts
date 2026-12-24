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
import { titleRows } from './menu-model'
import { qualityName } from './menu-row'
import { useProject } from '../../project/use-project'
import { runWithLoadingTransition } from '../loading-transition'
import type { Mode } from './types'

function startNewGame(startScene: string | null) {
  if (!startScene) return startStandardGame()
  void runWithLoadingTransition('Загрузка сцены', async () => {
    const [{ projectStorage }, { startScene: play }] = await Promise.all([import('../../project/storage'), import('../../project/play-session')])
    const document = await projectStorage.scene(startScene)
    if (!document) throw new Error(`Стартовая сцена «${startScene}» не найдена`)
    await play(document)
    engine.lock()
  }).catch((error) => console.error('Не удалось начать новую игру', error))
}
function startStandardGame() {
  void runWithLoadingTransition('Создание нового мира', async () => {
    engine.newGame(standardCharacter())
    engine.lock()
    await engine.warmed
  }).catch((error) => console.error('Не удалось начать новую игру', error))
}
function loadSave(slot: string) {
  void runWithLoadingTransition('Загрузка сохранения', () => engine.loadGame(slot)).catch((error) => console.error('Не удалось загрузить сохранение', error))
}
function loadBunkerSaveToSurface(slot: string) {
  void runWithLoadingTransition('Выход на поверхность', async () => {
    const loaded = await engine.loadGame(slot)
    if (loaded && useGame.getState().flags.bunker_mode === true) engine.exitBunkerToSurface()
    await engine.warmed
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
  const bunkerSave = saves.find((save) => save.ok && save.bunkerMode && save.kind !== 'scene')

  const saveHint = lastSave
    ? lastSave.kind === 'scene'
      ? `Сцена «${lastSave.sceneName ?? lastSave.sceneId}» · ${lastSave.label}`
      : /ур\./i.test(lastSave.label)
        ? lastSave.label
        : `${lastSave.label} · ур. ${lastSave.level}`
    : 'Нет сохранённого путешествия'

  const savesHint = saves.length ? `Доступно сохранений: ${saves.length}` : 'Архив сохранений пуст'

  const editorAvailable = typeof __ARCHON_EDITOR_AVAILABLE__ !== 'undefined' && __ARCHON_EDITOR_AVAILABLE__
  const surfaceExitAvailable = ready && !!bunkerSave
  const { menu, startScene } = useProject()
  const rows = useMemo(
    () =>
      titleRows(menu, [
        { action: 'new', code: 'KeyN', need: ready, act: () => startNewGame(startScene), ...(ready ? {} : { label: 'Подготовка мира…', hint: 'Инициализация физики и мира' }), context: menu.status },
        { action: 'continue', code: 'KeyC', need: ready && !!lastSave, act: () => lastSave && loadSave(lastSave.slot), hint: saveHint, context: saveHint },
        { action: 'load', code: 'KeyL', need: ready && !!saves.length, act: () => setMode('load'), hint: savesHint, context: savesHint },
        { action: 'settings', code: 'KeyO', need: true, act: () => setMode('settings'), hint: `Графика: ${qualityName(quality)}`, context: `Графика: ${qualityName(quality)}` },
        { action: 'controls', code: 'KeyH', need: true, act: () => setMode('controls'), context: 'Клавиатура, мышь и основные действия' },
        { action: 'about', code: 'KeyA', need: true, act: () => setMode('about'), context: 'Мир и возможности ARCHON' },
        ...(surfaceExitAvailable
          ? [{ action: 'surface' as const, code: 'KeyB', need: true, act: () => bunkerSave && loadBunkerSaveToSurface(bunkerSave.slot), label: 'Выйти из бункера на поверхность', hint: 'Загрузить последнее сохранение и появиться у южных ворот Приёмной-9', context: 'Загрузить последнее сохранение и сразу выйти к южным воротам' }]
          : []),
        ...(editorAvailable ? [{ action: 'editor' as const, code: 'KeyE', need: true, act: () => window.dispatchEvent(new CustomEvent('archon:open-editor')), context: 'Любая сцена · сразу в игру' }] : []),
      ]),
    [menu, startScene, saves.length, lastSave, saveHint, savesHint, quality, bunkerSave, ready, editorAvailable, surfaceExitAvailable],
  )

  useMenuNavigation({ screen, mode, sel, setSel, nav, rows })

  // Диалог не отдаёт Tab фоновому меню; Esc и возврат фокуса работают во всех окнах.
  useDialogFocus({ screen, mode, setMode, dialog })

  useAmbientAudio({ screen })

  const back = () => setMode('menu')

  const selectionHint = rows[sel]?.context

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
    menu,
    back,
    selectionHint,
    dialogName,
  }
}
export type TitleViewState = ReturnType<typeof useTitleController>
