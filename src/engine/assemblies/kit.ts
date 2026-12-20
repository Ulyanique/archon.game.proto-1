import * as THREE from 'three'
import type { KitKind } from '../kit-contract'
import { mat } from '../materials'
import { buildKit } from './kit-dispatch'
import { Parts } from './parts'
import { templates } from './resources'

/** Разделяем неизменяемые геометрии/материалы; каждый вызов возвращает свою иерархию. */
export function kitMesh(kind: KitKind, variant = 0): THREE.Group {
  variant = Math.abs(Math.floor(variant)) % 4
  const key = `${kind}:${variant}`
  if (templates.has(key)) return templates.get(key)!.clone(true)
  const p = new Parts(),
    wood = mat('wood'),
    dark = mat('dark')
  buildKit({ p, wood, dark, variant, kind })
  p.g.name = `kit:${kind}`
  templates.set(key, p.g)
  return p.g.clone(true)
}
