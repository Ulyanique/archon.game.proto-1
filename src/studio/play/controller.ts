import { PLAY_CHANNEL, type PlayMessage, type PlayReport } from '../../project/play-protocol'
import { sceneProblem } from '../../engine/scene/validate'
import { applyTrace, clearTrace } from './trace'
import { setStudio, studio, toast, useStudio } from '../state/store'

/** Игра живёт в отдельном кадре и остаётся загруженной: второй запуск почти мгновенный. */
let frame: HTMLIFrameElement | null = null
let ready = false
let pending = false
const send = (message: PlayMessage) => frame?.contentWindow?.postMessage({ channel: PLAY_CHANNEL, ...message }, window.location.origin)

export function attachFrame(element: HTMLIFrameElement | null) { frame = element; if (!element) { ready = false; pending = false } }
export const gameUrl = () => new URL('../?studioPlay', window.location.href).href

/** Заранее загружает игру — вызывается при наведении на кнопку запуска. */
export const warmGame = () => { if (!studio().gameFrame) setStudio({ gameFrame: true }) }
export async function play() {
  const { document, play: state } = studio()
  if (!document || state !== 'idle') return
  const problem = sceneProblem(document)
  if (problem) return toast(`Сцену нельзя запустить: ${problem}`, 'error')
  warmGame()
  clearTrace()
  setStudio({ play: 'loading' })
  if (ready) send({ type: 'play', document })
  else pending = true
}
export function stop() { pending = false; send({ type: 'stop' }); setStudio({ play: 'idle' }); window.focus() }

export function connectGame(): () => void {
  const listen = (event: MessageEvent) => {
    if (event.origin !== window.location.origin || !frame || event.source !== frame.contentWindow || event.data?.channel !== PLAY_CHANNEL) return
    const report = event.data as PlayReport
    if (report.type === 'ready') { ready = true; const { document } = useStudio.getState(); if (pending && document) { pending = false; send({ type: 'play', document }) } } else if (report.type === 'started') {
      if (studio().play === 'idle') return send({ type: 'stop' })
      setStudio({ play: 'playing' })
      frame.focus()
      for (const [, error] of report.stats.errors) toast(error, 'error')
    } else if (report.type === 'trace') applyTrace(report)
    else if (report.type === 'stopped') { setStudio({ play: 'idle' }); window.focus() } else { setStudio({ play: 'idle' }); toast(`Игра не запустилась: ${report.error}`, 'error') }
  }
  window.addEventListener('message', listen)
  return () => window.removeEventListener('message', listen)
}
