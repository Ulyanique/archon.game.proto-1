/**
 * Шлюзы построения: чанк и дальний рельеф не строятся, пока шлюз закрыт. По умолчанию шлюзов нет (всё открыто).
 * Эрозия ставит шлюзы: чанк ждёт готовности своих участков поправки, дальний круг — всех своих участков.
 */
export type ChunkGate = (cx: number, cz: number) => boolean
export type FarGate = (x: number, z: number) => boolean

let gate: ChunkGate | null = null
let farGate: FarGate | null = null

export function setChunkGate(fn: ChunkGate | null): void {
  gate = fn
}

export function chunkGateOpen(cx: number, cz: number): boolean {
  return gate ? gate(cx, cz) : true
}

export function setFarGate(fn: FarGate | null): void {
  farGate = fn
}

export function farGateOpen(x: number, z: number): boolean {
  return farGate ? farGate(x, z) : true
}
