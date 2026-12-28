// Самолёт: подъёмная сила и сваливание, устойчивость по тангажу, горизонтальный полёт, разбег до отрыва.
import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics, RAPIER } from '../src/engine/physics'
import { AIR } from '../src/engine/vehicles/airplane/config'
import { airplanePhysics } from '../src/engine/vehicles/airplane/physics'
import { liftCoefficient, dragCoefficient } from '../src/engine/vehicles/airplane/aero'

const dt = 1 / 60
const W = AIR.mass * 9.81
const qOf = (pitch: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -pitch) // нос вверх — отрицательный поворот вокруг X
const alphaOf = (h: { body: { linvel(): { x: number; y: number; z: number }; rotation(): { x: number; y: number; z: number; w: number } } }) => {
  const r = h.body.rotation()
  const q = new THREE.Quaternion(r.x, r.y, r.z, r.w)
  const l = h.body.linvel()
  const vb = new THREE.Vector3(l.x, l.y, l.z).applyQuaternion(q.clone().invert())
  return Math.atan2(-vb.y, Math.max(1e-6, vb.z))
}
/** Руль высоты, балансирующий тангаж при угле атаки α: момент руля = момент стабилизатора. */
const trimElevator = (alpha: number) => (AIR.pitchStability * alpha) / AIR.elevator
async function world(floor: boolean) {
  const p = await Physics.create()
  if (floor) p.world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 0.5, 2000).setTranslation(0, -0.5, 0).setFriction(0.5))
  return p
}
function setPose(h: { body: { setRotation(r: { x: number; y: number; z: number; w: number }, wake: boolean): void; setLinvel(v: { x: number; y: number; z: number }, wake: boolean): void } }, pitch: number, speed: number) {
  const q = qOf(pitch)
  h.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true)
  // Скорость вдоль оси корпуса.
  const f = new THREE.Vector3(0, 0, speed).applyQuaternion(q)
  h.body.setLinvel({ x: f.x, y: f.y, z: f.z }, true)
}

// 1. Аэродинамика: подъём растёт линейно, за критическим углом падает; сопротивление растёт с подъёмом.
{
  assert.ok(Math.abs(liftCoefficient(0.2) - 1.0) < 1e-9, 'подъём: CL = 5·α до критического угла')
  assert.ok(liftCoefficient(AIR.stallAlpha + 0.3) < liftCoefficient(AIR.stallAlpha), 'сваливание: за критическим углом подъём падает')
  assert.ok(dragCoefficient(1) > dragCoefficient(0.2), 'индуктивное сопротивление растёт с подъёмом')
  console.log('airplane-physics: аэродинамика ok')
}

// 2. Горизонтальный полёт: подобранный угол и газ держат высоту и скорость 60 м/с 20 с, без сваливания.
{
  const p = await world(false)
  const h = airplanePhysics(p, 0, 300, 0, 0)
  // Угол атаки для подъёма W при 60 м/с: CL = W / (q·S) ≈ 0.42 → α ≈ 0.08 рад.
  const q = 0.5 * AIR.rho * 60 * 60
  const cl = W / (q * AIR.wingArea)
  const alpha = cl / AIR.clAlpha
  setPose(h, alpha, 60)
  h.ctrl.throttle = (dragCoefficient(cl) * q * AIR.wingArea) / AIR.maxThrust
  h.ctrl.elevator = trimElevator(alpha) // Руль высоты балансирует тангаж: без него нос уходит вниз.
  const y0 = h.body.translation().y
  let maxA = 0
  for (let i = 0; i < 20 / dt; i++) {
    h.step()
    p.step()
    maxA = Math.max(maxA, Math.abs(alphaOf(h)))
  }
  const dy = h.body.translation().y - y0
  const v = h.airspeed()
  assert.ok(Math.abs(dy) < 25, `горизонталь: высота за 20 с меняется на ${dy.toFixed(1)} м`)
  assert.ok(Math.abs(v - 60) < 6, `горизонталь: скорость ${v.toFixed(1)} м/с около 60`)
  assert.ok(maxA < AIR.stallAlpha, `горизонталь: без сваливания (α ${maxA.toFixed(2)})`)
  console.log(`airplane-physics: горизонталь Δy ${dy.toFixed(1)} м, V ${v.toFixed(1)} м/с, max α ${maxA.toFixed(3)}`)
}

// 3. Устойчивость по тангажу: возмущение нос вверх 0.15 рад возвращается к углу балансировки.
{
  const p = await world(false)
  const h = airplanePhysics(p, 0, 300, 0, 0)
  const a0 = 0.08
  setPose(h, a0 + 0.15, 60)
  h.ctrl.throttle = 0.23
  h.ctrl.elevator = trimElevator(a0)
  for (let i = 0; i < 15 / dt; i++) {
    h.step()
    p.step()
  }
  const a = alphaOf(h)
  assert.ok(Math.abs(a - a0) < 0.04, `устойчивость: угол атаки ${a.toFixed(3)} возвращается к ${a0}`)
  console.log(`airplane-physics: устойчивость α через 15 с ${a.toFixed(3)} рад (баланс ${a0})`)
}

// 4. Сваливание: на малой скорости и большом угле атаки самолёт проседает.
{
  const p = await world(false)
  const h = airplanePhysics(p, 0, 300, 0, 0)
  setPose(h, 0.6, 18)
  h.ctrl.throttle = 0
  for (let i = 0; i < 3 / dt; i++) {
    h.step()
    p.step()
  }
  const vy = h.body.linvel().y
  assert.ok(vy < -1, `сваливание: вертикальная скорость ${vy.toFixed(2)} м/с`)
  console.log(`airplane-physics: сваливание vy ${vy.toFixed(2)} м/с`)
}

// 5. Разбег: полный газ на полосе, отрыв при рулях на взлёте, высота растёт.
{
  const p = await world(true)
  const groundY = AIR.clearance + 0.02
  const h = airplanePhysics(p, 0, groundY, 0, 0)
  h.ctrl.throttle = 1
  let liftedAt = -1
  let vMax = 0
  for (let i = 0; i < 60 / dt; i++) {
    // Рулёжка: руль на взлёт даёт балансный угол ≈ 0.17 рад — за критическим углом он не уходит.
    h.ctrl.elevator = h.airspeed() > 25 ? 0.1 : 0
    h.step()
    p.step()
    vMax = Math.max(vMax, h.airspeed())
    if (liftedAt < 0 && h.body.translation().y > groundY + 3) {
      liftedAt = i * dt
      break
    }
  }
  assert.ok(liftedAt > 0, `разбег: отрыва не было, V ${vMax.toFixed(1)} м/с`)
  // Отрыв — около скорости сваливания, а не на 100 м/с: проверка правдоподобия модели.
  assert.ok(vMax >= 30 && vMax <= 60, `разбег: скорость отрыва ${vMax.toFixed(1)} м/с в пределах 30–60`)
  console.log(`airplane-physics: разбег, отрыв через ${liftedAt.toFixed(1)} с, V ${vMax.toFixed(1)} м/с`)
}

console.log('airplane-physics: ok (аэродинамика, горизонталь, устойчивость, сваливание, разбег)')
