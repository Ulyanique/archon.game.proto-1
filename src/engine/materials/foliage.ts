import * as THREE from 'three'
import { setupCsmMaterial } from '../shadow-csm'
import { grassTex } from './grass'

/**
 * Трава и кусты освещаются как земля под ними: нормаль плоскости смотрит вверх с обеих сторон.
 * Раньше материал был без света, и ночью пучки светились жёлтым.
 */
export function foliageMaterial(color: THREE.ColorRepresentation) {
  const material = new THREE.MeshStandardMaterial({ map: grassTex(), color, roughness: 1, metalness: 0, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })
  material.name = 'foliage'
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal = normalize(mix(normal * .35, (viewMatrix * vec4(0., 1., 0., 0.)).xyz, .8));',
    )
  }
  material.customProgramCacheKey = () => 'foliage-v1'
  setupCsmMaterial(material)
  return material
}
