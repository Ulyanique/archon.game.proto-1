import { footstepLayers, type FootstepGait, type FootstepSurface } from '../../surfaces'
import type { AudioManager } from '../manager'
import { discardAudioRandomness } from '../voice-gate'
export function AudioManagerFootstep(this: AudioManager, surface: FootstepSurface, gait: FootstepGait = 'walk'): void {
  if (!this.ready) return
  const layers = footstepLayers(surface, gait)
  const duration = Math.max(...layers.map((p) => p.duration + (p.delay ?? 0)))
  if (!this.cueGate.allow(`footstep:${surface}`, (this.ctx?.currentTime ?? 0) * 1000, (duration + 0.05) * 1000, 0, 3)) {
    discardAudioRandomness(layers.filter((p) => p.kind === 'noise').length * 2)
    return
  }
  for (const p of layers) {
    if (p.kind === 'noise') this.synthesis.noise(this.sfxBus, p.duration, p.frequency, p.q ?? 1, p.gain, 'bandpass', p.delay ?? 0)
    else this.synthesis.tone(this.sfxBus, p.frequency, p.end ?? p.frequency, p.duration, p.gain, 'sine', p.delay ?? 0)
  }
}
