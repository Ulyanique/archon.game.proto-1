/**
 * Шлюз построения чанка: чанк не строится, пока шлюз закрыт. По умолчанию шлюза нет (всё открыто).
 * Эрозия ставит шлюз: чанк ждёт готовности своих участков поправки (см. erosion-runtime.ts).
 */
export type ChunkGate = (cx: number, cz: number) => boolean

let gate: ChunkGate | null = null

export function setChunkGate(fn: ChunkGate | null): void {
  gate = fn
}

export function chunkGateOpen(cx: number, cz: number): boolean {
  return gate ? gate(cx, cz) : true
}
