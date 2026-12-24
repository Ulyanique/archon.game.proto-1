import { create } from 'zustand'

export interface PerfReport {
  gpu: string
  quality: string
  size: string
  fps: number
  low: number
  worst: number
  gpuMs: number | null
  calls: number
  triangles: number
  shaders: number
  /** Шейдеры, собранные уже во время замера: каждый такой — возможный рывок. */
  lateShaders: number
  date: string
}
interface PerfState {
  worst: number
  low: number
  gpuMs: number | null
  calls: number
  triangles: number
  actors: number
  /** 0–1 во время замера, null — замер не идёт. */
  progress: number | null
  report: PerfReport | null
}
export const usePerf = create<PerfState>(() => ({ worst: 0, low: 0, gpuMs: null, calls: 0, triangles: 0, actors: 0, progress: null, report: null }))

export const reportText = (r: PerfReport) =>
  [`ARCHON, замер ${r.date}`, `Видеокарта: ${r.gpu}`, `Качество: ${r.quality}, кадр ${r.size}`, `FPS: ${r.fps}, 1 % медленных: ${r.low}, худший кадр: ${r.worst} мс`,
    `Видеокарта на кадр: ${r.gpuMs === null ? 'нет данных' : `${r.gpuMs} мс`}`, `Вызовов: ${r.calls}, треугольников: ${r.triangles}, шейдеров: ${r.shaders} (новых за замер: ${r.lateShaders})`].join('\n')
