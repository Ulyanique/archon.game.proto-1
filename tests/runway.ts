// Взлётная полоса: ровная поверхность внутри, плавный переход снаружи, без участков, дорог и воды.
import './stubs'
import assert from 'node:assert/strict'
import { RUNWAY, runwayHeight } from '../src/engine/terrain/runway'
import { heightAt } from '../src/engine/terrain/height'
import { siteAt } from '../src/engine/terrain/sites'
import { roadAt } from '../src/engine/roads/network'
import { waterAt } from '../src/engine/water/column'

// Внутри полосы высота ровно уровень, какой бы ни была природа.
for (let z = RUNWAY.z - RUNWAY.length / 2 + 5; z <= RUNWAY.z + RUNWAY.length / 2 - 5; z += 25) {
  for (const dx of [-RUNWAY.width / 2 + 1, 0, RUNWAY.width / 2 - 1]) {
    assert.equal(runwayHeight(RUNWAY.x + dx, z, 37), RUNWAY.level, `внутри полосы x${dx} z${z}`)
  }
}
// Снаружи за переходом природа не меняется.
assert.equal(runwayHeight(RUNWAY.x + RUNWAY.width / 2 + RUNWAY.blend + 1, RUNWAY.z, 4.5), 4.5, 'за переходом природа')
// В переходе высота монотонно идёт от природы к уровню (без провалов).
let prev = runwayHeight(RUNWAY.x + RUNWAY.width / 2, RUNWAY.z, 4.5)
for (let d = 0; d <= RUNWAY.blend; d += 1) {
  const h = runwayHeight(RUNWAY.x + RUNWAY.width / 2 + d, RUNWAY.z, 4.5)
  assert.ok(h >= Math.min(prev, 4.5) - 1e-9 && h <= 4.5 + 1e-9, `переход: d=${d} h=${h}`)
  prev = h
}
// Дорог, участков и воды внутри полосы (с запасом перехода) нет.
let bad = 0, n = 0
for (let a = -RUNWAY.length / 2 - RUNWAY.blend; a <= RUNWAY.length / 2 + RUNWAY.blend; a += 20) {
  for (let b = -RUNWAY.width / 2 - RUNWAY.blend; b <= RUNWAY.width / 2 + RUNWAY.blend; b += 10) {
    n++
    const x = RUNWAY.x + b, z = RUNWAY.z + a
    if (siteAt(x, z) || roadAt(x, z, 15) || waterAt(x, z)) bad++
  }
}
assert.equal(bad, 0, `участки/дороги/вода в зоне полосы: ${bad} из ${n}`)
// Подключение: heightAt внутри полосы даёт уровень.
assert.equal(heightAt(RUNWAY.x, RUNWAY.z), RUNWAY.level, 'heightAt внутри полосы')

console.log(`runway: ok (уровень ${RUNWAY.level} м, ${RUNWAY.length}×${RUNWAY.width} м)`)
