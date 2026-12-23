import { buildDefault } from './model-parts/default'
import { buildEnergy } from './model-parts/energy'
import { buildMelee } from './model-parts/melee'
import { buildPistol } from './model-parts/pistol'
import { buildShotgun } from './model-parts/shotgun'
import { buildSniper } from './model-parts/sniper'
import { buildThrow } from './model-parts/throw'
import * as THREE from 'three'
import type { WeaponDef } from '../../../game/data'
import { std } from '../primitives'
import { batchWeaponParts } from './batching'
import { addWeaponWear } from './wear'
import { hand } from './hand'

export function weaponModel(w: WeaponDef): { group: THREE.Group; muzzle: THREE.Object3D; hands: THREE.Object3D } {
  // Параметры подобраны под «оружейный» свет в player.ts: высокий metalness в тёмной сцене
  // превращал оружие в чёрный силуэт, поэтому металл ниже, шероховатость выше.
  const g = new THREE.Group()
  g.name = w.id
  const body = std(w.color, { r: 0.62, m: 0.35 }),
    dark = std('#22262a', { r: 0.7, m: 0.25 })
  const steel = std('#4a5054', { r: 0.45, m: 0.65 }),
    wood = std('#5a4230', { r: 0.85, m: 0.02 })
  const skin = std('#7d5f47', { r: 0.9 }),
    glove = std('#2b2822', { r: 0.92 }) // кожа темнее: не читается как белая перчатка
  const muzzle = new THREE.Object3D()
  const hands = new THREE.Group()
  const add = (o: THREE.Mesh) => {
    o.castShadow = false
    g.add(o)
    return o
  }
  switch (w.type) {
    case 'melee':
      buildMelee({ w, g, body, dark, steel, wood, skin, add, muzzle })
      break
    case 'throw':
      buildThrow({ w, g, body, dark, steel, wood, skin, add, muzzle })
      break
    case 'pistol':
      buildPistol({ w, g, body, dark, steel, wood, skin, add, muzzle })
      break
    case 'energy':
      buildEnergy({ w, g, body, dark, steel, wood, skin, add, muzzle })
      break
    case 'shotgun':
      buildShotgun({ w, g, body, dark, steel, wood, skin, add, muzzle })
      break
    case 'sniper':
      buildSniper({ w, g, body, dark, steel, wood, skin, add, muzzle })
      break
    default:
      buildDefault({ w, g, body, dark, steel, wood, skin, add, muzzle })
      break
  }
  addWeaponWear(w, steel, add)
  batchWeaponParts(g)
  g.add(muzzle)
  // руки: правая на рукояти, левая — поддержка длинного оружия
  const r = hand(skin, glove, { side: 1 })
  // Ладонь у правой щёчки рукояти, фаланги огибают её спереди.
  r.name = 'right-hand'
  const stockGrip = w.type === 'shotgun' || w.type === 'sniper'
  r.position.set(0.038, stockGrip ? -0.09 : -0.108, stockGrip ? 0.13 : 0.035)
  r.rotation.set(0.08, 0.1, -0.05)
  hands.add(r)
  if (w.type === 'shotgun' || w.type === 'sniper' || w.type === 'auto' || w.type === 'rifle') {
    const l = hand(skin, glove, { side: -1 })
    l.name = 'left-hand'
    const supportZ = w.type === 'shotgun' ? -0.56 : w.type === 'sniper' ? -0.47 : -w.len * 0.66
    l.position.set(-0.037, -0.075, supportZ)
    l.rotation.set(0.16, -0.3, -0.14)
    l.scale.setScalar(0.92)
    hands.add(l)
  }
  g.add(hands)
  return { group: g, muzzle, hands }
}
