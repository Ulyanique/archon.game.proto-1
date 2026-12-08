// node --import tsx tools/archive-scenes.ts > preview/archive-scenes.json
// SHOT_SCENES=preview/archive-scenes.json SHOT_STABLE=1 node tools/hub-qa.mjs preview/archive
import { siteForCell } from '../src/engine/terrain'

const archive = siteForCell(1, 0)
if (!archive || archive.type !== 'archive') throw new Error('Не найден Объект К')
const origin = [archive.x, archive.y0, archive.z]
console.log(
  JSON.stringify([
    { id: 'archive-gate', origin, eye: [8, 1.7, 23], target: [0, 2, 10] },
    { id: 'archive-staff', origin, eye: [5, 1.7, 7], target: [-9.6, 1, 6.6] },
    { id: 'archive-cultures', origin, eye: [0, 1.7, -2], target: [0, 2.1, -7] },
  ]),
)
