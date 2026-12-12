interface ActiveCue {
  key: string
  until: number
}

/** Bounds concurrent one-shot cue families before they allocate Web Audio nodes. */
/** Keep audio throttling from shifting the shared procedural/gameplay random stream. */
export function discardAudioRandomness(draws: number) {
  for (let i = 0; i < draws; i++) Math.random()
}

export class AudioCueGate {
  private readonly last = new Map<string, number>()
  private readonly active: ActiveCue[] = []

  constructor(readonly maxActive = 48) {}

  allow(key: string, nowMs: number, durationMs: number, minGapMs = 0, perCueLimit = 4, priority = false) {
    if (!Number.isFinite(nowMs) || !Number.isFinite(durationMs) || durationMs < 0) return false
    for (let i = this.active.length - 1; i >= 0; i--) {
      if ((this.active[i]?.until ?? 0) <= nowMs) this.active.splice(i, 1)
    }
    const last = this.last.get(key)
    if (last !== undefined && nowMs - last < minGapMs) return false
    if (!priority && this.active.length >= this.maxActive) return false
    let count = 0
    for (const cue of this.active) if (cue.key === key) count++
    if (count >= perCueLimit) return false
    this.last.set(key, nowMs)
    this.active.push({ key, until: nowMs + durationMs })
    return true
  }

  get activeCount() {
    return this.active.length
  }
}
