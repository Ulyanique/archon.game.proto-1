/** Обычная сборка: воркер эрозии — отдельный файл рядом с приложением. */
export function createErosionWorker(): Worker {
  return new Worker(new URL('./erosion.worker.ts', import.meta.url), { type: 'module' })
}
