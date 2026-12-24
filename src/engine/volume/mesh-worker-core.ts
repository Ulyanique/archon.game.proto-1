/**
 * Протокол воркера мешинга. Чистая логика без `self` и без DOM: её можно проверить в Node.
 * Воркер строит куски задания по одному и отвечает после каждого куска, чтобы отмена
 * успевала встать между кусками.
 */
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

export type MeshRequest =
  | { type: 'job'; jobId: number; grid: WireGrid; chunkCells: number }
  | { type: 'cancel'; jobId: number }

export type WireMesh = { positions: Float32Array; normals: Float32Array; indices: Uint32Array; cells: Float64Array }

export type MeshReply =
  /** total = 0 означает пустое задание. */
  | { type: 'chunk'; jobId: number; index: number; total: number; mesh: WireMesh }
  | { type: 'error'; jobId: number; message: string }

export type PostReply = (reply: MeshReply, transfer: ArrayBuffer[]) => void

const MAX_CHUNK_CELLS = 256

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

  return {
    handle(req: MeshRequest) {
      if (req.type === 'cancel') {
        running.delete(req.jobId)
        return
      }
      const problem = validateJob(req.grid, req.chunkCells)
      if (problem) {
        post({ type: 'error', jobId: req.jobId, message: problem }, [])
        return
      }
      const g: SdfGrid = { ...req.grid }
      const chunks = planChunks(g, req.chunkCells)
      if (chunks.length === 0) {
        const empty = toWire({ positions: new Float32Array(0), normals: new Float32Array(0), indices: new Uint32Array(0), cells: new Float64Array(0) })
        post({ type: 'chunk', jobId: req.jobId, index: 0, total: 0, mesh: empty }, [])
        return
      }
      running.set(req.jobId, { grid: g, chunkCells: req.chunkCells, chunks, next: 0 })
      schedule(() => step(req.jobId))
    },
    running: () => running.size,
  }
}
