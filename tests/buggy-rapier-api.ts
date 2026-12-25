// Сверка багги с контроллером колёс Rapier 0.21 (документация: rapier.rs/docs/user_guides/javascript/character_controller).
// Проверяем API, которым пользуется багги: ось вперёд задаётся сеттером (в типах 0.21 он назван
// `setIndexForwardAxis` — опечатка upstream, рантайм принимает именно это имя), четыре луча вниз, контакт с землёй.
// Фильтр `updateVehicle` (исключение корпуса) этим тестом НЕ доказывается: без него в этой геометрии результат тот же.
import assert from 'node:assert/strict'
import { Physics, RAPIER } from '../src/engine/physics'

async function main() {
  const physics = await Physics.create()
  const world = physics.world

  // Земля и корпус над ней: колёса должны касаться земли, а не корпуса.
  const ground = world.createCollider(RAPIER.ColliderDesc.cuboid(50, 0.5, 50).setTranslation(0, -0.5, 0))
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 0.7, 0))
  const chassis = world.createCollider(RAPIER.ColliderDesc.cuboid(0.8, 0.2, 1.4), body)

  const controller: any = world.createVehicleController(body)
  controller.indexUpAxis = 1
  controller.setIndexForwardAxis = 2
  assert.equal(controller.indexForwardAxis, 2, 'ось вперёд применена через сеттер')
  assert.equal(controller.indexUpAxis, 1)

  const wheels: [number, number, number][] = [
    [-0.7, 0, 1.1],
    [0.7, 0, 1.1],
    [-0.7, 0, -1.1],
    [0.7, 0, -1.1],
  ]
  wheels.forEach(([x, y, z], i) => {
    controller.addWheel({ x, y, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.32, 0.381)
    controller.setWheelSuspensionStiffness(i, 44)
    controller.setWheelMaxSuspensionTravel(i, 0.22)
  })
  assert.equal(wheels.length, 4)

  // Фильтр как в buggy/physics.ts: исключаем собственный корпус.
  const isOwnChassis = (c: RAPIER.Collider) => c.parent()?.handle === body.handle
  for (let k = 0; k < 30; k++) {
    controller.updateVehicle(1 / 60, undefined, undefined, (c: RAPIER.Collider) => !isOwnChassis(c))
    world.step()
  }
  for (let i = 0; i < 4; i++) {
    assert.ok(controller.wheelIsInContact(i), `колесо ${i} касается земли`)
    const hit = controller.wheelGroundObject(i)
    assert.ok(hit, `колесо ${i} знает объект под собой`)
    assert.notEqual(hit.handle, chassis.handle, `колесо ${i} не видит собственный корпус`)
    assert.notEqual(hit.parent()?.handle, body.handle, `колесо ${i} не опирается на корпус`)
  }
  assert.equal(controller.wheelGroundObject(0).handle, ground.handle, 'опора колёс — земля')

  console.log('buggy-rapier-api: ok (ось вперёд, 4 колеса, контакт с землёй)')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
