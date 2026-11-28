import * as THREE from 'three'
import type { FurnitureMeshContext } from './context'
export function buildBarrelfire(ctx: FurnitureMeshContext) {
  const { rust, g, steel, markLight } = ctx

  // только сама бочка: пламя, искры и мерцающий свет собираются в World (updateFires)
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.9, 14), rust)
  shell.position.set(0, 0.45, 0)
  g.add(shell)

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 14), steel)
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.9
  g.add(rim)

  const l = new THREE.PointLight(0xff9a4a, 14, 7, 2)
  l.position.set(0, 1.2, 0)
  markLight(l, 'fire')
}
