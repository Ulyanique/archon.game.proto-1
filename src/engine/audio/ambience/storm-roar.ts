/** Где сейчас слышна буря: сторона, откуда она идёт, и её близость. */
export interface StormBearing {
  /** Единичный вектор от игрока к буре. */
  x: number
  z: number
  /** Метров до передней кромки; 0 — игрок внутри. */
  meters: number
  /** Сила фронта, 0–1. */
  strength: number
}

/** Дальше этого рёва не слышно. */
export const ROAR_RANGE = 1500
/** Источник стоит недалеко от слушателя: громкость считаем сами, панорама нужна только для направления. */
const DISTANCE = 12

/** Громкость и тембр рёва. Издалека слышен только низкий гул, вблизи добавляется шипение песка. */
export function roarLevel(bearing: StormBearing | null | undefined, indoor: boolean) {
  if (!bearing || bearing.strength <= 0 || bearing.meters >= ROAR_RANGE) return { gain: 0, cutoff: 90 }
  const near = 1 - bearing.meters / ROAR_RANGE, curve = near * near
  return { gain: bearing.strength * curve * (indoor ? 0.045 : 0.15), cutoff: (90 + curve * 520) * (indoor ? 0.45 : 1) }
}

/** Один постоянный голос на всю бурю: ни таймеров, ни узлов на кадр. */
export function stormRoar(c: AudioContext, bus: AudioNode, noise: AudioBuffer) {
  const source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain(), panner = c.createPanner()
  source.buffer = noise
  source.loop = true
  source.playbackRate.value = 0.55
  filter.type = 'lowpass'
  filter.frequency.value = 90
  filter.Q.value = 0.4
  gain.gain.value = 0
  panner.panningModel = 'HRTF'
  panner.distanceModel = 'inverse'
  panner.refDistance = DISTANCE
  panner.rolloffFactor = 0
  source.connect(filter)
  filter.connect(gain)
  gain.connect(panner)
  panner.connect(bus)
  source.start()
  let quietSince: number | null = null
  return {
    gain,
    panner,
    /** Возвращает false, когда голос давно молчит и его можно освободить. */
    update(level: { gain: number; cutoff: number }, bearing: StormBearing | null | undefined, ear: { x: number; y: number; z: number }) {
      const t = c.currentTime
      gain.gain.setTargetAtTime(level.gain, t, 0.9)
      filter.frequency.setTargetAtTime(level.cutoff, t, 1.2)
      if (bearing) {
        panner.positionX.setValueAtTime(ear.x + bearing.x * DISTANCE, t)
        panner.positionY.setValueAtTime(ear.y + 1.5, t)
        panner.positionZ.setValueAtTime(ear.z + bearing.z * DISTANCE, t)
      }
      if (level.gain > 0) quietSince = null
      else quietSince ??= t
      return quietSince === null || t - quietSince < 6
    },
    dispose() {
      source.stop()
      for (const node of [source, filter, gain, panner]) node.disconnect()
    },
  }
}
export type StormRoar = ReturnType<typeof stormRoar>
