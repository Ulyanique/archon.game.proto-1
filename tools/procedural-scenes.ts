// node --import tsx tools/procedural-scenes.ts > preview/procedural-scenes.json
// SHOT_SCENES=preview/procedural-scenes.json SHOT_STABLE=1 SHOT_CANVAS_CPU=1 node tools/hub-qa.mjs preview/sites
import assert from 'node:assert/strict'
import { siteForCell, type Site } from '../src/engine/terrain'
const types = ['ruin', 'camp', 'bunker', 'outpost', 'lab', 'hamlet']
const found = new Map<string, Site>()
for (let radius = 0; radius <= 20 && found.size < types.length; radius++)
  for (let ci = -radius; ci <= radius; ci++)
    for (let cj = -radius; cj <= radius; cj++) {
      if (Math.max(Math.abs(ci), Math.abs(cj)) !== radius) continue
      const site = siteForCell(ci, cj)
      if (site && types.includes(site.type) && !found.has(site.type)) found.set(site.type, site)
    }
assert.equal(found.size, types.length, 'Не найдены все шесть типов процедурных сайтов')
console.log(
  JSON.stringify(
    types.flatMap((type) => {
      const site = found.get(type)!
      const origin = [site.x, site.y0, site.z]
      return [
        {
          id: `${type}-exterior`,
          origin,
          eye: [19, 8, 23],
          target: [0, 1.5, 0],
        },
        {
          id: `${type}-interior`,
          origin,
          eye: [2, 1.7, 3],
          target: [-2, 1, -3],
        },
      ]
    }),
  ),
)
