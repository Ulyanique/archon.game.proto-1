// Тонкая оболочка воркера: вся логика в mesh-worker-core.ts.
import { createMeshWorkerCore, type MeshRequest } from './mesh-worker-core'

const core = createMeshWorkerCore((reply, transfer) => (self as unknown as Worker).postMessage(reply, transfer))
self.onmessage = (event: MessageEvent<MeshRequest>) => core.handle(event.data)
