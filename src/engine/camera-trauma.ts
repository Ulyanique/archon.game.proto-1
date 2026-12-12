/**
 * Small first-person screen shake for accepted damage events. Noise is seeded and
 * smooth (rather than Math.random jitter), so it is replayable and does not
 * perturb gameplay randomness. Keep offsets small; reduced-motion settings can
 * disable the output without affecting the decay state.
 */
export class CameraTrauma {
  value = 0
  x = 0
  y = 0
  roll = 0
  private time = 0
  private readonly decay: number
  private readonly frequency: number
  private readonly maxOffset: number
  private readonly maxRoll: number

  constructor(options: { decay?: number; frequency?: number; maxOffset?: number; maxRoll?: number } = {}) {
    this.decay = options.decay ?? 1.4
    this.frequency = options.frequency ?? 14
    this.maxOffset = options.maxOffset ?? 0.12
    this.maxRoll = options.maxRoll ?? 0.018
  }

  add(amount: number) {
    if (Number.isFinite(amount) && amount > 0) this.value = Math.min(1, this.value + amount)
  }

  update(dt: number, enabled = true) {
    if (dt > 0 && Number.isFinite(dt)) {
      this.time += dt
      this.value = Math.max(0, this.value - this.decay * dt)
    }
    const shake = this.value * this.value
    if (!enabled || shake === 0) {
      this.x = this.y = this.roll = 0
      return this
    }
    const t = this.time * this.frequency
    this.x = this.maxOffset * shake * valueNoise(t, 17)
    this.y = this.maxOffset * shake * valueNoise(t, 131)
    this.roll = this.maxRoll * shake * valueNoise(t, 271)
    return this
  }

  reset() {
    this.value = this.x = this.y = this.roll = this.time = 0
  }
}

function valueNoise(t: number, seed: number) {
  const cell = Math.floor(t)
  const f = t - cell
  const u = f * f * (3 - 2 * f)
  return hash(cell, seed) * (1 - u) + hash(cell + 1, seed) * u
}

function hash(cell: number, seed: number) {
  let n = Math.imul(cell | 0, 0x45d9f3b) ^ Math.imul(seed, 0x27d4eb2d)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  n ^= n >>> 16
  return ((n >>> 0) / 0x7fffffff) - 1
}

export const cameraTrauma = new CameraTrauma()
