// Сущность подлодки без сцены: спавн у гавани, сохранение и восстановление, ввод балласта.
import './stubs'
import assert from 'node:assert/strict'
import { Physics } from '../src/engine/physics'
import { berth } from '../src/engine/harbor/layout'
import { heightAt } from '../src/engine/terrain/height'
import { SEA_LEVEL } from '../src/engine/geography/region'
import { initialSubmarineSave, Submarine, type SubmarineInput } from '../src/engine/vehicles/submarine/entity'
import { validSubmarineSave } from '../src/engine/vehicles/submarine/save'
import { SUB, subBerth } from '../src/engine/vehicles/submarine/config'

const idle: SubmarineInput = { throttle: 0, steer: 0, planes: 0, ballast: 0 }
const sea = () => 0

// 1. Начальное сохранение: на своей стоянке, валидное. Не на стоянке катера и не на мелководье:
// зазор под корпусом (уровень моря − радиус − дно) не меньше 1.5 м: плавающий корпус не касается грунта.
{
  const s = initialSubmarineSave()
  const b = subBerth()
  assert.ok(validSubmarineSave(s), 'начальное сохранение валидно')
  assert.equal(s.pos[0], b.x)
  assert.equal(s.pos[2], b.z)
  const boat = berth()
  assert.ok(Math.hypot(s.pos[0] - boat.x, s.pos[2] - boat.z) > 30, 'стоянка подлодки не совпадает со стоянкой катера')
  const clearance = SEA_LEVEL - SUB.radius - heightAt(s.pos[0], s.pos[2])
  assert.ok(clearance >= 1.5, `зазор под корпусом ${clearance.toFixed(2)} м, нужно ≥ 1.5`)
  assert.equal(s.ballast, 0)
  assert.equal(SUB.id, 'submarine:harbor')
}

// 2. Спавн и сохранение: после работы сохранение совпадает с состоянием тела; восстановление повторяет позу.
{
  const p = await Physics.create()
  const sub = new Submarine(p, initialSubmarineSave(), sea)
  for (let i = 0; i < 5 * 60; i++) {
    sub.control({ ...idle, throttle: 0.5, steer: 0.3, ballast: i < 120 ? 1 : 0 }, 1 / 60)
    sub.physics.step()
    p.step()
  }
  const saved = sub.save()
  assert.ok(validSubmarineSave(saved), 'сохранение после работы валидно')
  const again = new Submarine(p, saved, sea)
  const a = again.save()
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(a.pos[i]! - saved.pos[i]!) < 1e-3, `позиция ${i} восстановлена`)
    assert.ok(Math.abs(a.rotation[i]! - saved.rotation[i]!) < 1e-3, `поворот ${i} восстановлен`)
  }
  assert.ok(Math.abs(a.ballast - saved.ballast) < 1e-9, 'балласт восстановлен')
  sub.dispose()
  again.dispose()
}

// 3. Балласт: клавиша набора поднимает, продувки — опускает; границы 0..1; скорость SUB.ballastRate.
{
  const p = await Physics.create()
  const sub = new Submarine(p, initialSubmarineSave(), sea)
  sub.control({ ...idle, ballast: 1 }, 1)
  assert.ok(Math.abs(sub.ballast - SUB.ballastRate) < 1e-9, `набор за секунду: ${sub.ballast}`)
  for (let i = 0; i < 100; i++) sub.control({ ...idle, ballast: 1 }, 1)
  assert.equal(sub.ballast, 1, 'верхняя граница 1')
  for (let i = 0; i < 100; i++) sub.control({ ...idle, ballast: -1 }, 1)
  assert.equal(sub.ballast, 0, 'нижняя граница 0')
  sub.dispose()
}

// 4. Невалидное сохранение отбрасывается.
{
  assert.equal(validSubmarineSave({ ...initialSubmarineSave(), ballast: 2 }), false, 'балласт вне 0..1')
  assert.equal(validSubmarineSave({ ...initialSubmarineSave(), ballast: NaN }), false, 'балласт NaN')
  assert.equal(validSubmarineSave({ ...initialSubmarineSave(), rotation: [0, 0, 0, 0] }), false, 'нулевой кватернион')
}

console.log('submarine-entity: ok (спавн у гавани, сохранение и восстановление, балласт, валидация)')
