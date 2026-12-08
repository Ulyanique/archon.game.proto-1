/** Фабрика узла в том же AudioContext; порядок создания задаёт init. */
export type GainFactory = (v?: number) => GainNode
