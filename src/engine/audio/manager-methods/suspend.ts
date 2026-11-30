import type { AudioManager } from '../manager'
export function AudioManagerSuspend(this: AudioManager, v: boolean): void {
  if (!this.ready) return
  if (v) {
    this.vehicleEngine(null, true)
    this.ctx.suspend()
  } else this.ctx.resume()
}
