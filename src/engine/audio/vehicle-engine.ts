export interface EngineSound {
  /** Authored firing-frequency/gain targets, not measured crankshaft telemetry. */
  frequency: number
  gain: number
  position: { x: number; y: number; z: number }
}

/** One bounded voice, reused while active. No buffers, timers or per-frame nodes. */
export function engineVoice(c: AudioContext, bus: AudioNode) {
  const primary = c.createOscillator(),
    harmonic = c.createOscillator(),
    harmonicGain = c.createGain(),
    filter = c.createBiquadFilter(),
    gain = c.createGain(),
    panner = c.createPanner()
  primary.frequency.value = 28
  harmonic.frequency.value = 56
  filter.frequency.value = 674
  primary.type = 'sawtooth'
  harmonic.type = 'triangle'
  harmonicGain.gain.value = 0.25
  filter.type = 'lowpass'
  filter.Q.value = 0.5
  gain.gain.value = 0
  panner.panningModel = 'HRTF'
  panner.distanceModel = 'inverse'
  panner.refDistance = 2
  panner.rolloffFactor = 1.2
  panner.maxDistance = 45
  primary.connect(filter)
  harmonic.connect(harmonicGain)
  harmonicGain.connect(filter)
  filter.connect(gain)
  gain.connect(panner)
  panner.connect(bus)
  primary.start()
  harmonic.start()
  let released: number | null = null,
    disposed = false
  return {
    gain,
    panner,
    primary,
    harmonic,
    update(s: EngineSound) {
      if (disposed) return
      released = null
      const t = c.currentTime
      primary.frequency.setTargetAtTime(s.frequency, t, 0.08)
      harmonic.frequency.setTargetAtTime(s.frequency * 2, t, 0.08)
      filter.frequency.setTargetAtTime(450 + s.frequency * 8, t, 0.08)
      gain.gain.setTargetAtTime(s.gain, t, 0.04)
      panner.positionX.setValueAtTime(s.position.x, t)
      panner.positionY.setValueAtTime(s.position.y, t)
      panner.positionZ.setValueAtTime(s.position.z, t)
    },
    release() {
      if (released === null) {
        released = c.currentTime
        gain.gain.setTargetAtTime(0, released, 0.025)
      }
      return c.currentTime - released >= 0.2
    },
    dispose() {
      if (disposed) return
      disposed = true
      primary.stop()
      harmonic.stop()
      for (const node of [primary, harmonic, harmonicGain, filter, gain, panner]) node.disconnect()
    },
  }
}
export type EngineVoice = ReturnType<typeof engineVoice>
