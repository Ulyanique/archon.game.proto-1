import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { engine } from './engine/engine'
import { watchReducedMotion } from './engine/motion-prefs'
import { usePhoto } from './engine/photo/state'
import { useGame } from './game/store'
import { registerServiceWorker, type SwUpdateHandle } from './sw-client'
import { Hud } from './ui/Hud'
import { Menu } from './ui/Menu'
import { Title } from './ui/Title'
import { isLevelDocument } from './engine/level-editor/document'
import { readSave } from './engine/saves'
import { isGameRecoveryActive, setGameRecoveryActive } from './engine/saves/session-recovery'
import { clearSceneRecoveryActive, getSceneRecoveryActive, sceneRecoverySlotKey } from './engine/scene/save-state'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { PlayGate } from './ui/PlayGate'
import { LoadingOverlay } from './ui/LoadingOverlay'
import { connectStudioPlay, isStudioPlay } from './project/play-session'
import { DialogueUI, ShopUI, TerminalUI, PauseUI, DeathUI, JobsUI, HomeUI } from './ui/Overlays'
import { PhotoUI } from './ui/Overlays/photo'

let started = false
const studioPlay = isStudioPlay()
/** Студия показывает настоящее меню: кадр не открывает редактор внутри себя и не продолжает прошлую игру. */
const menuPreview = window.parent !== window && new URLSearchParams(window.location.search).has('menuPreview')
const EDITOR_OPEN_KEY = 'archon.editor.open.v1'

function readEditorOpenState(): boolean {
  if (studioPlay || menuPreview) return false
  try { return localStorage.getItem(EDITOR_OPEN_KEY) === 'true' } catch { return false }
}
function writeEditorOpenState(open: boolean) {
  try {
    if (open) localStorage.setItem(EDITOR_OPEN_KEY, 'true')
    else localStorage.removeItem(EDITOR_OPEN_KEY)
  } catch { /* keep the current session usable when browser storage is unavailable */ }
}

// Цветокоррекция кадра. Применяется к обёртке всего кадра (мир + интерфейс),
// поэтому информацию нельзя терять только из-за цвета. Это имитация, не замена
// полноценной палитры: по умолчанию выключена.
const COLORBLIND = {
  deuteranopia: '0.625 0.375 0 0 0 0.7 0.3 0 0 0 0 0.3 0.7 0 0 0 0 0 1 0',
  protanopia: '0.567 0.433 0 0 0 0.558 0.442 0 0 0 0 0.242 0.758 0 0 0 0 0 1 0',
  tritanopia: '0.95 0.05 0 0 0 0 0.433 0.567 0 0 0 0.475 0.525 0 0 0 0 0 1 0',
} as const

