import * as THREE from 'three'
import { boxGeo } from '../../materials'
import { _m } from '../streaming-resources'
import type { StaticBuildContext } from './context'

export function buildPole(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx

  // Коническая металлическая опора и бетонный воротник основания
  const pole = new THREE.CylinderGeometry(0.18, 0.32, 9.5, 10)
  _m.makeTranslation(lx, s.y + 4.75, lz)
  pole.applyMatrix4(_m)
  push('metal', pole)

  const base = new THREE.CylinderGeometry(0.4, 0.48, 0.55, 10)
  _m.makeTranslation(lx, s.y + 0.275, lz)
  base.applyMatrix4(_m)
  push('concrete', base)

  // Верхняя траверса и изоляторы на концах
  const arm = boxGeo(4.2, 0.18, 0.22)
  _m.makeTranslation(lx, s.y + 8.6, lz)
  arm.applyMatrix4(_m)
  push('metal', arm)

  for (const side of [-1, 1]) {
    const brace = boxGeo(0.1, 1.15, 0.1)
    _m.makeRotationZ(side * 0.78)
    _m.setPosition(lx + side * 0.55, s.y + 8.18, lz)
    brace.applyMatrix4(_m)
    push('metal', brace)

    const insulator = new THREE.CylinderGeometry(0.08, 0.11, 0.26, 8)
    _m.makeTranslation(lx + side * 1.9, s.y + 8.82, lz)
    insulator.applyMatrix4(_m)
    push('dark', insulator)
  }
}
