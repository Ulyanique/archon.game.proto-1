// Тонкая оболочка воркера эрозии: вся логика в erosion-worker-core.ts.
// Участки считаются по одному за макрозадачу (setTimeout), чтобы сообщения успевали приходить.
import { createErosionWorkerCore, type ErosionRequest } from './erosion-worker-core'

const core = createErosionWorkerCore((reply) => (self as unknown as Worker).postMessage(reply))
let scheduled = false

function pump() {
  scheduled = false
  if (core.step()) schedule()
}

function schedule() {
  if (scheduled) return
  scheduled = true
  setTimeout(pump, 0)
}

self.onmessage = (event: MessageEvent<ErosionRequest>) => {
  core.handle(event.data)
  schedule()
}
