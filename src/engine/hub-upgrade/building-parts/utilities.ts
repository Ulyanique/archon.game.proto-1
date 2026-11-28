import type { BuildingContext } from './context'
export function buildUtilities(ctx: BuildingContext) {
  const { b, box, kit } = ctx
  // Стропильные торцы, карниз, водосток и ремонтные накладки.
  for (const sign of [-1, 1]) {
    box(b.x + sign * (b.w / 2 + 0.3), b.h + 0.16, b.z, 0.17, 0.2, b.d + 1, 'dark', { solid: false })
    kit('downpipe', b.x + sign * (b.w / 2 + 0.32), b.h - 3.4, b.z - b.d / 2 + 0.3)
  }
  if (b.name === 'clinic') {
    // На глухом участке фасада: обслуживание с улицы, трубы не пересекают окна.
    box(b.x, 0.06, b.z - b.d / 2 - 0.1, 2.3, 0.12, 0.4, 'castConcrete', { tile: 1 })
    kit('wallVent', b.x - 2.8, 2.9, b.z - b.d / 2 - 0.3, Math.PI)
    kit('utilityBox', b.x + 2.7, 1.65, b.z - b.d / 2 - 0.25, Math.PI)
  }
}
