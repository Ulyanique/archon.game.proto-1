import type { ActorModel } from '../models'

/** Обмякшее тело: руки раскинуты, колени подогнуты в разные стороны, оружие больше не в руках. */
export function limpPose({ arms, elbows, legs, knees, head, gun }: ActorModel) {
  if (gun) gun.visible = false
  legs.forEach((leg, i) => { leg.rotation.x = i % 2 ? -0.22 : 0.1 })
  if (arms.length < 2) return
  arms[0]!.rotation.set(-0.3, 0, -0.95)
  arms[1]!.rotation.set(0.12, 0, 0.6)
  legs[0]!.rotation.z = -0.16
  legs[1]!.rotation.z = 0.1
  elbows?.forEach((elbow, i) => { elbow.rotation.x = i ? -0.35 : -1.05 })
  knees?.forEach((knee, i) => { knee.rotation.x = i ? 0.55 : 0.12 })
  head?.rotation.set(0.12, 0.6, 0.1)
}
