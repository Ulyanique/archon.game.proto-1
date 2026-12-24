import { engine } from '../engine/engine'
import { SceneRuntime } from '../engine/scene/runtime'
import { sceneProblem } from '../engine/scene/validate'
import type { SceneDocument } from '../engine/scene/types'
import { LogicTrace } from '../engine/logic/trace'
import { useGame } from '../game/store'
import { loadModelAsset } from './models'
import { PLAY_CHANNEL, type PlayMessage, type PlayReport } from './play-protocol'
import { projectStorage } from './storage'

/** Студия держит игру загруженной в соседнем кадре: повторный запуск сцены не перезагружает движок. */
export const isStudioPlay = () => window.parent !== window && new URLSearchParams(window.location.search).has('studioPlay')
const report = (message: PlayReport) => window.parent.postMessage({ channel: PLAY_CHANNEL, ...message }, window.location.origin)

/** Регистрирует ленивую фабрику сцен на движке — загрузка сохранений сцен не утяжеляет стартовый бандл. */
export function ensureSceneSessionFactory() {
  if (!engine.sceneSessionFactory) {
    engine.sceneSessionFactory = {
      loadDocument: (id) => projectStorage.scene(id),
      loadModel: loadModelAsset,
      createRuntime: (doc) => new SceneRuntime(doc, loadModelAsset),
    }
  }
}

export async function startScene(document: SceneDocument) {
  const problem = sceneProblem(document)
  if (problem) throw new Error(problem)
  ensureSceneSessionFactory()
  await engine.startScene(document, loadModelAsset)
}

export function connectStudioPlay(): () => void {
  let playing = false
  let queue: Promise<void> = Promise.resolve()
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.channel !== PLAY_CHANNEL) return
    const message = event.data as PlayMessage
    // Команды идут строго по очереди: быстрые нажатия «Играть/Стоп» не смешивают две сцены.
    queue = queue.then(async () => {
      if (message.type === 'stop') { playing = false; if (engine.sceneRuntime) engine.quitToTitle(); return }
      try {
        playing = false
        const started = performance.now()
        await startScene(message.document)
        playing = true
        follow()
        report({ type: 'started', ms: Math.round(performance.now() - started), stats: engine.sceneRuntime!.stats() })
        engine.lock()
      } catch (error) { report({ type: 'failed', error: error instanceof Error ? error.message : String(error) }) }
    })
  }
  /** Восемь посылок в секунду: глазу хватает, игре не мешает. */
  const follow = () => {
    const { sceneRuntime } = engine
    if (!sceneRuntime) return
    const { logic } = sceneRuntime
    logic.trace = new LogicTrace()
    let sent = 0
    const timer = setInterval(() => {
      if (engine.sceneRuntime !== sceneRuntime) return clearInterval(timer)
      const graphs = logic.trace!.take(), errors = logic.errors.slice(sent)
      sent = logic.errors.length
      if (graphs.length || errors.length) report({ type: 'trace', graphs, errors })
    }, 125)
  }
  const stop = () => { if (!playing) return; playing = false; report({ type: 'stopped' }) }
  const onKey = (event: KeyboardEvent) => { if (event.code === 'F8') { event.preventDefault(); if (engine.sceneRuntime) engine.quitToTitle() } }
  const unsubscribe = useGame.subscribe((state) => { if (state.screen === 'title') stop() })
  window.addEventListener('message', onMessage)
  window.addEventListener('keydown', onKey)
  report({ type: 'ready' })
  return () => { unsubscribe(); window.removeEventListener('message', onMessage); window.removeEventListener('keydown', onKey) }
}
