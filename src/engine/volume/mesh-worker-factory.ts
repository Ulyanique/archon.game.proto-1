/** Обычная сборка: воркер — отдельный файл рядом с приложением. */
export function createMeshWorker(): Worker {
  return new Worker(new URL('./mesh.worker.ts', import.meta.url), { type: 'module' })
}
