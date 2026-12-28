import { buildEnergy } from './model-parts/energy'
import { buildMelee, buildThrow } from './model-parts/melee'
import { buildPistol } from './model-parts/pistol'
import { buildRifle } from './model-parts/rifle'
import { buildShotgun } from './model-parts/shotgun'
import { buildSniper } from './model-parts/sniper'
import { buildSmg } from './model-parts/smg'
import * as THREE from 'three'
import type { WeaponDef } from '../../../game/data'
import { batchWeaponParts } from './batching'
import { addWeaponWear } from './wear'
import { hand } from './hand'
import { held } from './held'

/** Само оружие без рук: его же носят жители и враги. Меши слиты по материалам. */
export function weaponBody(w: WeaponDef): { group: THREE.Group; muzzle: THREE.Object3D } {
  // Оружие рисуется в своём свете (view-model/lighting.ts): металл может быть металлом, силуэт не проваливается.
  const g = new THREE.Group()
  g.name = w.id
  const body = held('polymer', w.color, 0.58, 0.18),
    dark = held('polymer', '#25282b', 0.66, 0.12)
  const steel = held('steel', '#565c60', 0.36, 0.78),
    wood = held('wood', '#6a5340', 0.58)
  const muzzle = new THREE.Object3D()
  const add = (o: THREE.Mesh) => {
    o.castShadow = false
    g.add(o)
    return o
  }
  switch (w.type) {
    case 'melee':
      buildMelee({ w, g, body, dark, steel, wood, add, muzzle })
      break
    case 'throw':
      buildThrow({ w, g, body, dark, steel, wood, add, muzzle })
      break
    case 'pistol':
      buildPistol({ w, g, body, dark, steel, wood, add, muzzle })
      break
    case 'energy':
      buildEnergy({ w, g, body, dark, steel, wood, add, muzzle })
      break
    case 'shotgun':
      buildShotgun({ w, g, body, dark, steel, wood, add, muzzle })
      break
    case 'sniper':
      buildSniper({ w, g, body, dark, steel, wood, add, muzzle })
      break
    case 'auto':
      buildSmg({ w, g, body, dark, steel, wood, add, muzzle })
      break
    case 'rifle':
      buildRifle({ w, g, body, dark, steel, wood, add, muzzle })
      break
  }
  addWeaponWear(w, steel, add)
  batchWeaponParts(g)
  g.add(muzzle)
  return { group: g, muzzle }
}

export function weaponModel(w: WeaponDef): { group: THREE.Group; muzzle: THREE.Object3D; hands: THREE.Object3D } {
  const { group: g, muzzle } = weaponBody(w), hands = new THREE.Group()
  // руки: правая на рукояти, левая — поддержка длинного оружия
  const r = hand(w.type === 'melee' || w.type === 'throw' ? 'fist' : 'grip')
  r.name = 'right-hand'
  r.position.set(0.038, -0.108, 0.035)
  hands.add(r)
  if (w.id === 'fists') {
    // Левый кулак — та же кисть в зеркале: отражение оставлено узлу, чтобы не выворачивать грани.
    const l = hand('fist')
    l.name = 'left-hand'
    l.scale.x = -1
    l.position.set(-0.318, -0.133, 0.085)
    hands.add(l)
  }
  if (w.type === 'shotgun' || w.type === 'sniper' || w.type === 'auto' || w.type === 'rifle') {
    const l = hand('support')
    l.name = 'left-hand'
    const supportZ = w.type === 'shotgun' ? -0.43 : w.type === 'sniper' ? -0.36 : -w.len * 0.66
    // Начало кисти — середина низа цевья.
    l.position.set(0, -0.045, supportZ)
    hands.add(l)
  }
  g.add(hands)
  return { group: g, muzzle, hands }
}
