import * as THREE from 'three'
import { boxGeo } from '../../materials'
import { _m } from '../streaming-resources'
import type { StaticBuildContext } from './context'

export function buildTurretpad(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx

  // Бетонное основание
  const base = boxGeo(1.5, 0.35, 1.5)
  _m.makeTranslation(lx, s.y + 0.175, lz)
  base.applyMatrix4(_m)
  push('concrete', base)

  // Восьмигранная броневая тумба
  const plinth = new THREE.CylinderGeometry(0.55, 0.72, 0.72, 8)
  _m.makeTranslation(lx, s.y + 0.71, lz)
  plinth.applyMatrix4(_m)
  push('dark', plinth)

  // Поворотное кольцо турели
  const ring = new THREE.CylinderGeometry(0.48, 0.52, 0.14, 12)
  _m.makeTranslation(lx, s.y + 1.14, lz)
  ring.applyMatrix4(_m)
  push('metal', ring)
}
