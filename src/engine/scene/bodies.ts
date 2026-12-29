import * as THREE from 'three'
import { RAPIER, type Physics } from '../physics'
import type { FootstepSurface } from '../surfaces'
import type { ObjectView } from './view'
import type { SceneObject } from './types'

const tmpScale = new THREE.Vector3(), tmpPosition = new THREE.Vector3(), tmpRotation = new THREE.Quaternion()
export interface SceneBody { body: RAPIER.RigidBody | null; colliders: RAPIER.Collider[]; view: ObjectView }

/** Звук шагов следует из материала объекта. */
export function surfaceOf(object: SceneObject): FootstepSurface {
  const id = object.slots?.[0] ?? ''
  if (/plank|wood|дерев|доск/i.test(id)) return 'wood'
  if (/metal|rust|tread|corrugated|steel|металл/i.test(id)) return 'metal'
  if (/sand|soil|terrain|ground|песок/i.test(id)) return 'dust'
  return 'concrete'
}

/** Треугольники объекта в его системе координат с учётом масштаба: физика совпадает с видимой формой. */
export function collisionMesh(view: ObjectView): { vertices: Float32Array; indices: Uint32Array } | null {
  view.root.updateWorldMatrix(true, true)
  view.root.matrixWorld.decompose(tmpPosition, tmpRotation, tmpScale)
  const inverse = new THREE.Matrix4().compose(tmpPosition, tmpRotation, new THREE.Vector3(1, 1, 1)).invert()
  const vertices: number[] = [], indices: number[] = [], point = new THREE.Vector3(), matrix = new THREE.Matrix4()
  const visit = (node: THREE.Object3D) => {
    // LOD: в коллайдер идёт только полный уровень 0, упрощённые — нет.
    if (node instanceof THREE.LOD) {
      const level0 = node.levels[0]?.object
      if (level0) visit(level0)
      return
    }
    if (node instanceof THREE.Mesh) {
      const position = node.geometry.getAttribute('position'), index = node.geometry.index, base = vertices.length / 3
      if (!position) return
      matrix.multiplyMatrices(inverse, node.matrixWorld)
      const flip = matrix.determinant() < 0
      for (let i = 0; i < position.count; i++) { point.fromBufferAttribute(position, i).applyMatrix4(matrix); vertices.push(point.x, point.y, point.z) }
      const count = index ? index.count : position.count
      for (let i = 0; i + 2 < count; i += 3) { const [a, b, c] = [0, 1, 2].map((offset) => base + (index ? index.getX(i + offset) : i + offset)); indices.push(a, flip ? c : b, flip ? b : c) }
      return
    }
    for (const child of node.children) visit(child)
  }
  const source = view.model ?? view.mesh
  if (source) visit(source)
  return indices.length ? { vertices: Float32Array.from(vertices), indices: Uint32Array.from(indices) } : null
}

/** Статичное тело — точная сетка; подвижное — кинематическая сетка; физическое — выпуклая оболочка с массой. */
export function createBody(physics: Physics, view: ObjectView, moving: boolean): SceneBody | null {
  const object = view.source
  const kind = object.body ?? 'static'
  if (kind === 'none' || object.hidden) return null
  const shape = collisionMesh(view)
  if (!shape) return null
  const owner = { kind: kind === 'dynamic' ? ('prop' as const) : ('static' as const), surface: surfaceOf(object), ref: { scene: true, kind: 'scene', id: object.id } }
  view.root.matrixWorld.decompose(tmpPosition, tmpRotation, tmpScale)
  const describe = (body: RAPIER.RigidBodyDesc) => physics.world.createRigidBody(body.setTranslation(tmpPosition.x, tmpPosition.y, tmpPosition.z).setRotation(tmpRotation))
  if (kind === 'dynamic') {
    const hull = RAPIER.ColliderDesc.convexHull(shape.vertices)
    if (!hull) return null
    const body = describe(RAPIER.RigidBodyDesc.dynamic().setLinearDamping(0.08).setAngularDamping(0.3).setCcdEnabled(true))
    const collider = physics.world.createCollider(hull.setMass(object.mass ?? 10).setFriction(0.7).setRestitution(0.08), body)
    physics.own(collider, owner)
    return { body, colliders: [collider], view }
  }
  const body = describe(moving ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.fixed())
  const collider = physics.world.createCollider(RAPIER.ColliderDesc.trimesh(shape.vertices, shape.indices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0.85), body)
  physics.own(collider, owner)
  return { body, colliders: [collider], view }
}
