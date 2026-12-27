// Пена вокруг корпусов: сила от скорости, выбор источников, пустые слоты.
import assert from 'node:assert/strict'
import { contactStrength, pickContacts, setWaterContacts, waterContactDirUniform, waterContactUniform, WATER_CONTACTS } from '../src/engine/water/contacts'

// 1. Сила: нет у поверхности и при нулевой скорости, полная от 6 м/с, без выхода за границы.
{
  assert.equal(contactStrength(5, false), 0, 'под водой пены нет')
  assert.equal(contactStrength(0, true), 0, 'стоящий корпус не пенится')
  assert.equal(contactStrength(NaN, true), 0, 'NaN скорости отбрасывается')
  assert.equal(contactStrength(6, true), 1, 'от 6 м/с полная сила')
  assert.equal(contactStrength(60, true), 1, 'сила не выходит за 1')
  assert.ok(contactStrength(3, true) > contactStrength(1, true), 'сила растёт со скоростью')
}

// 2. Выбор: только живые источники, самые сильные первыми, не больше WATER_CONTACTS.
{
  const many = Array.from({ length: 7 }, (_, i) => ({ x: i, z: 0, radius: 1, strength: i / 10 }))
  const picked = pickContacts(many)
  assert.equal(picked.length, WATER_CONTACTS, 'не больше четырёх')
  assert.equal(picked[0]!.x, 6, 'самый сильный первым')
  assert.ok(picked.every((c) => c.strength > 0), 'нулевые отброшены')
  assert.equal(pickContacts([{ x: NaN, z: 0, radius: 1, strength: 1 }]).length, 0, 'нечисловые отброшены')
}

// 3. Uniform: пустые слоты обнуляют силу, занятые получают данные.
{
  setWaterContacts([{ x: 10, z: -4, radius: 2.5, strength: 0.7, dx: 1, dz: 0 }])
  const [a, b] = waterContactUniform.value
  assert.deepEqual([a!.x, a!.y, a!.z, a!.w], [10, -4, 2.5, 0.7], 'занятый слот')
  assert.equal(b!.w, 0, 'пустой слот без силы')
  const [da] = waterContactDirUniform.value
  assert.deepEqual([da!.x, da!.y], [1, 0], 'направление движения передано')
  assert.equal(waterContactUniform.value.length, WATER_CONTACTS)
}

console.log('water-contacts: ok (сила от скорости, выбор четырёх, uniform)')
