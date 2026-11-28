import * as THREE from 'three'

/** Привязка к текселям в плоскости света, а не к грубой мировой сетке 2×2 м.
 * Дальность вдоль луча сохраняется; проекция XY двигается только на целый тексель.
 * Не CSM: прежний единственный охват 140×140 м и размер shadow map сохранены.
 */
export function shadowAnchor(position: THREE.Vector3, lightOffset: THREE.Vector3, mapSize: number, halfSpan: number, out: THREE.Vector3) {
  const direction = lightOffset.clone().normalize()
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), direction).normalize()
  if (right.lengthSq() < .001) right.set(1, 0, 0)
  const up = new THREE.Vector3().crossVectors(direction, right).normalize()
  const texel = halfSpan * 2 / Math.max(1, mapSize)
  const ground = new THREE.Vector3(position.x, 0, position.z)
  const x = Math.round(ground.dot(right) / texel) * texel
  const y = Math.round(ground.dot(up) / texel) * texel
  return out.copy(right).multiplyScalar(x).addScaledVector(up, y).addScaledVector(direction, ground.dot(direction))
}
