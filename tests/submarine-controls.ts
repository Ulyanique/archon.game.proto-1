// Управление подлодкой с настоящими числами SUB: плавучесть на поверхности, балласт, тяга, рули глубины, руль.
import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { equilibriumCenterY } from '../src/engine/vehicles/submarine/buoyancy'
import { SUB } from '../src/engine/vehicles/submarine/config'
import { submarinePhysics } from '../src/engine/vehicles/submarine/physics'

const spec = { radius: SUB.radius, length: SUB.length, mass: SUB.dryMass, ballastMass: SUB.ballastMass }
const full = 1000 * Math.PI * SUB.radius * SUB.radius * SUB.length
const run = (sub: { step(): void }, p: { step(): void }, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) {
    sub.step()
    p.step()
  }
}
const forward = (b: { rotation(): { x: number; y: number; z: number; w: number } }) =>
  new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(b.rotation().x, b.rotation().y, b.rotation().z, b.rotation().w))

async function make(y: number, ballast: number) {
  const p = await Physics.create()
  const sub = submarinePhysics(p, spec, 0, y, 0, 0, () => 0)
  // Балласт задаётся через ctrl: шаг физики сам приводит массу к ctrl.ballast.
  sub.ctrl.ballast = ballast
  return { p, sub }
}

// 1. Поверхность: без балласта корпус плавает почти весь в воде, центр у равновесия.
{
  const { p, sub } = await make(2, 0)
  run(sub, p, 30)
  const eq = equilibriumCenterY({ radius: SUB.radius, length: SUB.length, mass: SUB.dryMass }, 0)!
  assert.ok(Math.abs(sub.body.translation().y - eq) < 0.1, `поверхность: y=${sub.body.translation().y.toFixed(3)}, eq=${eq.toFixed(3)}`)
  assert.ok(sub.body.translation().y < 0 && sub.body.translation().y > -SUB.radius, 'плавает в воде, не тонет')
}

// 2. Полный балласт: масса больше полного вытеснения — тонет.
{
  const { p, sub } = await make(0, 1)
  run(sub, p, 15)
  const y15 = sub.body.translation().y
  run(sub, p, 15)
  assert.ok(sub.body.translation().y < y15 - 5, 'полный балласт тонет')
}

// 3. Тяга: при нейтральном балласте (0.5) и полном ходу подлодка идёт вперёд, не быстрее 4 м/с.
{
  const { p, sub } = await make(-3, 0.5)
  const f = forward(sub.body)
  const start = sub.body.translation()
  sub.ctrl.throttle = 1
  run(sub, p, 20)
  const end = sub.body.translation()
  const dist = (end.x - start.x) * f.x + (end.z - start.z) * f.z
  assert.ok(dist > 20, `тяга двигает вперёд: ${dist.toFixed(1)} м`)
  const v = sub.body.linvel()
  assert.ok(Math.hypot(v.x, v.y, v.z) < 4, `скорость разумная: ${Math.hypot(v.x, v.y, v.z).toFixed(2)} м/с`)
}

// 4. Рули глубины: при ходу нос вниз опускает подлодку, нос вверх поднимает.
{
  const down = await make(-3, 0.5)
  down.sub.ctrl.throttle = 1
  down.sub.ctrl.planes = 1
  run(down.sub, down.p, 20)
  const up = await make(-3, 0.5)
  up.sub.ctrl.throttle = 1
  up.sub.ctrl.planes = -1
  run(up.sub, up.p, 20)
  const yd = down.sub.body.translation().y, yu = up.sub.body.translation().y
  assert.ok(yd < -3.5, `нос вниз опускает: y=${yd.toFixed(2)}`)
  assert.ok(yu > -2.5, `нос вверх поднимает: y=${yu.toFixed(2)}`)
}

// 5. Руль направления: при ходу и повороте курс меняется.
{
  const { p, sub } = await make(-3, 0.5)
  const before = forward(sub.body)
  sub.ctrl.throttle = 1
  sub.ctrl.steer = 1
  run(sub, p, 10)
  const after = forward(sub.body)
  const angle = Math.acos(Math.max(-1, Math.min(1, before.x * after.x + before.z * after.z)) / 1)
  assert.ok(angle > 0.2, `курс меняется: ${angle.toFixed(2)} рад`)
}

console.log('submarine-controls: ok (поверхность, балласт, тяга, рули глубины, руль направления)')
