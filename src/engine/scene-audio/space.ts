/** Импульс помещения: ранние отражения и хвост, у которого верх гаснет быстрее низа, как в реальной комнате. */
export function roomImpulse(context: BaseAudioContext, seconds: number, brightness: number, seed = 1): AudioBuffer {
  const length = Math.max(1, Math.floor(context.sampleRate * seconds))
  const buffer = context.createBuffer(2, length, context.sampleRate)
  let state = seed * 7919
  const random = () => { state = (state * 16807) % 2147483647; return state / 1073741823.5 - 1 }
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let low = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      const cutoff = Math.max(0.015, brightness * (1 - t) ** 2)
      low += (random() - low) * cutoff
      data[i] = low * Math.exp(-6.2 * t) * Math.min(1, i / (context.sampleRate * 0.004))
    }
    for (let tap = 0; tap < 7; tap++) data[Math.min(length - 1, Math.floor(context.sampleRate * (0.007 + tap * 0.0083 + channel * 0.0021)))] += 0.32 / (tap + 1)
  }
  return buffer
}

/** Розовый шум: равная энергия на октаву — основа ветра, воды и огня без «шипения». */
export function pinkNoise(context: BaseAudioContext, seconds = 6): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds), fade = Math.floor(context.sampleRate * 0.25)
  const buffer = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const raw = new Float32Array(length + fade)
    let a = 0, b = 0, c = 0
    for (let i = 0; i < raw.length; i++) {
      const white = Math.random() * 2 - 1
      a = 0.99765 * a + white * 0.099046; b = 0.963 * b + white * 0.2965164; c = 0.57 * c + white * 1.0526913
      raw[i] = (a + b + c + white * 0.1848) * 0.16
    }
    const data = buffer.getChannelData(channel)
    // Конец плавно переходит в начало: в петле нет щелчка.
    for (let i = 0; i < length; i++) data[i] = i < fade ? raw[i] * Math.sqrt(i / fade) + raw[length + i] * Math.sqrt(1 - i / fade) : raw[i]
  }
  return buffer
}
