import { buildResidentialApartments } from './building-parts/apartments'
import { buildEntrance } from './building-parts/entrance'
import { buildPlacement } from './building-parts/placement'
import { buildRoof } from './building-parts/roof'
import { buildSlabs, buildStairs } from './building-parts/stairs'
import { buildUtilities } from './building-parts/utilities'
import { buildWalls } from './building-parts/walls'
// Авторская логика участка использует те же сборки, что могут использовать proc-сайты.
// Новые ID имеют свой namespace; старые динамические объекты не перенумеровываются.
import { HUB_BUILDINGS } from '../hub-layout'

import type { HubContext } from './context'
export function upgradeBuildings(ctx: HubContext) {
  const { out, original, shells, add, box, kit } = ctx
  // Домам нужны настоящие проёмы, не нарисованные окна на сплошной стене.
  for (const shell of shells) {
    const b = HUB_BUILDINGS.find((b) => b.x === shell.x && b.z === shell.z)
    if (!b) continue // тайная пристройка сохраняет исходную механику
    const remove = new Set(shell.specs.filter((s) => s.k === 'box' && s.sy > 0.5).map((s) => s.id))
    for (let i = out.length - 1; i >= 0; i--) if (remove.has(out[i].id)) out.splice(i, 1)
    const freshStart = out.length
    const clinic = b.name === 'clinic',
      wallMat = clinic ? 'limePlaster' : shell.material
    const building = { out, original, add, box, kit, shell, b, remove, freshStart, clinic, wallMat }
    buildWalls(building)
    buildSlabs(building)
    buildStairs(building)
    buildRoof(building)
    buildUtilities(building)
    buildEntrance(building)
    buildResidentialApartments(building)
    buildPlacement(building)
  }
}
