export type EngineProfile = 'buggy' | 'outboard'

export interface EngineSound {
  profile?: EngineProfile
  /** Authored firing-frequency/gain targets, not measured crankshaft telemetry. */
  frequency: number
  gain: number
  position: { x: number; y: number; z: number }
}

/** One bounded voice, reused while active. No buffers, timers or per-frame nodes. */
export function engineVoice(c: AudioContext, bus: AudioNode, profile: EngineProfile = 'buggy') {
  const outboard = profile === 'outboard'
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
  if (outboard) {
    // Authored pulsed exhaust spectrum, not a recording or measured motor RPM.
    const wave = c.createPeriodicWave(new Float32Array(6), new Float32Array([0, 0.7, 0.3, 0.15, 0.06, 0.03]))
    primary.setPeriodicWave(wave)
    harmonic.type = 'sine'
    primary.frequency.value = 30
    harmonic.frequency.value = 90
    filter.frequency.value = 470
  }
  harmonicGain.gain.value = outboard ? 0.12 : 0.25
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
    profile,
    gain,
    panner,
    primary,
    harmonic,
    update(s: EngineSound) {
      if (disposed) return
      released = null
      const t = c.currentTime
      primary.frequency.setTargetAtTime(s.frequency, t, 0.08)
      harmonic.frequency.setTargetAtTime(s.frequency * (outboard ? 3 : 2), t, 0.08)
      filter.frequency.setTargetAtTime((outboard ? 320 : 450) + s.frequency * (outboard ? 5 : 8), t, 0.08)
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
