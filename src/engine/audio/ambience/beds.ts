import type { Land } from '../../lands'
import type { AudioState } from '../levels'
import type { AudioManager } from '../manager'
import { BEDS, type BedKind } from '../synth/nature'

const LIVING: Record<Land, number> = { steppe: 1, mesa: 0.55, dunes: 0.25, craters: 0, salt: 0.05, deadwood: 0.6 }
const WHISTLE: Record<Land, number> = { steppe: 0.25, mesa: 1, dunes: 0.35, craters: 0.5, salt: 0.55, deadwood: 1 }
const HISS: Record<Land, number> = { steppe: 0.3, mesa: 0.35, dunes: 1, craters: 0.35, salt: 0.6, deadwood: 0.2 }

/** Громкости петель места: чистая функция, поэтому карта звука проверяется без звуковой карты. */
export function bedLevels(st: AudioState): Record<BedKind, number> {
  const off = { crickets: 0, heat: 0, whistle: 0, hiss: 0, rumble: 0 }
  if (!st.land) return off
  if (st.space === 'tunnel') return { ...off, rumble: 0.1 }
  if (st.indoor) return { ...off, whistle: 0.006 * WHISTLE[st.land] }
  const storm = st.storm ?? 0, calm = Math.max(0, 1 - storm * 1.6) * (st.combat ? 0.35 : 1), town = st.zone === 'settlement' ? 0.5 : 1, day = 1 - st.night
  // Живое замолкает там, где земля фонит.
  const alive = LIVING[st.land] * calm * town * Math.max(0, 1 - st.rad * 2.5)
  return {
    crickets: 0.05 * alive * Math.max(0, st.night * 1.3 - 0.3),
    heat: 0.022 * alive * Math.max(0, day * 1.4 - 0.4),
    whistle: 0.03 * WHISTLE[st.land] * town * (0.4 + storm * 1.6 + st.night * 0.3),
    hiss: 0.026 * HISS[st.land] * town * (0.35 + storm * 2.6),
    rumble: (st.land === 'craters' ? 0.085 : 0) + storm * 0.06,
  }
}

interface Bed { source: AudioBufferSourceNode; gain: GainNode; quietSince: number | null }
export type Beds = Partial<Record<BedKind, Bed>>
/** Петля появляется, когда её становится слышно, и освобождается после долгой тишины. */
export function updateBeds(this: AudioManager, st: AudioState) {
  if (!this.bank) return
  const levels = bedLevels(st), c = this.ctx, now = c.currentTime
  for (const kind of BEDS) {
    const level = levels[kind]
    let bed = this.beds[kind]
    if (!bed) {
      if (level <= 0) continue
      const buffer = this.bank.pick(`bed:${kind}`)
      if (!buffer) continue
      const source = c.createBufferSource(), gain = c.createGain()
      source.buffer = buffer
      source.loop = true
      gain.gain.value = 0
      source.connect(gain)
      gain.connect(this.amb)
      source.start(now, this.bank.chance() * buffer.duration)
      bed = this.beds[kind] = { source, gain, quietSince: null }
    }
    bed.gain.gain.setTargetAtTime(level, now, st.indoor ? 0.4 : 2.2)
    if (level > 0) bed.quietSince = null
    else if ((bed.quietSince ??= now) < now - 16) {
      bed.source.stop()
      bed.source.disconnect(); bed.gain.disconnect()
      delete this.beds[kind]
    }
  }
}
