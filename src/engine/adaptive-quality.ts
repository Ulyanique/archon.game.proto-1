const MIN_SCALE = 0.6
const MAX_SCALE = 1
const LOW_FPS = 28
const HIGH_FPS = 50
const LOW_WINDOWS_TO_STEP = 3
const HIGH_WINDOWS_TO_STEP = 8

type Decision = { scale?: number; reduceView?: boolean; restoreView?: boolean }

export function adaptivePixelRatio(devicePixelRatio: number, qualityCap: number, scale: number) {
  return Math.max(0.5, Math.min(devicePixelRatio, qualityCap) * scale)
}

/** Hysteretic resolution controller: reacts to sustained load, not one slow frame. */
export class AdaptiveQuality {
  scale = MAX_SCALE
  private lowWindows = 0
  private highWindows = 0

  observe(fps: number): Decision {
    if (!Number.isFinite(fps)) return {}
    if (fps < LOW_FPS) {
      this.highWindows = 0
      if (++this.lowWindows < LOW_WINDOWS_TO_STEP) return {}
      this.lowWindows = 0
      if (this.scale > MIN_SCALE) {
        this.scale = Math.max(MIN_SCALE, Math.round((this.scale - 0.1) * 100) / 100)
        return { scale: this.scale }
      }
      return { reduceView: true }
    }
    if (fps > HIGH_FPS) {
      this.lowWindows = 0
      if (++this.highWindows < HIGH_WINDOWS_TO_STEP) return {}
      this.highWindows = 0
      if (this.scale < MAX_SCALE) {
        this.scale = Math.min(MAX_SCALE, Math.round((this.scale + 0.05) * 100) / 100)
        return { scale: this.scale }
      }
      return { restoreView: true }
    }
    this.lowWindows = this.highWindows = 0
    return {}
  }
}
