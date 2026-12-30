import * as THREE from 'three'
import type { Prop } from '../../ctx'
import { X } from '../../ctx'
import { barrelMesh, crateMesh, pickupMesh, std } from '../../models'
import { hash2 } from '../../noise'
import { RAPIER } from '../../physics'
import { crateDurability } from './durability'

export function spawnProp(
  id: string,
  type: string,
  kind: string,
  x: number,
  y: number,
  z: number,
  size: number,
  key?: string,
  opts: any = {},
): Prop | null {
  const mod = X.propMods[id]
  if (mod) {
    if (mod[1] < -5000) return null
    x = mod[0]
    y = mod[1]
    z = mod[2]
  }
  let desc: RAPIER.ColliderDesc,
    mesh: THREE.Object3D,
    explosive = false,
    destructible = false,
    hp = 9999
  if (type === 'crate') {
    const crateHp = crateDurability(kind, size)
    destructible = crateHp !== null
    if (crateHp !== null) hp = crateHp
    desc = RAPIER.ColliderDesc.cuboid(0.5 * size, 0.5 * size, 0.5 * size).setDensity(110)
    mesh = crateMesh(size, kind)
    // A spawned physical crate owns its outer boxGeo. Cached routine-cargo
    // templates use the same model factory but retain their geometry ownership.
    mesh.userData.ownedAssemblyGeometry = true
  } else if (type === 'barrel') {
    explosive = kind === 'fuel' || (kind !== 'rad' && hash2(Math.floor(x), Math.floor(z), 3) < 0.28)
    const k = explosive ? 'fuel' : kind
    desc = RAPIER.ColliderDesc.cylinder(0.45 * size, 0.3 * size).setDensity(220)
    mesh = barrelMesh(k)
    mesh.scale.multiplyScalar(size)
    if (explosive) hp = 45
  } else if (type === 'grenade') {
    desc = RAPIER.ColliderDesc.ball(0.07).setDensity(5000).setRestitution(0.45)
    mesh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), std('#3b4a2c', { m: 0.5 }))
    mesh.userData.ownedAssemblyGeometry = true
  } else if (type === 'item') {
    desc = RAPIER.ColliderDesc.cuboid(0.15, 0.1, 0.11).setDensity(300).setRestitution(0.1)
    mesh = pickupMesh(opts.cat ?? 'component')
  } else return null
  desc.setFriction(0.75).setRestitution(type === 'grenade' ? 0.45 : 0.12)
  // CCD у всех метаемых тел, не только гранат: бочку или ящик, отброшенные взрывом,
  // Rapier иначе на одном шаге 60 Гц проводит сквозь тонкие стены и полы.
  // У спящих и медленных тел CCD не включается и не стоит ничего.
  const { rb, col } = X.phys.dynamicBody(x, y, z, desc, { kind: 'prop' }, { ccd: true, ld: 0.05, ad: 0.5 })
  mesh.position.set(x, y, z)
  X.scene.add(mesh)
  const p: Prop = {
    id,
    kind: type === 'barrel' && explosive ? 'barrel_fuel' : type,
    mesh,
    body: rb,
    col,
    mass: rb.mass(),
    hp,
    destructible,
    chunk: key,
    explosive,
    born: X.now,
    home: [x, y, z],
    prevP: new THREE.Vector3(x, y, z),
    curP: new THREE.Vector3(x, y, z),
    prevQ: new THREE.Quaternion(),
    curQ: new THREE.Quaternion(),
  }
  X.phys.owners.set(col.handle, { kind: 'prop', ref: p })
  X.props.push(p)
  return p
}
