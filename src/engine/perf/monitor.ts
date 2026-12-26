import type * as THREE from 'three'
import { G } from '../../game/store'
import { X } from '../ctx'
import { gpuName, GpuTimer } from './gpu-timer'
import { FrameMeter } from './meter'
import { usePerf } from './store'

const SECONDS = 12
const QUALITY_NAME = { low: 'низкое', medium: 'среднее', high: 'высокое', ultra: 'ультра' }

/** Счётчики одного кадра и замер по команде. Когда ничего не показано, не стоит почти ничего. */
export class PerfMonitor {
  private readonly live = new FrameMeter(180)
  private bench: { meter: FrameMeter; time: number; yaw: number; shaders: number; calls: number; triangles: number } | null = null
  private timer: GpuTimer | null = null
  private publishIn = 0
  /** Кадр состоит из нескольких проходов, поэтому счётчик сбрасываем сами. */
  attach(renderer: THREE.WebGLRenderer) {
    if (!renderer.info) return
    renderer.info.autoReset = false
    this.timer = new GpuTimer(renderer.getContext?.())
  }
  private get watching() { return !!this.bench || G().settings.showFps }
  begin() { X.renderer.info?.reset?.(); if (this.watching) this.timer?.begin() }
  end() { if (this.watching) this.timer?.end() }

  start() {
    this.bench = { meter: new FrameMeter(6000), time: 0, yaw: X.player.yaw, shaders: X.renderer.info.programs?.length ?? 0, calls: 0, triangles: 0 }
    usePerf.setState({ progress: 0, report: null })
  }
  cancel() { if (!this.bench) return; X.player.yaw = this.bench.yaw; this.bench = null; usePerf.setState({ progress: null }) }

  frame(ms: number) {
    this.live.add(ms)
    const render = X.renderer.info?.render ?? { calls: 0, triangles: 0 }
    const { bench } = this
    if (bench) {
      bench.time += ms / 1000
      // Первая секунда — разгон, она не входит в результат.
      if (bench.time > 1) { bench.meter.add(ms); bench.calls = Math.max(bench.calls, render.calls); bench.triangles = Math.max(bench.triangles, render.triangles) }
      const progress = Math.min(1, bench.time / SECONDS)
      X.player.yaw = bench.yaw + progress * Math.PI * 2
      if (progress >= 1) this.finish()
      else if (Math.floor(progress * 50) !== Math.floor((usePerf.getState().progress ?? 0) * 50)) usePerf.setState({ progress })
    }
    this.publishIn -= ms
    if (this.publishIn > 0 || !this.watching) return
    this.publishIn = 500
    const { worst, low } = this.live.stats()
    usePerf.setState({ worst: Math.round(worst), low: Math.round(low), gpuMs: this.timer?.ms ?? null, calls: render.calls, triangles: render.triangles, actors: X.actors.length })
  }
  private finish() {
    const bench = this.bench!, stats = bench.meter.stats(), context = X.renderer.getContext()
    const canvas = X.renderer.domElement, shaders = X.renderer.info.programs?.length ?? 0
    X.player.yaw = bench.yaw
    this.bench = null
    usePerf.setState({
      progress: null,
      report: {
        gpu: gpuName(context), quality: QUALITY_NAME[G().settings.quality], size: `${canvas.width}×${canvas.height}`,
        fps: Math.round(stats.fps), low: Math.round(stats.low), worst: Math.round(stats.worst * 10) / 10,
        gpuMs: this.timer?.ms === null || !this.timer ? null : Math.round(this.timer.ms * 10) / 10,
        calls: bench.calls, triangles: bench.triangles, shaders, lateShaders: Math.max(0, shaders - bench.shaders),
        date: new Date().toLocaleString('ru-RU'),
      },
    })
  }
}
