import { footstepLayers, type FootstepGait, type FootstepSurface } from '../../surfaces'
import type { AudioManager } from '../manager'
import type { StepGround } from '../synth/contact'
import { discardAudioRandomness } from '../voice-gate'

const GAIT: Record<FootstepGait, { gain: number; rate: number }> = { crouch: { gain: 0.12, rate: 0.92 }, walk: { gain: 0.3, rate: 1 }, sprint: { gain: 0.46, rate: 1.07 } }
/** Пока звук породы не просчитан, грунт любого вида звучит пылью. */
const plain = (ground: StepGround): FootstepSurface => (ground === 'concrete' || ground === 'metal' || ground === 'wood' ? ground : 'dust')

export function AudioManagerFootstep(this: AudioManager, surface: StepGround, gait: FootstepGait = 'walk'): void {
  if (!this.ready) return
  const layers = footstepLayers(plain(surface), gait)
  const duration = Math.max(...layers.map((p) => p.duration + (p.delay ?? 0)))
  if (!this.cueGate.allow(`footstep:${surface}`, (this.ctx?.currentTime ?? 0) * 1000, (duration + 0.05) * 1000, 0, 3)) {
    discardAudioRandomness(layers.filter((p) => p.kind === 'noise').length * 2)
    return
  }
  const { gain, rate } = GAIT[gait]
  if (this.play(`step:${surface}`, { gain, rate, spread: 0.08, wet: 0.7 })) return
  for (const p of layers) {
    if (p.kind === 'noise') this.synthesis.noise(this.sfxBus, p.duration, p.frequency, p.q ?? 1, p.gain, 'bandpass', p.delay ?? 0)
    else this.synthesis.tone(this.sfxBus, p.frequency, p.end ?? p.frequency, p.duration, p.gain, 'sine', p.delay ?? 0)
  }
}
