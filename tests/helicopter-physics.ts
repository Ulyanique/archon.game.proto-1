// Вертолёт в Rapier: зависание при весе, подъём, посадка на землю без опрокидывания, наклон и рыскание.
import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics, RAPIER } from '../src/engine/physics'
import { helicopterPhysics } from '../src/engine/vehicles/helicopter/physics'
import { hoverCollective, trimPedal } from '../src/engine/vehicles/helicopter/config'

const dt = 1 / 60
const up = (b: { rotation(): { x: number; y: number; z: number; w: number } }) => {
  const r = b.rotation()
  return new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w))
}
async function world() {
  const p = await Physics.create()
  // Ровная земля: верх на y = 0.
  p.world.createCollider(RAPIER.ColliderDesc.cuboid(500, 0.5, 500).setTranslation(0, -0.5, 0))
  return p
}
const run = (p: Physics, h: { step(): void }, seconds: number) => {
  for (let i = 0; i < seconds / dt; i++) {
    h.step()
    p.step()
  }
}

// 1. Зависание: коллектив на весе держит высоту и не кренится.
{
  const p = await world()
  const h = helicopterPhysics(p, 0, 30, 0, 0)
  h.ctrl.collective = hoverCollective()
  h.ctrl.pedal = trimPedal(hoverCollective()) // Реактивный момент компенсирован педалями, иначе вертолёт вращается.
  run(p, h, 8) // Разгон коллектива и затухание переходного процесса (≈ 8 с до равновесия).
  const y0 = h.body.translation().y
  let maxTilt = 0
  for (let i = 0; i < 10 / dt; i++) {
    h.step()
    p.step()
    maxTilt = Math.max(maxTilt, Math.acos(Math.min(1, up(h.body).y)))
  }
  const y1 = h.body.translation().y
  assert.ok(Math.abs(y1 - y0) < 0.25, `зависание держит высоту: ${y0.toFixed(2)} → ${y1.toFixed(2)}`)
  assert.ok(maxTilt < 0.05, `зависание без крена: ${maxTilt.toFixed(3)} рад`)
  console.log(`helicopter-physics: зависание ${y0.toFixed(2)} → ${y1.toFixed(2)} м, крен ${maxTilt.toFixed(3)} рад`)
}

// 2. Подъём: коллектив выше веса даёт вертикальную скорость.
{
  const p = await world()
  const h = helicopterPhysics(p, 0, 30, 0, 0)
  h.ctrl.collective = Math.min(1, hoverCollective() + 0.2)
  run(p, h, 3)
  assert.ok(h.body.linvel().y > 2, `подъём: vy=${h.body.linvel().y.toFixed(2)}`)
}

// 3. Падение без коллектива: садится на землю и не опрокидывается.
{
  const p = await world()
  const h = helicopterPhysics(p, 0, 20, 0, 0)
  run(p, h, 6)
  const t = h.body.translation()
  assert.ok(t.y > 0.5 && t.y < 2.5, `посадка на землю: y=${t.y.toFixed(2)}`)
  assert.ok(up(h.body).y > 0.9, `посадка без опрокидывания: вертикаль ${up(h.body).y.toFixed(2)}`)
  assert.ok(Math.hypot(h.body.linvel().x, h.body.linvel().y, h.body.linvel().z) < 0.5, 'посадка без скольжения')
}

// 4. Наклон диска вперёд: вертолёт разгоняется вперёд (по +Z), тангаж в пределах 40°.
{
  const p = await world()
  const h = helicopterPhysics(p, 0, 30, 0, 0)
  h.ctrl.collective = hoverCollective()
  h.ctrl.pedal = trimPedal(hoverCollective())
  run(p, h, 8)
  h.ctrl.cyclicPitch = 1
  let maxPitch = 0
  for (let i = 0; i < 6 / dt; i++) {
    h.step()
    p.step()
    maxPitch = Math.max(maxPitch, Math.acos(Math.min(1, up(h.body).y)))
  }
  const vz = h.body.linvel().z
  assert.ok(vz > 3, `наклон вперёд: vz=${vz.toFixed(2)}`)
  assert.ok(maxPitch < (40 * Math.PI) / 180, `тангаж в пределах 40°: ${(maxPitch * 180 / Math.PI).toFixed(1)}°`)
  console.log(`helicopter-physics: вперёд vz=${vz.toFixed(2)} м/с, макс. наклон ${(maxPitch * 180 / Math.PI).toFixed(1)}°`)
}

// 5. Педали: рыскание вправо даёт угловую скорость вокруг Y.
{
  const p = await world()
  const h = helicopterPhysics(p, 0, 30, 0, 0)
  h.ctrl.collective = hoverCollective()
  run(p, h, 3)
  h.ctrl.pedal = trimPedal(hoverCollective()) + 0.5
  run(p, h, 2)
  assert.ok(Math.abs(h.body.angvel().y) > 0.05, `педали дают рыскание: ${h.body.angvel().y.toFixed(3)}`)
}

console.log('helicopter-physics: ok (зависание, подъём, посадка, наклон вперёд, педали)')
