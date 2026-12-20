import { createHash } from 'node:crypto'

/** Записывает команды реального менеджера; не пытается эмулировать слышимое WebAudio. */
export function recordingContext() {
  const calls: unknown[] = []
  const buffers: { channels: Float32Array[] }[] = []
  let serial = 0
  const encode = (v: unknown): unknown => (v && typeof v === 'object' && 'traceId' in v ? (v as { traceId: string }).traceId : v)
  const node = (kind: string) => {
    const id = kind + ':' + serial++
    calls.push(['create', id])
    const cache = new Map<PropertyKey, unknown>()
    return new Proxy({ traceId: id } as Record<PropertyKey, any>, {
      get(target, key) {
        if (key in target) return target[key]
        if (cache.has(key)) return cache.get(key)
        const value = [
          'connect',
          'disconnect',
          'start',
          'stop',
          'setPeriodicWave',
          'setValueAtTime',
          'exponentialRampToValueAtTime',
          'setTargetAtTime',
        ].includes(String(key))
          ? (...args: unknown[]) => {
              calls.push([id, key, ...args.map(encode)])
            }
          : node(id + '.' + String(key))
        cache.set(key, value)
        return value
      },
      set(target, key, value) {
        calls.push([id, key, encode(value)])
        target[key] = value
        return true
      },
    })
  }
  const context = {
    sampleRate: 800,
    currentTime: 12.5,
    state: 'running',
    destination: node('destination'),
    listener: node('listener'),
    createGain: () => node('gain'),
    // Раздельная метка не добавляет служебную CSS-утилиту через Tailwind auto-scan.
    createBiquadFilter: () => node(['fil', 'ter'].join('')),
    createOscillator: () => node('oscillator'),
    createPeriodicWave: (real: Float32Array, imag: Float32Array) => {
      calls.push(['periodic-wave', [...real], [...imag]])
      return { traceId: 'engine-wave' }
    },
    createBufferSource: () => node('source'),
    createDynamicsCompressor: () => node('compressor'),
    createConvolver: () => node('convolver'),
    createPanner: () => node('panner'),
    createBuffer(n: number, length: number, rate: number) {
      const channels = Array.from({ length: n }, () => new Float32Array(length))
      const id = 'buffer:' + buffers.length
      calls.push(['buffer', id, n, length, rate])
      buffers.push({ channels })
      return { traceId: id, getChannelData: (i: number) => channels[i] }
    },
    suspend() {
      calls.push(['suspend'])
      context.state = 'suspended'
    },
    resume() {
      calls.push(['resume'])
      context.state = 'running'
    },
  }
  return {
    context: context as unknown as AudioContext,
    calls,
    snapshot: () => ({
      calls,
      buffers: buffers.map((b) => b.channels.map((c) => createHash('sha256').update(Buffer.from(c.buffer)).digest('hex'))),
    }),
  }
}
