import type { AudioManager } from '../manager'
export function AudioManagerTitleAmbient(this: AudioManager, on: boolean): void {
  if (!this.ready) return
  const T = this.ctx.currentTime
  const set = (n: string, v: number, tc = 2) => this.g[n]?.gain.setTargetAtTime(v, T, tc)
  if (on) {
    this.vehicleEngine(null, true)
    this.stormRoar?.dispose()
    this.stormRoar = undefined
    set('wind', 0.1)
    set('hum', 0.02)
    set('drone', 0.05)
    set('pad', 0.03)
    set('arch', 0)
    set('sub', 0)
    set('voices', 0)
    set('metal', 0.008)
  } else {
    set('pad', 0)
    set('drone', 0.035)
    set('metal', 0)
  }
}
