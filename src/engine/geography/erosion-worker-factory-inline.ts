// Однофайловая сборка (SINGLE=1): воркер вшивается в HTML, внешнего файла нет.
import InlineErosionWorker from './erosion.worker?worker&inline'

export function createErosionWorker(): Worker {
  return new InlineErosionWorker()
}
