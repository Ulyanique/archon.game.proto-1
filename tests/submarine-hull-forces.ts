// Силы воды по подводным треугольникам корпуса: сверка с аналитикой, поворот, крен, волны.
import assert from 'node:assert/strict'
import { buoyancyForce } from '../src/engine/vehicles/submarine/buoyancy'
import { G, RHO, hullCylinder, hullWaterLoad, rotate, type Quat } from '../src/engine/vehicles/submarine/hull-forces'

const R = 1, L = 4, SIDES = 24
// Площадь 24-угольника относительно круга: (n/2π)·sin(2π/n). Аналитика — для круга, поэтому сравниваем с поправкой.
const POLY = (SIDES / (2 * Math.PI)) * Math.sin((2 * Math.PI) / SIDES)
const mesh = hullCylinder(R, L, SIDES)
const identity: Quat = [0, 0, 0, 1]
const flat = (y: number) => () => y
const near = (a: number, b: number, rel: number, msg: string) =>
  assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${msg}: ${a} ≠ ${b} (допуск ${rel * 100}%)`)

// 1. Полностью под водой: сила вверх ≈ ρ·g·V (V — многоугольная призма), горизонтальных сил нет.
{
  const load = hullWaterLoad(mesh, [0, 0, 0], identity, flat(10))
  const expected = RHO * G * L * Math.PI * R * R * POLY
  near(load.force[1], expected, 0.02, 'полное погружение: Архимед')
  assert.ok(Math.abs(load.force[0]) < 1e-6 * expected && Math.abs(load.force[2]) < 1e-6 * expected, 'горизонтальные силы нулевые')
  assert.ok(Math.abs(load.torque[0]) + Math.abs(load.torque[1]) + Math.abs(load.torque[2]) < 1e-6 * expected, 'момента нет')
}

// 2. Над водой: нулевая сила.
{
  const load = hullWaterLoad(mesh, [0, 0, 0], identity, flat(-10))
  assert.equal(load.force[1], 0, 'над водой сила нулевая')
}

// 3. Наполовину под водой: половина Архимеда.
{
  const load = hullWaterLoad(mesh, [0, 0, 0], identity, flat(0))
  near(load.force[1], RHO * G * L * Math.PI * R * R * POLY * 0.5, 0.02, 'половина погружения')
}

// 4. Сверка с аналитикой buoyancy.ts на разных высотах центра относительно уровня.
for (const h of [-0.6, -0.2, 0.3, 0.8]) {
  const center = 0, level = h * R
  const load = hullWaterLoad(mesh, [0, center, 0], identity, flat(level))
  const analytic = buoyancyForce({ radius: R, length: L, mass: 0 }, center, level) * POLY
  near(load.force[1], analytic, 0.025, `h=${h}`)
}

// 5. Поворот вокруг собственной оси (Z): сила та же, потому что корпус симметричен вокруг оси.
{
  const s = Math.sin(0.35), c = Math.cos(0.35)
  const q: Quat = [0, 0, s, c]
  const a = hullWaterLoad(mesh, [0, 0, 0], identity, flat(0.2))
  const b = hullWaterLoad(mesh, [0, 0, 0], q, flat(0.2))
  near(b.force[1], a.force[1], 0.02, 'поворот вокруг оси корпуса')
}

// 6. Наклон оси (поворот вокруг X, ось корпуса Z уходит вниз): смоченная часть смещается к низкому концу,
// момент возвращает корпус (τx < 0 при положительном угле: +z опущен, момент его поднимает). Симметрии
// по осям X и Y нет, поэтому τy и τz ≈ 0. Сходимость: 96 граней дают тот же момент, что 24.
{
  const angle = 0.4
  const q: Quat = [Math.sin(angle / 2), 0, 0, Math.cos(angle / 2)]
  const coarse = hullWaterLoad(mesh, [0, 0, 0], q, flat(0))
  const fine = hullWaterLoad(hullCylinder(R, L, 96), [0, 0, 0], q, flat(0))
  const scale = RHO * G * L * R * R
  assert.ok(coarse.torque[0] < -0.05 * scale, `наклон: момент возвращает, τx = ${coarse.torque[0]}`)
  assert.ok(Math.abs(coarse.torque[1]) < 0.02 * scale && Math.abs(coarse.torque[2]) < 0.02 * scale, 'наклон: τy и τz ≈ 0')
  near(coarse.torque[0], fine.torque[0], 0.03, 'наклон: сходимость по граням')
  // Сила пропорциональна площади многоугольника: 24 грани дают 0.9886 круга, 96 — 0.9997. Сравниваем с этой поправкой.
  const POLY96 = (96 / (2 * Math.PI)) * Math.sin((2 * Math.PI) / 96)
  near(coarse.force[1] / POLY, fine.force[1] / POLY96, 0.005, 'наклон: сила сходится к площади круга')
  // Поворот вокруг собственной оси (Z) — момента нет.
  const spin = hullWaterLoad(mesh, [0, 0, 0], [0, 0, Math.sin(0.4), Math.cos(0.4)], flat(0.2))
  assert.ok(Math.abs(spin.torque[0]) + Math.abs(spin.torque[1]) < 0.02 * scale, 'вращение вокруг оси: момента нет')
}

// 7. Волна: уровень 0 ± 0.1·sin(x) даёт почти ту же силу, что ровная вода на среднем уровне.
{
  const wave = hullWaterLoad(mesh, [0, 0, 0], identity, (x) => 0.1 * Math.sin(x))
  const flatLoad = hullWaterLoad(mesh, [0, 0, 0], identity, flat(0))
  near(wave.force[1], flatLoad.force[1], 0.03, 'волна ±0.1 м около среднего уровня')
}

// 8. Вектор поворота: вращение (1,0,0) на 90° вокруг Z даёт (0,1,0).
{
  const s = Math.SQRT1_2
  const r = rotate([0, 0, s, s], [1, 0, 0])
  assert.ok(Math.abs(r[0]) < 1e-9 && Math.abs(r[1] - 1) < 1e-9 && Math.abs(r[2]) < 1e-9, `поворот: ${r}`)
}

console.log('submarine-hull-forces: ok (полное и половинное погружение, сверка с buoyancy, поворот, наклон, волна)')
