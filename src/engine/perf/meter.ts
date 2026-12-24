/** Кадры последних секунд. Среднее скрывает рывки, поэтому главное здесь — худший кадр и 1 % самых медленных. */
export interface FrameStats { fps: number; average: number; worst: number; low: number }

export class FrameMeter {
  private readonly samples: Float32Array
  private next = 0
  private count = 0
  constructor(size = 240) { this.samples = new Float32Array(size) }
  add(ms: number) {
    if (!(ms > 0) || ms > 5000) return
    this.samples[this.next] = ms
    this.next = (this.next + 1) % this.samples.length
    this.count = Math.min(this.count + 1, this.samples.length)
  }
  reset() { this.next = this.count = 0 }
  get size() { return this.count }
  stats(): FrameStats {
    if (!this.count) return { fps: 0, average: 0, worst: 0, low: 0 }
    const sorted = [...this.samples.subarray(0, this.count)].sort((a, b) => b - a)
    const average = sorted.reduce((sum, value) => sum + value, 0) / sorted.length
    const slow = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 100)))
    return { fps: 1000 / average, average, worst: sorted[0], low: 1000 / (slow.reduce((sum, value) => sum + value, 0) / slow.length) }
  }
}
