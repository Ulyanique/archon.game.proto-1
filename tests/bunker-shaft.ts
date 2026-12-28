// Служебная шахта бункера: проём в перекрытиях, зазоры платформы, уровни низа и верха.
import './stubs'
import assert from 'node:assert/strict'
import { BUNKER_SHAFT, SHAFT_BOTTOM_TOP, SHAFT_TERRAIN_HOLE, SHAFT_TOP_TOP, slabPieces } from '../src/engine/home/bunker/shaft'
import { cutShaftFromTerrain } from '../src/engine/home/bunker/shaft-terrain'
import { ROOM_X0, ROOM_X1, ROOM_Z0, ROOM_Z1 } from '../src/engine/home/bunker/config'
import { heightAt } from '../src/engine/terrain/height'
import { BUNKER_FLOOR_Y } from '../src/game/home'

const s = BUNKER_SHAFT
const half = s.size / 2
const hole = s.hole

// Проём: платформа проходит с запасом не меньше 0.1 м на каждую сторону.
assert.ok(s.x - half - hole.x0 >= 0.1 - 1e-9 && hole.x1 - (s.x + half) >= 0.1 - 1e-9, 'проём шире платформы по X на 0.1 м')
assert.ok(s.z - half - hole.z0 >= 0.1 - 1e-9 && hole.z1 - (s.z + half) >= 0.1 - 1e-9, 'проём длиннее платформы по Z на 0.1 м')

// Перекрытие без проёма: куски покрывают плиту без пересечений и без дыр.
const pieces = slabPieces()
const total = (ROOM_X1 - ROOM_X0) * (ROOM_Z1 - ROOM_Z0)
const holeArea = (hole.x1 - hole.x0) * (hole.z1 - hole.z0)
const area = pieces.reduce((a, r) => a + (r.x1 - r.x0) * (r.z1 - r.z0), 0)
assert.ok(Math.abs(area - (total - holeArea)) < 1e-9, `площадь перекрытия без проёма: ${area}`)
for (let x = ROOM_X0 + 0.031; x < ROOM_X1; x += 0.23) {
  for (let z = ROOM_Z0 + 0.031; z < ROOM_Z1; z += 0.23) {
    const inHole = x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1
    const hits = pieces.filter((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1).length
    assert.equal(hits, inHole ? 0 : 1, `точка ${x.toFixed(2)},${z.toFixed(2)}: ${hits} кусков`)
  }
}

// Уровни: низ платформы совпадает с полом бункера, верх — с поверхностью (0.02 м выше земли).
assert.equal(SHAFT_BOTTOM_TOP, BUNKER_FLOOR_Y, 'низ — пол бункера')
const ground = heightAt(s.x, s.z)
assert.ok(Math.abs(SHAFT_TOP_TOP - ground - 0.02) < 1e-9, `верх на ${SHAFT_TOP_TOP - ground} м над землёй`)

// Зазоры до соседних объектов шлюза: люк и светильник, стена шлюза.
assert.ok(s.x - half > 2.28 + 0.08, 'люк шлюза (x≈2.28, полуширина 0.08) не задевается')
assert.ok(s.x + half < 4.7 - 0.37, 'светильник коридора (x=4.7, полуширина 0.37) не задевается')
assert.ok(s.x + half < 4.2 - 0.1, 'стена шлюза (x=4.2) не задевается')

// Проём в рельефе: на сетке 2 м не остаётся треугольников внутри проёма, площадь сходится точно.
const H = SHAFT_TERRAIN_HOLE
const cells = 40
const verts: number[] = []
const colors: number[] = []
const uvs: number[] = []
for (let j = 0; j <= cells; j++) for (let i = 0; i <= cells; i++) {
  verts.push(i * 2, 0, j * 2)
  colors.push(0.5, 0.5, 0.5)
  uvs.push(i, j)
}
const idx: number[] = []
for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
  const a = j * (cells + 1) + i, b = a + 1, c = a + cells + 1, d = c + 1
  idx.push(a, c, b, b, c, d)
}
const cut = cutShaftFromTerrain(new Float32Array(verts), new Uint32Array(idx), new Float32Array(colors), new Float32Array(uvs))
assert.ok(cut, 'проём задевает сетку')
let cutArea = 0
for (let t = 0; t < cut.indices.length; t += 3) {
  const v = [0, 1, 2].map((k) => cut.vertices.subarray(cut.indices[t + k] * 3, cut.indices[t + k] * 3 + 3))
  const cx = (v[0][0] + v[1][0] + v[2][0]) / 3
  const cz = (v[0][2] + v[1][2] + v[2][2]) / 3
  assert.ok(!(cx > H.x0 && cx < H.x1 && cz > H.z0 && cz < H.z1), `треугольник внутри проёма: ${cx.toFixed(2)},${cz.toFixed(2)}`)
  cutArea += Math.abs((v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[2][0] - v[0][0]) * (v[1][2] - v[0][2])) / 2
}
const holeInside = (H.x1 - H.x0) * (H.z1 - H.z0)
assert.ok(Math.abs(cutArea - (cells * 2) ** 2 + holeInside) < 1e-3, `площадь рельефа: ${cutArea} вместо ${(cells * 2) ** 2 - holeInside}`)
// Платформа с запасом 0.5 м: в проёме рельефа.
assert.ok(s.x - s.size / 2 > H.x0 && s.x + s.size / 2 < H.x1 && s.z - s.size / 2 > H.z0 && s.z + s.size / 2 < H.z1, 'платформа в проёме рельефа')

console.log(`bunker-shaft: ok (${pieces.length} кусков перекрытия, верх ${SHAFT_TOP_TOP.toFixed(2)} м)`)
