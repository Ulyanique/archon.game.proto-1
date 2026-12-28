// Подлодка в Rapier: садится на равновесную высоту из buoyancy.ts, не кренится, перегруженная тонет, волна не ломает.
import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Physics } from '../src/engine/physics'
import { equilibriumCenterY } from '../src/engine/vehicles/submarine/buoyancy'
import { submarinePhysics, type SubmarineSpec } from '../src/engine/vehicles/submarine/physics'

const R = 1, L = 4
const full = 1000 * Math.PI * R * R * L
const spec = (mass: number): SubmarineSpec => ({ radius: R, length: L, mass })
const up = (b: { rotation(): { x: number; y: number; z: number; w: number } }) =>
  new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(b.rotation().x, b.rotation().y, b.rotation().z, b.rotation().w))

async function run(mass: number, start: number, seconds: number, level: (x: number, z: number) => number) {
  const p = await Physics.create()
  const sub = submarinePhysics(p, spec(mass), 0, start, 0, 0, level)
  for (let i = 0; i < seconds * 60; i++) {
    sub.step()
    p.step()
  }
  return { p, sub }
}

// 1. Полупогружение: центр садится на равновесие из аналитики (круг; многоугольник даёт поправку ~1 %).
{
  const mass = 0.5 * full
  const { sub } = await run(mass, 3, 20, () => 0)
  const eq = equilibriumCenterY({ radius: R, length: L, mass }, 0)
  assert.ok(eq !== null)
  const y = sub.body.translation().y
  assert.ok(Math.abs(y - eq!) < 0.08, `равновесие: y=${y.toFixed(3)}, аналитика ${eq!.toFixed(3)}`)
  assert.ok(Math.abs(sub.body.mass() - mass) < 0.01 * mass, 'масса тела совпадает со спецификацией')
  // Без крена: ось корпуса горизонтальна.
  assert.ok(Math.abs(up(sub.body).y) < 0.01, `крен: ось ${up(sub.body).y.toFixed(4)}`)
  // Почти неподвижна.
  const v = sub.body.linvel()
  assert.ok(Math.hypot(v.x, v.y, v.z) < 0.02, 'скорость затухла')
  assert.ok(sub.buoyancy > 0.5 * mass * 9.81 * 0.9, 'сила Архимеда держит вес')
}

// 2. Перегруз: масса больше полного вытеснения — тонет.
{
  const mass = 1.2 * full
  assert.equal(equilibriumCenterY({ radius: R, length: L, mass }, 0), null)
  const { sub } = await run(mass, 3, 10, () => 0)
  assert.ok(sub.body.translation().y < -1, `тонет: y=${sub.body.translation().y.toFixed(2)}`)
}

// 3. Волна ±0.1 м около среднего уровня: центр остаётся около равновесия.
{
  const mass = 0.5 * full
  const eq = equilibriumCenterY({ radius: R, length: L, mass }, 0)!
  const { sub } = await run(mass, 3, 20, (x) => 0.1 * Math.sin(0.7 * x))
  const y = sub.body.translation().y
  assert.ok(Math.abs(y - eq) < 0.15, `волна: y=${y.toFixed(3)}, равновесие ${eq.toFixed(3)}`)
  assert.ok(Number.isFinite(y))
}

// 4. Наклон 0.3 рад около центра на уровне: момент воды возвращает корпус к горизонтали.
{
  const mass = 0.5 * full
  const p = await Physics.create()
  const sub = submarinePhysics(p, spec(mass), 0, 0, 0, 0, () => 0)
  const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.3)
  sub.body.setRotation({ x: tilt.x, y: tilt.y, z: tilt.z, w: tilt.w }, true)
  const before = Math.abs(up(sub.body).y)
  for (let i = 0; i < 20 * 60; i++) {
    sub.step()
    p.step()
  }
  const after = Math.abs(up(sub.body).y)
  assert.ok(before > 0.2, 'наклон задан')
  assert.ok(after < 0.02, `момент возвращает: наклон ${before.toFixed(3)} → ${after.toFixed(4)}`)
}

console.log('submarine-physics: ok (равновесие по аналитике, без крена, перегруз тонет, волна, возврат наклона)')
