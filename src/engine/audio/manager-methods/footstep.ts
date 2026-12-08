import { footstepLayers, type FootstepGait, type FootstepSurface } from '../../surfaces'
import type { AudioManager } from '../manager'
export function AudioManagerFootstep(this: AudioManager, surface: FootstepSurface, gait: FootstepGait = 'walk'): void {
  if (!this.ready) return
  for (const p of footstepLayers(surface, gait)) {
    if (p.kind === 'noise') this.synthesis.noise(this.sfxBus, p.duration, p.frequency, p.q ?? 1, p.gain, 'bandpass', p.delay ?? 0)
    else this.synthesis.tone(this.sfxBus, p.frequency, p.end ?? p.frequency, p.duration, p.gain, 'sine', p.delay ?? 0)
  }
}
