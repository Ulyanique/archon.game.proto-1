import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Вершина контура: координаты и радиус скругления угла. */
export type Corner = readonly [x: number, y: number, radius?: number]

function trace<T extends THREE.Path>(path: T, corners: readonly Corner[]): T {
  const count = corners.length, at = (i: number) => new THREE.Vector2(corners[(i + count) % count]![0], corners[(i + count) % count]![1])
  for (let i = 0; i < count; i++) {
    const here = at(i), back = at(i - 1).sub(here), next = at(i + 1).sub(here), radius = Math.min(corners[i]![2] ?? 0, back.length() * 0.49, next.length() * 0.49)
    const from = here.clone().addScaledVector(back.normalize(), radius), to = here.clone().addScaledVector(next.normalize(), radius)
    if (i) path.lineTo(from.x, from.y)
    else path.moveTo(from.x, from.y)
    if (radius > 0) path.quadraticCurveTo(here.x, here.y, to.x, to.y)
  }
  path.closePath()
  return path
}
function extrude(corners: readonly Corner[], depth: number, bevel: number, holes: readonly (readonly Corner[])[]) {
  const shape = trace(new THREE.Shape(), corners)
  for (const hole of holes) shape.holes.push(trace(new THREE.Path(), hole))
  const solid = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: bevel > 0.0025 ? 2 : 1, steps: 1, curveSegments: 3 }).translate(0, 0, bevel)
  const smooth = toCreasedNormals(solid, 0.62)
  if (smooth !== solid) solid.dispose()
  return smooth
}
/** Деталь по виду сбоку: контур в осях «вперёд, вверх», толщина — поперёк ствола. */
export function sideProfile(material: THREE.Material, corners: readonly Corner[], width: number, { x = 0, bevel = 0.003, holes = [] }: { x?: number; bevel?: number; holes?: readonly (readonly Corner[])[] } = {}) {
  return new THREE.Mesh(extrude(corners, width, bevel, holes).rotateY(Math.PI / 2).translate(x - width / 2, 0, 0), material)
}
/** Деталь по поперечному сечению: контур в осях «вправо, вверх», тянется вдоль ствола от `back` до `front`. */
export function barProfile(material: THREE.Material, corners: readonly Corner[], back: number, front: number, bevel = 0.002) {
  return new THREE.Mesh(extrude(corners, back - front, bevel, []).translate(0, 0, front), material)
}
/** Труба вдоль ствола по радиусам: пары «z, радиус» от казны к дулу. */
export function turned(material: THREE.Material, steps: readonly (readonly [z: number, radius: number])[], y = 0, x = 0, sides = 18) {
  const lathe = new THREE.LatheGeometry(steps.map(([z, radius]) => new THREE.Vector2(radius, -z)), sides).rotateX(-Math.PI / 2).translate(x, y, 0), smooth = toCreasedNormals(lathe, 0.62)
  if (smooth !== lathe) lathe.dispose()
  return new THREE.Mesh(smooth, material)
}
/** Штифт или винт поперёк оружия. */
export function pin(material: THREE.Material, radius: number, width: number, y: number, z: number, x = 0) {
  return new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 10).rotateZ(Math.PI / 2).translate(x, y, z), material)
}
