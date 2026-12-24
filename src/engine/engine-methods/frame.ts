import { audio } from '../audio'
import { advanceTime } from '../../game/logic'
import { worldPaused } from '../../game/session'
import { G, useGame } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { DAY_SECONDS, QUALITY, STEP } from '../engine-config'
import { usePerf } from '../perf/store'
import { Input, lookUpdate, pollGamepad } from '../player'
export function EngineFrame(this: Engine, t: number): void {
  requestAnimationFrame(this.frame)
  if (!this.ready) return
  // Метка кадра бывает раньше performance.now(), которым сбрасывают часы после загрузки. Отрицательный шаг
  // превратил бы обратный отсчёт в прямой: очередь выстрела становилась положительной, и оружие стреляло само.
  const dt = Math.max(0, Math.min(0.1, (t - this.last) / 1000 || 0.016))
  this.last = t
  if (this.contextLost) {
    audio.vehicleEngine(null, true)
    return
  }
  const s = G()
  if (this.warming) return
  this.perf.frame(Math.max(0, t - this.lastFrame))
  this.lastFrame = t
  if (!this.running || s.screen !== 'game') {
    audio.vehicleEngine(null, true)
    if (this.embedded) return
    // Не рисуем невидимую WebGL-сцену под загруженной непрозрачной иллюстрацией.
    if (s.screen === 'title' && this.titleArtVisible) return
    if (s.screen === 'title' && this.titleBg) {
      this.titleBg.update(Math.min(0.05, dt))
      X.renderer.render(this.titleBg.scene, this.titleBg.cam)
    } else {
      X.renderer.render(X.scene, X.camera)
    }
    return
  }
  const uiPause = worldPaused(s)
  const target = s.tactical ? 0.1 : 1
  X.ts += (target - X.ts) * Math.min(1, dt * 7)
  pollGamepad()
  if (Input.pad.fire && !Input.mouse.has(0)) this.fireQueued = Math.max(this.fireQueued, 0.05)
  if (!uiPause) {
    if (s.intro) {
      this.introRemaining -= dt
      if (this.introRemaining <= 0) useGame.setState({ intro: false })
    }
    this.acc += dt * X.ts
    let steps = 0
    while (this.acc >= STEP && steps < 6) {
      this.fixedStep(STEP)
      this.acc -= STEP
      steps++
    }
    if (steps === 6) this.acc = 0
    this.rescue.track(dt)
    if (s.flags.editor_level_preview !== true) {
      this.survAcc += dt * X.ts
      this.timeAcc += dt
      if (this.survAcc >= 0.1) {
        this.survival(this.survAcc)
        this.survAcc = 0
      }
      if (this.timeAcc >= 0.25) {
        advanceTime(this.timeAcc / (DAY_SECONDS / 24))
        this.timeAcc = 0
      }
    }
  }
  const alpha = uiPause ? 1 : Math.min(1, this.acc / STEP) * (X.ts < 0.99 ? 1 : 1)
  if (!uiPause) lookUpdate(dt)
  this.weaponInput(dt, uiPause)
  this.perf.begin()
  this.render(dt, alpha, uiPause)
  this.perf.end()
  // fps и адаптивное качество
  this.fpsAcc += dt
  this.fpsN++
  if (this.fpsAcc > 1) {
    const fps = Math.round(this.fpsN / this.fpsAcc)
    this.fpsAcc = 0
    this.fpsN = 0
    if (s.settings.showFps || usePerf.getState().progress !== null) useGame.setState({ fps })
    const adaptive = this.adaptiveQuality.observe(fps)
    if (adaptive.scale !== undefined) this.applyAdaptiveResolution()
    // В авторской сцене нет подгрузки мира: там помогает только разрешение.
    const open = !this.sceneRuntime
    if (open && adaptive.reduceView && X.world.viewR > 3) {
      X.world.viewR--
      s.note('Адаптивная графика: дальность прорисовки снижена', 'warn')
    }
    if (open && adaptive.restoreView) X.world.viewR = Math.min(QUALITY[s.settings.quality].view, X.world.viewR + 1)
  }
}
