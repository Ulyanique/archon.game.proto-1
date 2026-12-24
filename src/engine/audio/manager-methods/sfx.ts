import type { AudioManager } from '../manager'
import { sfxRecipes } from '../recipes/registry'
import { discardAudioRandomness } from '../voice-gate'
const duration: Record<string, number> = {
  alarm: 1.05,
  bad: 0.35,
  click: 0.09,
  coin: 0.27,
  craft: 0.25,
  door: 0.95,
  dry: 0.1,
  hit: 0.1,
  hurt: 0.3,
  level: 0.7,
  murmur: 1.4,
  ok: 0.3,
  pickup: 0.13,
  reload: 0.8,
  splice: 0.5,
  term: 0.1,
  use: 0.17,
}

/** Звуки, у которых есть просчитанная замена. */
const RENDERED: Record<string, { key: string; gain: number }> = { reload: { key: 'gun:reload', gain: 0.55 }, dry: { key: 'gun:dry', gain: 0.5 } }

export function AudioManagerSfx(this: AudioManager, name: string): void {
  if (!this.ready) return
  const recipe = sfxRecipes.get(name)
  if (!recipe) return
  const important = name === 'hurt' || name === 'alarm' || name === 'door'
  if (
    name !== 'step' &&
    !this.cueGate.allow(`sfx:${name}`, (this.ctx?.currentTime ?? 0) * 1000, (duration[name] ?? 0.3) * 1000, 20, name === 'hit' ? 3 : 5, important)
  ) {
    const noiseSources: Record<string, number> = { craft: 1, door: 1, hurt: 1, reload: 2 }
    discardAudioRandomness((noiseSources[name] ?? 0) * 2)
    return
  }
  const ready = RENDERED[name]
  if (ready && this.play(ready.key, { gain: ready.gain, wet: 0.35 })) return
  recipe.call(this, this.sfxBus)
}
