import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Вызывать до размещения в мире. Неизменяемые части объединяем, экран оставляем живым. */
export function batchStaticAssembly(group: THREE.Group, keep: Set<THREE.Object3D> = new Set()) {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>()
  const parts: THREE.Mesh[] = []
  group.updateMatrixWorld(true)
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || keep.has(o)) return
    parts.push(o)
    const material = o.material as THREE.Material
    const list = buckets.get(material) ?? []
    buckets.set(material, list)
    const copy = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    list.push(copy.applyMatrix4(o.matrixWorld))
  })
  group.userData.parts = parts.map((p) => p.name)
  for (const part of parts) {
    part.removeFromParent()
    if (part.userData.ownedAssemblyGeometry) part.geometry.dispose()
  }
  for (const [material, list] of buckets) {
    const merged = mergeGeometries(list, false)
    list.forEach((g) => g.dispose())
    if (!merged) throw new Error('Несовместимая геометрия сборки')
    const mesh = new THREE.Mesh(merged, material)
    mesh.name = 'batched-parts'
    mesh.userData.ownedAssemblyGeometry = true
    mesh.castShadow = !material.userData.surfaceOverlay
    mesh.receiveShadow = true
    if (material.userData.surfaceOverlay) mesh.renderOrder = 1
    group.add(mesh)
  }
}

export function disposeAssembly(group: THREE.Object3D) {
  const disposed = new Set<THREE.BufferGeometry>()
  const disposedMaterials = new Set<THREE.Material>()
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.userData.ownedAssemblyGeometry && !disposed.has(o.geometry)) {
      disposed.add(o.geometry)
      o.geometry.dispose()
    }
    if (o instanceof THREE.Mesh) {
      for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
        if (material.userData.ownedAssemblyMaterial && !disposedMaterials.has(material)) {
          disposedMaterials.add(material)
          material.dispose()
        }
      }
    }
  })
}
