import { Parts, batchStaticAssembly } from '../../assemblies'
import { mat } from '../../materials'

/** Welded vehicle gate, not a scaled-up pedestrian door. Local origin is the sill. */
export function liftGateMesh(w: number, h: number) {
  const p = new Parts(),
    steel = mat('dark'),
    paint = mat('green'),
    metal = mat('metal')
  p.g.name = 'vertical-lift-gate'
  p.box('sheet-infill', paint, [w - 0.16, h - 0.16, 0.16], [0, h / 2, 0])
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) p.box('welded-stile', steel, [0.12, h, 0.4], [x, h / 2, 0])
  for (const y of [0.07, h / 2, h - 0.07]) p.box('horizontal-frame', steel, [w - 0.24, 0.14, 0.4], [0, y, 0])
  const bays = Math.ceil(w / 1.4),
    pitch = (w - 0.24) / bays
  for (let i = 1; i < bays; i++) p.box('sheet-stiffener', metal, [0.055, h - 0.28, 0.24], [-w / 2 + 0.12 + i * pitch, h / 2, 0])
  for (const side of [-1, 1]) {
    p.box('sill-warning-strip', mat('hazard'), [w - 0.3, 0.18, 0.015], [0, 0.3, side * 0.207])
    for (const x of [-w / 2 + 0.04, w / 2 - 0.04])
      for (const y of [0.3, h - 0.3]) p.cylinder('guide-roller', metal, 0.075, 0.035, [x, y, side * 0.19], [Math.PI / 2, 0, 0])
  }
  batchStaticAssembly(p.g)
  return p.g
}
