import * as THREE from 'three'
import { mat } from '../materials'
import { setupCsmMaterial } from '../shadow-csm'
import type { MineMaterial } from './geometry'

/** World-space bedding survives chunk seams. Scallops are dissolution relief, not
 * random metallic noise; cut faces have tighter fracture lines and muted drill scars.
 * Procedural interpretation, not photogrammetry or a geological fluid simulation. */
function carbonate(cut: boolean) {
  const m = (mat('rock') as THREE.MeshStandardMaterial).clone()
  m.name = cut ? 'mine:cut-carbonate' : 'mine:karst-carbonate'
  m.color.set(cut ? '#c7bba4' : '#dfd1b5')
  m.vertexColors = true
  m.roughness = cut ? 0.91 : 0.83
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vMineWorld;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvMineWorld=(modelMatrix*vec4(transformed,1.0)).xyz;',
    )
    shader.fragmentShader = 'varying vec3 vMineWorld;\n' + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 p=vMineWorld;
      float bed=p.y*.78+p.x*.025+sin(p.z*.045)*.16+sin(p.x*.28+p.z*.19)*.11;
      float seam=1.0-smoothstep(.012,.045,abs(fract(bed)-.5));
      float joint=1.0-smoothstep(.008,.025,abs(fract(p.z*.17+p.x*.11+p.y*.03+sin(p.y*1.7+p.x*.3)*.12)-.5));
      float scallop=sin(p.y*4.3+sin(p.z*3.1+p.x*.4))*sin(p.z*2.8+p.x*.7);
      float scar=pow(max(0.0,cos(p.y*10.5+p.z*.5)),28.0);
      float relief=${cut ? '.025*scallop-.055*scar' : '.10*scallop'};
      diffuseColor.rgb*=vec3(1.0-seam*.24-joint*.10+relief);
    `,
    )
  }
  m.customProgramCacheKey = () => (cut ? 'mine-cut-v1' : 'mine-karst-v1')
  setupCsmMaterial(m)
  return m
}
let cache: Record<MineMaterial, THREE.MeshStandardMaterial> | undefined
export function mineMaterials() {
  if (cache) return cache
  const ore = carbonate(true)
  ore.name = 'mine:zinc-face'
  ore.color.set('#777768')
  ore.metalness = 0.08
  cache = {
    limestone: carbonate(false),
    cutrock: carbonate(true),
    ore,
    // The exact surface dust texture/UV scale at the portal removes the artificial
    // material rectangle; vertex colours grade towards local gravel deeper inside.
    floor: mat('ground') as THREE.MeshStandardMaterial,
    steel: new THREE.MeshStandardMaterial({ color: '#6f6655', metalness: 0.65, roughness: 0.75 }),
    duct: new THREE.MeshStandardMaterial({ color: '#a39369', roughness: 0.86 }),
    cable: new THREE.MeshStandardMaterial({ color: '#211e1c', roughness: 0.9 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#b0a998', roughness: 0.65, emissiveIntensity: 0 }),
    faceLamp: new THREE.MeshStandardMaterial({ color: '#fff1cc', emissive: '#ffdc99', emissiveIntensity: 0 }),
    // Painted wayfinding is passive and must be revealed by a torch, not an eternal lamp.
    wayfinding: new THREE.MeshStandardMaterial({ color: '#a0cf9b', roughness: 0.8, side: THREE.DoubleSide }),
  }
  return cache
}
export function updateMineLampMaterial(enabled: boolean) {
  if (cache) cache.faceLamp.emissiveIntensity = enabled ? 2.1 : 0
}
