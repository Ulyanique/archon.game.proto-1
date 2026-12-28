/**
 * Протокол воркера мешинга. Чистая логика без `self` и без DOM: её можно проверить в Node.
 * Воркер строит куски задания по одному и отвечает после каждого куска, чтобы отмена
 * успевала встать между кусками.
 */
import { caveRockValues, type CaveWorld } from './cave-field'
import { meshChunk, planChunks, type SdfGrid, type SurfaceMesh } from './surface-nets'

export interface WireGrid {
  nx: number
  ny: number
  nz: number
  cell: number
  origin: [number, number, number]
  offset?: [number, number, number]
  values: Float32Array
}

/** Задание пещеры: поле породы считает сам воркер, главный поток не тратит на это время. */
export interface CaveJob {
  type: 'cave'
  jobId: number
  world: CaveWorld
  min: [number, number, number]
  cell: number
  /** Размеры сетки по осям X, Y, Z в ячейках. */
  dims: [number, number, number]
  chunkCells: number
}

export type MeshRequest =
  | { type: 'job'; jobId: number; grid: WireGrid; chunkCells: number }
  | CaveJob
  | { type: 'cancel'; jobId: number }

export type WireMesh = { positions: Float32Array; normals: Float32Array; indices: Uint32Array; cells: Float64Array }

export type MeshReply =
  /** total = 0 означает пустое задание. */
  | { type: 'chunk'; jobId: number; index: number; total: number; mesh: WireMesh }
  | { type: 'error'; jobId: number; message: string }

export type PostReply = (reply: MeshReply, transfer: ArrayBuffer[]) => void

const MAX_CHUNK_CELLS = 256
const MAX_CAVE_CELLS = 128

export function toWire(mesh: SurfaceMesh): WireMesh {
  return {
    positions: mesh.positions,
    normals: mesh.normals,
    indices: mesh.indices,
    cells: mesh.cells ?? new Float64Array(0),
  }
}

export function fromWire(mesh: WireMesh): SurfaceMesh {
  return { positions: mesh.positions, normals: mesh.normals, indices: mesh.indices, cells: mesh.cells }
}

/** Проверка входа: битые размеры или нулевой кусок зациклили бы воркер, поэтому отвечаем ошибкой. */
export function validateJob(grid: WireGrid, chunkCells: number): string | null {
  if (!Number.isInteger(chunkCells) || chunkCells < 1 || chunkCells > MAX_CHUNK_CELLS) return `размер куска вне 1..${MAX_CHUNK_CELLS}`
  for (const d of [grid.nx, grid.ny, grid.nz]) if (!Number.isInteger(d) || d < 1) return 'размер сетки не целое положительное число'
  if (!(grid.cell > 0)) return 'размер ячейки должен быть положительным'
  if (!(grid.values instanceof Float32Array) || grid.values.length !== grid.nx * grid.ny * grid.nz) return 'поле не совпадает с размером сетки'
  return null
}

/** Проверка задания пещеры: сетка ограничена, чтобы один запрос не занял воркер на минуты. */
export function validateCave(job: CaveJob): string | null {
  if (!Number.isInteger(job.chunkCells) || job.chunkCells < 1 || job.chunkCells > MAX_CHUNK_CELLS) return `размер куска вне 1..${MAX_CHUNK_CELLS}`
  for (const d of job.dims) if (!Number.isInteger(d) || d < 2 || d > MAX_CAVE_CELLS) return `размер поля пещеры вне 2..${MAX_CAVE_CELLS}`
  if (!(job.cell > 0)) return 'размер ячейки должен быть положительным'
  if (!job.min.every(Number.isFinite)) return 'начало области не конечно'
  if (!Number.isFinite(job.world.seed)) return 'seed пещер не конечен'
  return null
}

/**
 * `schedule` отдаёт управление между срезами: браузер после нескольких вложенных таймеров
 * ставит минимум 4 мс, поэтому куски строятся пачками в пределах `sliceMs`, а не по одному таймеру на кусок.
 * Отмена проверяется между срезами.
 */
export function createMeshWorkerCore(
  post: PostReply,
  schedule: (fn: () => void) => void = (fn) => setTimeout(fn, 0),
  now: () => number = () => performance.now(),
  sliceMs = 8,
) {
  interface Running { grid: SdfGrid; chunkCells: number; chunks: [number, number, number][]; next: number }
  const running = new Map<number, Running>()

  const step = (jobId: number) => {
    const job = running.get(jobId)
    if (!job) return
    const sliceStart = now()
    do {
      try {
        const mesh = meshChunk(job.grid, job.chunkCells, job.chunks[job.next])
        const wire = toWire(mesh)
        post({ type: 'chunk', jobId, index: job.next, total: job.chunks.length, mesh: wire }, [wire.positions.buffer, wire.normals.buffer, wire.indices.buffer, wire.cells.buffer] as ArrayBuffer[])
      } catch (error) {
        running.delete(jobId)
        post({ type: 'error', jobId, message: error instanceof Error ? error.message : String(error) }, [])
        return
      }
      job.next++
      if (job.next >= job.chunks.length) {
        running.delete(jobId)
        return
      }
    } while (now() - sliceStart < sliceMs)
    schedule(() => step(jobId))
  }

  const begin = (jobId: number, grid: SdfGrid, chunkCells: number) => {
    const chunks = planChunks(grid, chunkCells)
    if (chunks.length === 0) {
      const empty = toWire({ positions: new Float32Array(0), normals: new Float32Array(0), indices: new Uint32Array(0), cells: new Float64Array(0) })
      post({ type: 'chunk', jobId, index: 0, total: 0, mesh: empty }, [])
      return
    }
    running.set(jobId, { grid, chunkCells, chunks, next: 0 })
    schedule(() => step(jobId))
  }

  const fail = (jobId: number, message: string) => post({ type: 'error', jobId, message }, [])

  return {
    handle(req: MeshRequest) {
      if (req.type === 'cancel') {
        running.delete(req.jobId)
        return
      }
      if (req.type === 'cave') {
        const problem = validateCave(req)
        if (problem) return fail(req.jobId, problem)
        try {
          const [nx, ny, nz] = req.dims
          const values = caveRockValues(req.world, req.min, req.cell, req.dims)
          begin(req.jobId, { nx, ny, nz, cell: req.cell, origin: [...req.min], values }, req.chunkCells)
        } catch (error) {
          fail(req.jobId, error instanceof Error ? error.message : String(error))
        }
        return
      }
      const problem = validateJob(req.grid, req.chunkCells)
      if (problem) return fail(req.jobId, problem)
      begin(req.jobId, { ...req.grid }, req.chunkCells)
    },
    running: () => running.size,
  }
}
