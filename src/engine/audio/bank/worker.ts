import { hashStr } from '../../noise'
import { seeded } from '../synth/dsp'
import { impulse, type Space } from '../synth/space'
import { SOUND_RECIPES } from './recipes'

export type SoundRequest = { kind: 'sound'; key: string; variant: number } | { kind: 'space'; space: Space; rate: number }
export type SoundReply = { kind: 'sound'; key: string; variant: number; wave: Float32Array<ArrayBuffer> } | { kind: 'space'; space: Space; rate: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer> }

/** Просчёт одного заказа: одинаковый в рабочем потоке, в тестах и в выгрузке WAV. */
export function render(request: SoundRequest): SoundReply | null {
  if (request.kind === 'space') { const [left, right] = impulse(request.space, request.rate); return { ...request, left, right } }
  const recipe = SOUND_RECIPES.get(request.key)
  return recipe ? { ...request, wave: recipe.make(seeded(hashStr(`${request.key}:${request.variant}`))) } : null
}

// В обычном потоке модуль нужен только ради `render`: подписка работает лишь внутри воркера.
interface WorkerScope { onmessage: ((event: MessageEvent<SoundRequest>) => void) | null; postMessage(message: SoundReply, transfer: Transferable[]): void }
if (typeof document === 'undefined' && typeof (globalThis as { importScripts?: unknown }).importScripts === 'function') {
  const scope = globalThis as unknown as WorkerScope
  scope.onmessage = ({ data }) => {
    const reply = render(data)
    if (reply) scope.postMessage(reply, reply.kind === 'sound' ? [reply.wave.buffer] : [reply.left.buffer, reply.right.buffer])
  }
}
