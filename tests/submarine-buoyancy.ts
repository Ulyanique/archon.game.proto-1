// Плавучесть подлодки (цилиндр): сегмент круга, Архимед, равновесие по балласту.
import assert from 'node:assert/strict'
import { G, RHO, buoyancyForce, equilibriumCenterY, submergedFraction, type HullCylinder } from '../src/engine/vehicles/submarine/buoyancy'

const hull: HullCylinder = { radius: 2, length: 20, mass: 0 }
const full = RHO * G * hull.length * Math.PI * hull.radius * hull.radius

function main() {
  // 1. Доля сечения: полностью под водой 1, наполовину 0.5, над водой 0; монотонно.
  assert.ok(Math.abs(submergedFraction(1) - 1) < 1e-12)
  assert.ok(Math.abs(submergedFraction(0) - 0.5) < 1e-12)
  assert.ok(Math.abs(submergedFraction(-1)) < 1e-12)
  let prev = -1
  for (let h = -1; h <= 1; h += 0.05) {
    const f = submergedFraction(h)
    assert.ok(f >= prev - 1e-12, 'доля растёт с уровнем воды')
    prev = f
  }

  // 2. Полное погружение даёт ρ·g·V (Архимед).
  const deep = buoyancyForce(hull, 0, 100)
  assert.ok(Math.abs(deep - full) / full < 1e-9, `полная сила Архимеда: ${deep} vs ${full}`)

  // 3. Нейтральный цилиндр (половина вытеснения) стоит на уровне воды.
  const neutral: HullCylinder = { ...hull, mass: full / G / 2 }
  const cy = equilibriumCenterY(neutral, 10)
  assert.ok(cy !== null && Math.abs(cy - 10) < 1e-6, `нейтральный: центр на уровне воды, получили ${cy}`)

  // 4. Тонет: масса больше вытеснения — равновесия нет.
  assert.equal(equilibriumCenterY({ ...hull, mass: full / G + 1 }, 10), null, 'перегруженный корпус тонет')

  // 5. Продувка балласта: масса 0 — корпус над водой; равновесие устойчиво (сила убывает с ростом центра).
  assert.equal(equilibriumCenterY({ ...hull, mass: 0 }, 10), 10 + hull.radius)
  const light: HullCylinder = { ...hull, mass: full / G * 0.8 }
  const yEq = equilibriumCenterY(light, 0)!
  const dF = buoyancyForce(light, yEq + 0.05, 0) - buoyancyForce(light, yEq - 0.05, 0)
  assert.ok(dF < 0, 'равновесие устойчиво: при подъёме центра сила падает')
  assert.ok(Math.abs(buoyancyForce(light, yEq, 0) - light.mass * G) < 1e-3 * light.mass * G, 'равновесие: F = m·g')

  // 6. Продувка всплывает: при разной массе равновесная глубина монотонна (тяжелее — глубже).
  const yLight = equilibriumCenterY({ ...hull, mass: full / G * 0.4 }, 0)!
  const yHeavy = equilibriumCenterY({ ...hull, mass: full / G * 0.9 }, 0)!
  assert.ok(yHeavy < yLight, 'тяжелее — глубже')

  console.log('submarine-buoyancy: ok (сегмент круга, Архимед, равновесие, устойчивость, тонет)')
}

main()
