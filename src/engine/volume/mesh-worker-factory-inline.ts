// Однофайловая сборка (SINGLE=1): воркер вшивается в HTML, внешнего файла нет.
import InlineMeshWorker from './mesh.worker?worker&inline'

export function createMeshWorker(): Worker {
  return new InlineMeshWorker()
}
