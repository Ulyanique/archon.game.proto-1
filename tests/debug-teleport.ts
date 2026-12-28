// Точки телепорта: уникальные id, конечные координаты, суша над рельефом, вода внутри водного объёма.
import './stubs'
import assert from 'node:assert/strict'
import { teleportPoints } from '../src/engine/debug/teleport-points'
import { heightAt } from '../src/engine/terrain/height'
import { waterAt } from '../src/engine/water/column'
import { BUNKER_SPAWN } from '../src/game/home'

const points = teleportPoints()
// Основной транспорт обязан быть в меню: багги, катер, подлодка, вертолёт.
for (const id of ['buggy', 'boat', 'sub', 'helicopter']) assert.ok(points.some((p) => p.id === id && p.group === 'транспорт'), `транспорт ${id} в меню`)
// Выход на поверхность: из бункера наружу есть и шахта, и южные ворота.
for (const id of ['south-gate', 'shaft-top']) assert.ok(points.some((p) => p.id === id), `выход ${id} в меню`)
const ids = new Set(points.map((p) => p.id))
assert.equal(ids.size, points.length, 'id уникальны')
assert.ok(points.length >= 8, 'есть основные места')

for (const p of points) {
  assert.ok([p.x, p.y, p.z, p.yaw].every(Number.isFinite), `${p.id}: координаты конечны`)
  // Бункер лежит под рельефом по замыслу: точка должна совпадать со стартом бункера, а не с поверхностью.
  if (p.id === 'bunker') assert.equal(p.x, BUNKER_SPAWN.x, 'бункер: x как у старта')
  else if (p.group === 'суша') assert.ok(p.y > heightAt(p.x, p.z), `${p.id}: на суше выше рельефа`)
  if (p.group === 'вода') {
    const w = waterAt(p.x, p.z)
    assert.ok(w, `${p.id}: в воде есть водный объём`)
    assert.ok(p.y > w!.bottom, `${p.id}: выше дна`)
  }
}

console.log(`debug-teleport: ok (${points.length} точек)`)
