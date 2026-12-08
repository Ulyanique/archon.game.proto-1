// Авторская логика участка использует те же сборки, что могут использовать proc-сайты.
// Новые ID имеют свой namespace; старые динамические объекты не перенумеровываются.
import { clinicWeathering } from '../clinic-weathering'
import { allowsHubGrass } from '../hub-ground-layout'
import { hubBuildingFootprint, hubRelief } from '../hub-layout'

import type { HubContext } from './context'
export function upgradeLandscape(ctx: HubContext) {
  const { out, r, add, box, kit } = ctx
  // Кроны дают средний план и тень, корневые зоны — мягкий рельеф.
  for (const [i, [x, z]] of [
    [-34, 31],
    [-36, 26],
    [-39, -15],
    [30, -32],
    [13, -36],
    [39, -19],
    [7, 35],
    [-9, 35],
    [-41, 23],
    [27, 39],
    [-15, -36],
  ].entries()) {
    kit(i % 3 ? 'tree' : 'poplar', x, hubRelief(x, z), z, r() * 6, i % 4)
    for (let n = 0; n < 14; n++) {
      const a = r() * 6.28,
        rr = 0.5 + r() * 3,
        xx = x + Math.sin(a) * rr,
        zz = z + Math.cos(a) * rr
      add({ k: 'bush', x: xx, y: hubRelief(xx, zz), z: zz, r: 0.13 + r() * 0.15, seed: r(), green: true })
    }
  }
  for (const [cx, cz] of [
    [-7, 35],
    [7, 35],
    [-33, 30],
    [12, 26],
    [27, -5],
    [-26, -6],
  ])
    for (let n = 0; n < 20; n++) {
      const x = cx + (r() - 0.5) * 4,
        z = cz + (r() - 0.5) * 3
      add({ k: 'bush', x, y: hubRelief(x, z), z, r: 0.13 + r() * 0.2, seed: r(), green: true })
    }
  // Мусор на краях деятельности; ни на пути к двери, ни случайным ковром по плацу.
  for (const [x, z] of [
    [-9, 19],
    [-19, 20],
    [-24, -10],
    [27, -12],
    [40, 9],
    [-39, 15],
    [-16, 33],
  ])
    kit('litter', x, 0.025, z, r() * 6, ctx.serial % 4)
  kit('sign-gate', 0, 4.5, 50.57)
  // Забор и опоры читабельнее: усиление, сварные пластины и крепёж вместо тонкого контура.
  for (const x of [-5.9, 5.9]) {
    box(x, 0.2, 50, 1.2, 0.4, 1.8, 'concrete2')
    box(x, 2.2, 50.6, 0.2, 3.4, 0.08, 'rust', { solid: false })
    kit('bulkhead', x, 3.65, 50.7)
    add({ k: 'lamp', x, y: 3.45, z: 50.8, kind: 'amber' })
  }
  for (const s of [...out])
    if (s.k === 'lamp') {
      if (s.ceil && s.kind !== 'white') s.fixture = 'cage'
      else if (!s.ceil && s.kind === 'hub') {
        s.fixture = 'street'
        for (const part of out)
          if (part.k === 'box' && Math.abs(part.x - s.x) < 0.01 && Math.abs(part.z - s.z) < 0.01 && part.y > 1 && part.sx < 1)
            part.hidden = true
        kit('streetLamp', s.x, 0, s.z)
      }
    }
  for (let i = out.length - 1; i >= 0; i--) {
    const s = out[i]
    if (s.k === 'bush' && s.id.startsWith('hub:detail:') && !allowsHubGrass(s.x, s.z)) out.splice(i, 1)
    // Кусты и мусор из общего генератора не должны попадать внутрь стен.
    else if ((s.k === 'bush' || s.k === 'litter') && hubBuildingFootprint(s.x, s.z)) out.splice(i, 1)
  }
  out.push(...clinicWeathering())
}