export default function App() {
  const ref = useRef<HTMLCanvasElement>(null)
  const editorPreviewStarted = useRef(false)
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState({ visible: true, leaving: false, progress: 0, label: 'Подготовка ARCHON' })
  const [editorOpen, setEditorOpen] = useState(readEditorOpenState)
  const loadingStartedAt = useRef(0)
  const [err, setErr] = useState<string | null>(null)
  const [swUpdate, setSwUpdate] = useState<SwUpdateHandle | null>(null)
  const reportLoading = (progress: number, label: string, complete = false) => {
    setLoading((previous) => ({ visible: true, leaving: false, progress: Math.max(previous.progress, progress), label }))
    if (window.parent !== window) window.parent.postMessage({ channel: 'archon-loading', progress, label, complete }, window.location.origin)
  }
  const finishLoading = () => {
    reportLoading(100, 'Готово', true)
    setLoading((previous) => ({ ...previous, progress: 100, label: 'Готово', leaving: true }))
    window.setTimeout(() => setLoading((previous) => ({ ...previous, visible: false })), 300)
  }
  const ensureLoadingMinimum = async (duration = 550) => {
    const remaining = duration - (performance.now() - loadingStartedAt.current)
    if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining))
  }
  // Только сессионные поля: иначе весь App перерендерился бы на каждый тик
  // HUD (pose/radar/threat 10–20 Гц). Остальное дерево подписано само.
  const { screen, menu, dialogue, shop, terminal, jobsOpen, homeUi, paused, gameOver } = useGame(
    useShallow((s) => ({
      screen: s.screen,
      menu: s.menu,
      dialogue: s.dialogue,
      shop: s.shop,
      terminal: s.terminal,
      jobsOpen: s.jobsOpen,
      homeUi: s.homeUi,
      paused: s.paused,
      gameOver: s.gameOver,
    })),
  )
  const { colorblind, uiScale } = useGame(
    useShallow((s) => ({ colorblind: s.settings.colorblind, uiScale: s.settings.uiScale })),
  )
  useEffect(() => {
    if (!ref.current || started) return
    started = true
    loadingStartedAt.current = performance.now()
    const onProgress = (progress: number, label: string) => reportLoading(progress, label)
    engine.onLoadingProgress = onProgress
    reportLoading(2, 'Подготовка графического контекста')
    void (async () => {
      try {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        engine.embedded = studioPlay
        await engine.init(ref.current!)
        const isEditorPreview = new URLSearchParams(window.location.search).has('levelPreview') || studioPlay
        const sceneMarker = !isEditorPreview && !menuPreview && !readEditorOpenState() ? getSceneRecoveryActive() : null
        if (sceneMarker) {
          try {
            reportLoading(94, 'Проверка checkpoint авторской сцены')
            const slot = sceneRecoverySlotKey(sceneMarker.sceneId)
            const checkpoint = await readSave(slot)
            if (!checkpoint) throw new Error('Целостный checkpoint сцены не найден')
            reportLoading(97, `Восстановление сцены «${sceneMarker.sceneName ?? sceneMarker.sceneId}»`)
            const { ensureSceneSessionFactory } = await import('./project/play-session')
            ensureSceneSessionFactory()
            if (!await engine.loadGame(slot, { keepRecoveryActive: true })) throw new Error('Не удалось применить checkpoint сцены')
          } catch (error) {
            clearSceneRecoveryActive()
            useGame.getState().note(`Сцену не удалось восстановить автоматически: ${error instanceof Error ? error.message : 'ошибка сохранения'}`, 'bad')
          }
        } else if (!isEditorPreview && !menuPreview && !readEditorOpenState() && isGameRecoveryActive()) {
          try {
            reportLoading(94, 'Проверка checkpoint игровой сессии')
            const checkpoint = await readSave('recovery')
            if (!checkpoint) throw new Error('Целостный checkpoint не найден')
            reportLoading(97, 'Восстановление мира, персонажа и транспорта')
            if (!await engine.loadGame('recovery', { keepRecoveryActive: true })) throw new Error('Не удалось применить checkpoint')
          } catch (error) {
            setGameRecoveryActive(false)
            useGame.getState().note(`Сессию не удалось восстановить автоматически: ${error instanceof Error ? error.message : 'ошибка сохранения'}`, 'bad')
          }
        }
        setReady(true)
        if (!isEditorPreview) { await ensureLoadingMinimum(); finishLoading() }
      } catch (e) {
        console.error(e); setErr(e instanceof Error ? e.message : String(e)); await ensureLoadingMinimum(350); finishLoading()
      }
    })()
    registerServiceWorker((handle) => {
      setSwUpdate(handle)
      useGame.getState().note('Доступна новая версия игры — обновите при удобном случае', 'warn')
    })
  }, [])
  useEffect(() => {
    if (!ready || editorPreviewStarted.current) return
    const levelName = new URLSearchParams(window.location.search).get('levelPreview')
    if (!levelName) return
    editorPreviewStarted.current = true
    void (async () => {
      try {
        reportLoading(94, 'Проверка документа уровня')
        const apiUrl = typeof window !== 'undefined' ? new URL('./__level-editor/api/level', window.location.href) : new URL('http://local/__level-editor/api/level')
        apiUrl.searchParams.set('name', levelName)
        const response = await fetch(apiUrl.href)
        const payload = await response.json() as { document?: unknown; error?: string }
        if (!response.ok || !isLevelDocument(payload.document)) throw new Error(payload.error ?? 'Некорректный файл уровня')
        reportLoading(97, 'Подготовка физики и геометрии уровня')
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
        engine.startEditorLevel(payload.document)
        reportLoading(99, 'Первый кадр готов')
        await ensureLoadingMinimum(650)
        finishLoading()
      } catch (error) {
        useGame.getState().note(`Не удалось открыть тест уровня: ${error instanceof Error ? error.message : 'ошибка загрузки'}`, 'bad')
        reportLoading(100, 'Не удалось загрузить уровень')
        await ensureLoadingMinimum(450)
        finishLoading()
      }
    })()
  }, [ready])
  useEffect(() => {
    if (!ready || !studioPlay) return
    finishLoading()
    return connectStudioPlay()
  }, [ready])
  useEffect(() => {
    const suspendGameAudio = (suspend: boolean) => {
      void import('./engine/audio').then(({ audio }) => audio.suspend(suspend))
    }
    const closeEditor = () => {
      writeEditorOpenState(false)
      setEditorOpen(false)
      suspendGameAudio(false)
      if (engine.ready) engine.quitToTitle()
      else {
        setGameRecoveryActive(false)
        useGame.setState({ screen: 'title', menu: null, paused: false, dialogue: null, terminal: null, shop: null })
      }
    }
    const openEditor = () => {
      writeEditorOpenState(true)
      setEditorOpen(true)
      suspendGameAudio(true)
    }
    const onMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.data?.channel === 'archon-editor-exit') closeEditor()
    }
    window.addEventListener('archon:open-editor', openEditor)
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('archon:open-editor', openEditor)
      window.removeEventListener('message', onMessage)
    }
  }, [])
  useEffect(() => {
    const onStart = (event: Event) => {
      const detail = (event as CustomEvent<{ label?: string }>).detail
      loadingStartedAt.current = performance.now()
      setLoading({ visible: true, leaving: false, progress: 82, label: detail?.label ?? 'Подготовка игрового мира' })
    }
    const onFinish = () => finishLoading()
    window.addEventListener('archon:loading-start', onStart)
    window.addEventListener('archon:loading-finish', onFinish)
    return () => {
      window.removeEventListener('archon:loading-start', onStart)
      window.removeEventListener('archon:loading-finish', onFinish)
    }
  }, [])
  useEffect(() => watchReducedMotion(), [])
  // Масштаб интерфейса: Tailwind задает размеры в rem, поэтому меняем базовый
  // размер шрифта документа — панели и кнопки растут вместе с ним.
  useEffect(() => {
    const html = document.documentElement
    const prev = html.style.fontSize
    html.style.fontSize = `${16 * uiScale}px`
    return () => {
      html.style.fontSize = prev
    }
  }, [uiScale])
  const game = screen === 'game'
  const shooting = usePhoto((state) => state.on)
  const filter = colorblind === 'none' ? undefined : `url(#cb-${colorblind})`
  return (
    <div className="fixed inset-0" style={filter ? { filter } : undefined}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
        <defs>
          <filter id="cb-deuteranopia" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={COLORBLIND.deuteranopia} />
          </filter>
          <filter id="cb-protanopia" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={COLORBLIND.protanopia} />
          </filter>
          <filter id="cb-tritanopia" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={COLORBLIND.tritanopia} />
          </filter>
        </defs>
      </svg>
      <canvas id="game" ref={ref} />
      <ErrorBoundary>
        {game && !shooting && <div className="vignette" />}
        {game && !shooting && <Hud />}
        {game && menu && <Menu />}
        {game && dialogue && <DialogueUI />}
        {game && shop && <ShopUI />}
        {game && terminal && <TerminalUI />}
        {game && jobsOpen && <JobsUI />}
        {game && homeUi && <HomeUI />}
        {game && paused && !menu && !dialogue && !terminal && !shop && !jobsOpen && !homeUi && !gameOver && (shooting ? <PhotoUI /> : <PauseUI />)}
        {game && gameOver && <DeathUI />}
        {game && <PlayGate />}
        {!studioPlay && <Title ready={ready} />}
        {swUpdate && (
          <div
            role="status"
            className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 panel px-3 py-2 flex items-center gap-3 text-xs pointer-events-auto"
          >
            <span className="text-amber-200">Доступна обновлённая сборка ARCHON</span>
            <button type="button" className="btn good px-2.5 py-1" onClick={() => swUpdate.applyUpdate()}>
              Обновить
            </button>
            <button
              type="button"
              className="btn px-2 py-1"
              aria-label="Скрыть уведомление об обновлении"
              onClick={() => setSwUpdate(null)}
            >
              Позже
            </button>
          </div>
        )}
        {err && <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center text-center p-8"><div><div className="text-red-500 text-xl mb-2">Не удалось запустить движок</div><div className="text-stone-400 text-sm">{err}</div><div className="text-stone-500 text-xs mt-3">Проверьте поддержку WebGL2 и WebAssembly в браузере.</div></div></div>}
      </ErrorBoundary>
      {editorOpen && (
        <section className="fixed inset-0 z-[90] bg-[#0d1116]" aria-label="Редактор ARCHON">
          <iframe
            title="Редактор ARCHON"
            src={typeof window !== 'undefined' ? new URL('./tools/studio.html', window.location.href).href : './tools/studio.html'}
            allow="fullscreen; gamepad"
            className="absolute inset-0 h-full w-full border-0 bg-[#0d1116]"
          />
        </section>
      )}
      {loading.visible && <LoadingOverlay progress={loading.progress} label={loading.label} leaving={loading.leaving} />}
    </div>
  )
}
