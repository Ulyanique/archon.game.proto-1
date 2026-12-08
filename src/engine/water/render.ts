import * as THREE from 'three'
import type { Chunk } from '../world/chunk'
import { waterGeometry } from './geometry'

const time = { value: 0 }
let material: THREE.MeshStandardMaterial | undefined
export function waterMaterial() {
  if (material) return material
  material = new THREE.MeshStandardMaterial({
    color: '#3d6f67',
    vertexColors: true,
    roughness: 0.22,
    metalness: 0,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  material.name = 'water:shared'
  // Normal ripples only. Physics and visible mean surface have exactly the same height.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = time
    shader.vertexShader =
      'varying vec3 vWaterWorld;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWaterWorld=(modelMatrix*vec4(position,1.0)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 vWaterWorld;\nuniform float waterTime;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      normal=normalize(normal+vec3(sin(vWaterWorld.x*.7+waterTime*.8)*.09,0.,cos(vWaterWorld.z*.9+waterTime*.6)*.07));`,
      )
  }
  material.customProgramCacheKey = () => 'water-normal-ripples-v1'
  return material
}
export function buildWater(c: Chunk) {
  const d = waterGeometry(c.cx * 64, c.cz * 64)
  if (!d) return
  const g = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(d.positions, 3))
    .setAttribute('color', new THREE.BufferAttribute(d.colors, 3))
  g.computeVertexNormals()
  const mesh = new THREE.Mesh(g, waterMaterial())
  mesh.name = 'water:surface'
  mesh.receiveShadow = true
  mesh.renderOrder = 2
  c.group.add(mesh)
  c.geos.push(g)
}
export function animateWater(seconds: number) {
  time.value = seconds
}
