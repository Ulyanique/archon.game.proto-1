import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Сливаем статичные детали по материалу, не меняя положение кисти как целого.
 *  Насечки и фаланги не должны стоить отдельного draw call каждая. */
export function batchWeaponParts(g: THREE.Group) {
  g.updateMatrixWorld(true)
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>()
  for (const o of [...g.children]) {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) continue
    let geo = o.geometry.clone().applyMatrix4(o.matrix)
    if (geo.index) {
      const flat = geo.toNonIndexed()
      geo.dispose()
      geo = flat
    }
    // ExtrudeGeometry имеет UV и normals, как и box/capsule; группы материалов не нужны.
    geo.clearGroups()
    const list = batches.get(o.material) ?? []
    list.push(geo)
    batches.set(o.material, list)
    g.remove(o)
  }
  for (const [material, pieces] of batches) {
    const geo = mergeGeometries(pieces, false)
    for (const p of pieces) p.dispose()
    if (!geo) throw new Error('Несовместимая геометрия оружия')
    geo.userData.weaponOwned = true
    const mesh = new THREE.Mesh(geo, material)
    mesh.castShadow = false
    g.add(mesh)
  }
}

/** Освобождаем только личные буферы модели: общая палитра и примитивы живут дальше. */
export function disposeWeaponModel(group: THREE.Object3D) {
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry.userData.weaponOwned) o.geometry.dispose()
  })
}
