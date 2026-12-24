import * as THREE from 'three'
import type { Atmosphere } from '../world/atmosphere'

const DUST = new THREE.Color('#b8864f'), HOT = new THREE.Color('#8f9a4c'), tint = new THREE.Color()
const base = new WeakMap<Atmosphere, number>()
/** Цвет пыли при нынешнем свете: ночью буря тёмная, днём рыжая. */
export function dustColor(atmosphere: Atmosphere, hot: boolean, out: THREE.Color) {
  const { r, g, b } = atmosphere.uniforms.hor.value
  return out.copy(hot ? HOT : DUST).multiplyScalar(Math.max(0.012, (r * 0.3 + g * 0.59 + b * 0.11) * 1.5))
}
/** Перед обычным расчётом атмосферы: он сглаживает плотность тумана и не должен видеть прибавку бури. */
export function clearStormView(atmosphere: Atmosphere) {
  const density = base.get(atmosphere)
  if (density === undefined) return
  atmosphere.fog.density = density
  base.delete(atmosphere)
}
/** Мгла поверх обычной атмосферы: в сильную бурю видно метров на шестьдесят. */
export function stormView(atmosphere: Atmosphere, force: number, hot: boolean) {
  if (force <= 0.001) return
  base.set(atmosphere, atmosphere.fog.density)
  dustColor(atmosphere, hot, tint)
  const veil = 1 - (1 - force) ** 2
  atmosphere.fog.color.lerp(tint, veil)
  atmosphere.fogCol.copy(atmosphere.fog.color)
  atmosphere.fog.density += 0.024 * force * force
  atmosphere.uniforms.top.value.lerp(tint, veil * 0.94)
  atmosphere.uniforms.hor.value.lerp(tint, veil)
  atmosphere.uniforms.sunCol.value.multiplyScalar(1 - veil * 0.9)
  atmosphere.sun.intensity *= 1 - veil * 0.72
  ;(atmosphere.clouds.material as THREE.MeshBasicMaterial).opacity *= 1 - veil
  ;(atmosphere.stars.material as THREE.PointsMaterial).opacity *= 1 - veil
}
