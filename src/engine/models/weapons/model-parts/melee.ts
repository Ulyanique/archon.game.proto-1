import * as THREE from 'three'
import { loft } from '../../loft'
import { sideProfile, turned } from '../profile'
import type { WeaponModelContext } from './context'

/** Ось зажатого в кулаке предмета: та же, что у пистолетной рукояти. */
const FIST = new THREE.Vector3(0, -0.1, 0.031)

export function buildMelee(ctx: WeaponModelContext) {
  const { w, add, muzzle, steel, dark } = ctx
  if (w.id === 'fists') {
    // Кожаная накладка на костяшках: кулак закрыт, но оружия в нём нет.
    for (const [x, y, z] of [[0.055, 0, 0], [-0.335, -0.025, 0.05]] as const) add(sideProfile(dark, [[-0.024 - z, -0.052 + y, 0.006], [0.004 - z, -0.052 + y, 0.006], [0.006 - z, -0.128 + y, 0.006], [-0.022 - z, -0.128 + y, 0.006]], 0.006, { x, bevel: 0.0025 }))
    muzzle.position.set(0, 0, -0.12)
    return
  }
  // Гранёный прут с загнутым раздвоенным концом стоит в кулаке и наклонён вперёд-влево.
  const bar = new THREE.Group(), place = (mesh: THREE.Mesh) => { bar.add(mesh); return mesh }
  const hex = (angle: number) => 1 / Math.cos((((angle % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6), at = (y: number, z: number, a = 0.0125, b = a) => ({ x: 0, y, z, a, b, shape: hex })
  const knots = [at(-0.235, 0.022, 0.017, 0.0035), at(-0.215, 0.012, 0.0155, 0.007), at(-0.185, 0.003), at(-0.14, 0), at(0.1, 0), at(0.27, 0), at(0.315, -0.006), at(0.345, -0.028), at(0.352, -0.058), at(0.34, -0.088, 0.014, 0.0105), at(0.318, -0.112, 0.0175, 0.007), at(0.296, -0.128, 0.0195, 0.0032)]
  // Изгиб гладкий: путь между узлами — сплайн, сечение — прямая доля между соседними узлами.
  const path = new THREE.CatmullRomCurve3(knots.map(({ y, z }) => new THREE.Vector3(0, y, z)), false, 'centripetal'), last = knots.length - 1
  place(new THREE.Mesh(loft(Array.from({ length: 45 }, (_, i) => { const t = (i / 44) * last, k = Math.min(last - 1, Math.floor(t)), { y, z } = path.getPoint(i / 44), from = knots[k]!, to = knots[k + 1]!; return at(y, z, from.a + (to.a - from.a) * (t - k), from.b + (to.b - from.b) * (t - k)) }), { sides: 12 }), steel))
  // Обмотка под ладонь.
  const wrap = Array.from({ length: 23 }, (_, i) => ({ x: 0, y: -0.09 + i * 0.0078, z: 0, a: 0.0175 + (i % 2) * 0.0013, b: 0.0265 + (i % 2) * 0.0013 }))
  place(new THREE.Mesh(loft(wrap, { sides: 14 }), dark))
  bar.rotation.set(-0.42, 0, 0.16)
  bar.position.copy(FIST)
  bar.updateMatrixWorld(true)
  for (const mesh of [...bar.children] as THREE.Mesh[]) { mesh.geometry.applyMatrix4(mesh.matrixWorld); add(mesh) }
  muzzle.position.set(0, 0, -0.6)
}

/** Граната: рубчатое тело, запал со скобой и кольцо чеки. */
export function buildThrow(ctx: WeaponModelContext) {
  const { add, body, dark, steel, muzzle } = ctx
  const ribs = Array.from({ length: 17 }, (_, i) => { const t = i / 16, swell = Math.sqrt(Math.max(0.12, 1 - (t * 2 - 1) ** 4)); return { x: 0, y: -0.165 + t * 0.125, z: 0.03, a: 0.0255 * swell * (i % 3 === 0 ? 0.92 : 1), b: 0.0375 * swell * (i % 3 === 0 ? 0.92 : 1) } })
  add(new THREE.Mesh(loft(ribs, { sides: 18 }), body))
  const neck = add(turned(steel, [[0, 0], [0, 0.0135], [-0.014, 0.0135], [-0.016, 0.0105], [-0.034, 0.0105], [-0.036, 0.0075], [-0.042, 0]], 0, 0, 14))
  neck.geometry.rotateX(Math.PI / 2)
  neck.position.set(0, -0.044, 0.03)
  add(sideProfile(dark, [[-0.045, -0.008, 0.003], [-0.02, -0.003, 0.004], [0.012, -0.012, 0.006], [0.0165, -0.09, 0.01], [0.0125, -0.09, 0.003], [0.006, -0.018, 0.006], [-0.02, -0.0095, 0.003], [-0.045, -0.013, 0.003]], 0.013, { bevel: 0.0012 }))
  const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.0014, 6, 20), steel))
  ring.position.set(-0.024, -0.024, 0.036)
  ring.rotation.y = 1.1
  muzzle.position.set(0, 0, -0.1)
}
