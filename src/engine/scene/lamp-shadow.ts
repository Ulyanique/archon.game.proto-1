import type * as THREE from 'three'

/**
 * Тени ламп хранят перспективную глубину: запас здесь — доли сантиметра у лампы и сантиметры вдали.
 * Прежние −0.002 на четырёх метрах давали полуметровую щель, и свет проходил под стенами.
 */
export function tuneLampShadow({ shadow }: THREE.PointLight | THREE.SpotLight, size = 512) {
  shadow.mapSize.set(size, size)
  shadow.camera.near = 0.08
  shadow.bias = -0.00006
  shadow.normalBias = 0.025
}
