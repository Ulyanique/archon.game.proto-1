import { type FootstepGait, type FootstepLayer, type FootstepSurface } from './types'

export const profiles: Record<FootstepSurface, readonly FootstepLayer[]> = {
  dust: [
    { kind: 'noise', duration: 0.14, frequency: 950, q: 0.65, gain: 0.13 },
    { kind: 'tone', duration: 0.07, frequency: 85, end: 42, gain: 0.045 },
  ],
  concrete: [
    { kind: 'noise', duration: 0.055, frequency: 1600, q: 0.9, gain: 0.12 },
    { kind: 'tone', duration: 0.09, frequency: 155, end: 55, gain: 0.09 },
  ],
  metal: [
    { kind: 'noise', duration: 0.045, frequency: 2800, q: 1.8, gain: 0.1 },
    { kind: 'tone', duration: 0.2, frequency: 720, end: 470, gain: 0.055 },
    { kind: 'tone', duration: 0.12, frequency: 1190, end: 850, gain: 0.025, delay: 0.012 },
  ],
  wood: [
    { kind: 'noise', duration: 0.065, frequency: 650, q: 1.4, gain: 0.1 },
    { kind: 'tone', duration: 0.14, frequency: 230, end: 105, gain: 0.085 },
  ],
}

/** Небольшая вариативность без смены характера покрытия; чистая функция для тестов. */
export function footstepLayers(surface: FootstepSurface, gait: FootstepGait = 'walk', variation = Math.random()): FootstepLayer[] {
  const v = Number.isFinite(variation) ? Math.max(0, Math.min(1, variation)) : 0.5
  const pitch = 0.94 + v * 0.12
  const volume = (gait === 'crouch' ? 0.38 : gait === 'sprint' ? 1.35 : 1) * (0.94 + v * 0.12)
  return profiles[surface].map((p) => ({
    ...p,
    frequency: p.frequency * pitch,
    end: p.end ? p.end * pitch : undefined,
    gain: p.gain * volume,
  }))
}
