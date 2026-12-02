import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { bx, std } from '../primitives'
import { bevelBox } from '../weapons/bevel-box'

function limb(m: THREE.Material, rTop: number, rBot: number, len: number, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 10), m)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

export function humanoid(o: { color: string; accent: string; skin: string; scale?: number; robot?: boolean; heavy?: boolean }): ActorModel {
  const g = new THREE.Group()
  const robot = !!o.robot
  const body = std(o.color, { r: robot ? 0.5 : 0.9, m: robot ? 0.7 : 0.05 })
  const acc = std(o.accent, { r: 0.72, m: robot ? 0.5 : 0.05 })
  const skin = std(o.skin, { r: 0.8 })
  const dark = std('#2a2724', { r: 0.9, m: 0.1 })
  const boot = std('#232120', { r: 0.95 })
  const bulk = o.heavy ? 1.25 : 1
  const sh = 0.24 * bulk // полуширина плеч
  // таз и пояс
  g.add(bevelBox(dark, 0.36 * bulk, 0.2, 0.26 * bulk, 0, 0.92, 0))
  g.add(bevelBox(acc, 0.4 * bulk, 0.06, 0.28 * bulk, 0, 1.02, 0))
  // торс: грудь шире живота, плюс нагрудная пластина
  g.add(bevelBox(body, 0.42 * bulk, 0.42, 0.26 * bulk, 0, 1.27, 0))
  g.add(bevelBox(body, 0.5 * bulk, 0.22, 0.3 * bulk, 0, 1.44, 0))
  g.add(bevelBox(acc, 0.34 * bulk, 0.26, 0.06, 0, 1.36, 0.145)) // бронепластина
  g.add(bevelBox(dark, 0.16, 0.1, 0.3 * bulk, 0, 1.3, -0.16)) // рюкзак/ранец
  if (o.heavy) {
    g.add(bevelBox(acc, 0.5 * bulk, 0.3, 0.1, 0, 1.5, -0.1))
    g.add(bevelBox(acc, 0.12, 0.12, 0.12, 0.24 * bulk, 1.46, 0.05))
  }
  // плечи-«наплечники»
  g.add(bevelBox(acc, 0.16 * bulk, 0.14, 0.24 * bulk, -sh * 1.05, 1.5, 0))
  g.add(bevelBox(acc, 0.16 * bulk, 0.14, 0.24 * bulk, sh * 1.05, 1.5, 0))
  // шея и голова
  g.add(limb(skin, 0.055, 0.065, 0.12, 0, 1.6, 0))
  const head = new THREE.Group()
  head.position.set(0, 1.7, 0)
  let eye: THREE.Mesh | undefined
  if (robot) {
    head.add(bevelBox(body, 0.26, 0.24, 0.26, 0, 0, 0))
    head.add(bx(acc, 0.1, 0.06, 0.06, 0, 0.04, 0.14)) // «визор»
    eye = bx(std(o.accent, { e: o.accent, ei: 2.2 }), 0.2, 0.05, 0.03, 0, 0.02, 0.14)
    head.add(eye)
    head.add(bx(dark, 0.08, 0.16, 0.08, 0.14, -0.02, -0.06)) // антенна
  } else {
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skin)
    cranium.scale.set(0.92, 1.08, 0.98)
    head.add(cranium)
    const jaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.04, 6, 10), skin)
    jaw.position.set(0, -0.07, 0.035)
    head.add(jaw)
    head.add(bx(skin, 0.032, 0.045, 0.04, 0, -0.015, 0.105)) // нос
    head.add(bx(dark, 0.052, 0.022, 0.02, -0.042, 0.025, 0.098)) // глаза (раздельные — читается лицо)
    head.add(bx(dark, 0.052, 0.022, 0.02, 0.042, 0.025, 0.098))
    head.add(bx(dark, 0.14, 0.026, 0.026, 0, 0.048, 0.095)) // брови/тень козырька
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.118, 0.07, 14), acc)
    cap.position.set(0, 0.085, 0)
    head.add(cap)
    head.add(bevelBox(acc, 0.19, 0.024, 0.06, 0, 0.065, 0.1)) // козырёк
    if (o.heavy) head.add(bevelBox(dark, 0.24, 0.05, 0.24, 0, 0.05, 0.02)) // маска
  }
  g.add(head)
  // ноги: бедро + голень + ботинок
  // Нога из двух сегментов: бедро (качается в тазобедренном) и голень (сгибается в колене).
  // Без второго сегмента походка читалась как «ходули» — колено не сгибалось.
  const knees: THREE.Group[] = []
  const mkLeg = (x: number) => {
    const p = new THREE.Group()
    p.position.set(x, 0.9, 0)
    p.add(limb(body, 0.088, 0.072, 0.4, 0, -0.2, 0)) // бедро
    const knee = new THREE.Group()
    knee.position.set(0, -0.4, 0)
    const kneecap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), acc)
    kneecap.position.set(0, -0.01, 0.015)
    knee.add(kneecap)
    knee.add(limb(dark, 0.07, 0.056, 0.36, 0, -0.2, 0)) // голень
    knee.add(bevelBox(boot, 0.16, 0.12, 0.27, 0, -0.4, 0.05)) // ботинок
    p.add(knee)
    knees.push(knee)
    g.add(p)
    return p
  }
  const mkArm = (x: number) => {
    const p = new THREE.Group()
    p.position.set(x, 1.46, 0)
    p.add(limb(robot ? body : acc, 0.066, 0.056, 0.3, 0, -0.16, 0)) // плечо
    p.add(limb(dark, 0.054, 0.044, 0.24, 0, -0.4, 0.01)) // предплечье
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), skin)
    fist.position.set(0, -0.55, 0.02)
    p.add(fist)
    g.add(p)
    return p
  }
  const legs = [mkLeg(-0.13 * bulk), mkLeg(0.13 * bulk)]
  const arms = [mkArm(-sh), mkArm(sh)]
  const gun = new THREE.Group()
  gun.position.set(0, -0.55, 0.12)
  gun.add(bx(std('#22262a', { m: 0.3, r: 0.7 }), 0.07, 0.11, 0.52, 0, 0, 0.2))
  gun.add(bx(std('#33383c', { m: 0.3, r: 0.6 }), 0.05, 0.14, 0.1, 0, -0.1, 0.05))
  gun.add(bx(std('#4a3a2a', { r: 0.9 }), 0.06, 0.09, 0.2, 0, 0.02, -0.1))
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, 0, 0.48)
  gun.add(muzzle)
  arms[1].add(gun)
  // поза «оружие у бедра»: рука опущена вперёд, а не вытянута горизонтально —
  // горизонтальный хват в анимации читался как «рука-штанга»
  arms[1].rotation.x = -1.02
  arms[1].rotation.z = -0.08
  arms[0].rotation.z = 0.14
  arms[0].rotation.x = -0.25
  g.scale.setScalar(o.scale ?? 1)
  return { group: g, legs, arms, knees, head, eye, muzzle, height: 1.85 * (o.scale ?? 1), kind: 'humanoid', gun }
}
