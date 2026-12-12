export interface HapticActuator {
  playEffect?: (
    type: string,
    params: { duration: number; strongMagnitude: number; weakMagnitude: number; startDelay?: number },
  ) => Promise<unknown> | unknown
}

export interface HapticPad {
  readonly connected?: boolean
  readonly vibrationActuator?: HapticActuator | null
}

export interface HapticsOptions {
  readonly getPads?: () => readonly (HapticPad | null)[]
  readonly now?: () => number
  readonly minGapMs?: number
}

/** Gamepad-only hit rumble: unsupported hardware and permission failures are harmless. */
export class GamepadHaptics {
  enabled = true
  pulses = 0
  private lastAt = -Infinity
  private lastStrength = 0
  private lastUntil = 0
  private readonly getPads: () => readonly (HapticPad | null)[]
  private readonly now: () => number
  private readonly minGapMs: number

  constructor(options: HapticsOptions = {}) {
    this.getPads =
      options.getPads ??
      (() =>
        typeof navigator === 'undefined'
          ? []
          : Array.from((navigator.getGamepads?.() ?? []) as ArrayLike<HapticPad | null>))
    this.now = options.now ?? (() => (typeof performance === 'undefined' ? Date.now() : performance.now()))
    this.minGapMs = options.minGapMs ?? 75
  }

  /** Light hits are subtle; larger damage may interrupt a weaker pulse already playing. */
  hit(damage: number) {
    if (!this.enabled || !(damage > 0) || !Number.isFinite(damage)) return false
    const strong = Math.min(0.65, 0.15 + damage / 100)
    const weak = strong * 0.55
    const now = this.now()
    const busy = now < this.lastUntil
    if (now - this.lastAt < this.minGapMs && !(busy && strong > this.lastStrength * 1.5)) return false

    let sent = false
    try {
      for (const pad of this.getPads()) {
        const actuator = pad?.connected === false ? null : pad?.vibrationActuator
        if (!actuator?.playEffect) continue
        const result = actuator.playEffect('dual-rumble', {
          duration: 90,
          strongMagnitude: strong,
          weakMagnitude: weak,
          startDelay: 0,
        })
        if (result && typeof (result as Promise<unknown>).catch === 'function') {
          void (result as Promise<unknown>).catch(() => undefined)
        }
        sent = true
      }
    } catch {
      return false
    }

    if (sent) {
      this.pulses++
      this.lastAt = now
      this.lastStrength = strong
      this.lastUntil = now + 90
    }
    return sent
  }

  reset() {
    this.lastAt = -Infinity
    this.lastStrength = 0
    this.lastUntil = 0
    this.pulses = 0
  }
}

export const gamepadHaptics = new GamepadHaptics()
