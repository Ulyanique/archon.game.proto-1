import * as THREE from 'three'

/** Привязка к текселям в плоскости света, а не к грубой мировой сетке 2×2 м.
 * Дальность вдоль луча сохраняется; проекция XY двигается только на целый тексель.
 *
 * Охват тени один (не CSM) на качество, но подобран под размер карты: раньше на всех
 * профилях стояло ±70 м, и поэтому medium (1024) давал тексель 13,7 см — тени под
 * предметами читались грязными пятнами, а ultra (4096) тратил 3,4 см текселя впустую
 * при том же охвате. Теперь полуохват растёт с картой (≈45/70/110 м), тексель при
 * этом монотонно мельче на старших профилях (8,8/6,8/5,4 см), а normalBias
 * масштабируется от текселя (см. Atmosphere.setShadow).
 */
const SHADOW_HALF_SPAN: Readonly<Record<number, number>> = { 1024: 45, 2048: 70, 4096: 110 }

/** Полуохват ортографической камеры тени для карты заданного размера, метры. */
export function shadowHalfSpanForSize(mapSize: number): number {
  const known = SHADOW_HALF_SPAN[mapSize]
  if (known) return known
  return Math.max(24, Math.min(160, Math.max(1, mapSize) * 0.034))
}

/** Размер одного текселя тени в метрах для карты заданного размера. */
export function shadowTexelMeters(mapSize: number): number {
  return (shadowHalfSpanForSize(mapSize) * 2) / Math.max(1, mapSize)
}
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
