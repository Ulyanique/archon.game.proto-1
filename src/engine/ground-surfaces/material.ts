import { groundBumpPixels } from './bump'
import * as THREE from 'three'
import { groundLayerPixels } from './layers'
import { groundMaskPixels } from './mask'
import { setupCsmMaterial } from '../shadow-csm'
import { GROUND_KEY, groundDetail } from '../shaders/ground-detail'

export function texture(data: Uint8Array, size: number, color: boolean, repeat = true) {
  const t = new THREE.DataTexture(data, size, size)
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

export let material: THREE.MeshStandardMaterial | undefined

/** Вне маски точно сохраняет прежний грунт. Общие текстуры не принадлежат чанку. */
export function hubGroundMaterial(base: THREE.MeshStandardMaterial) {
  if (material) return material
  const dust = texture(groundLayerPixels('dust'), 128, true),
    packed = texture(groundLayerPixels('packed'), 128, true),
    gravel = texture(groundLayerPixels('gravel'), 128, true)
  const mask = texture(groundMaskPixels(), 256, false, false)
  const bump = texture(groundBumpPixels(), 128, false)
  bump.repeat.set(4, 4)
  material = base.clone()
  material.name = 'hub-ground-splat'
  material.bumpMap = bump
  material.bumpScale = 0.012
  material.userData.groundTextures = { dust, packed, gravel, mask, bump }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      hubDust: { value: dust },
      hubPacked: { value: packed },
      hubGravel: { value: gravel },
      hubMask: { value: mask },
    })
    shader.vertexShader = 'varying vec2 vHubXZ;\n' + shader.vertexShader
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvHubXZ=(modelMatrix*vec4(transformed,1.0)).xz;',
    )
    shader.fragmentShader = 'varying vec2 vHubXZ;\nuniform sampler2D hubDust,hubPacked,hubGravel,hubMask;\n' + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec4 hubW=texture2D(hubMask,(vHubXZ+64.0)/128.0);
      vec3 hubD=texture2D(hubDust,vHubXZ/2.6).rgb;
      vec3 hubP=texture2D(hubPacked,vHubXZ/2.1).rgb;
      vec3 hubG=texture2D(hubGravel,vHubXZ/1.3).rgb;
      vec3 hubColor=mix(mix(hubD,hubP,hubW.r),hubG,hubW.g);
      hubColor=mix(hubColor,hubColor*vec3(.72,.78,.61),hubW.b);
      // Крупный рисунок двора — пятнами поверх общей земли: камешки и трещины остаются.
      float hubLight=dot(diffuseColor.rgb,vec3(.33))/.24;
      hubColor*=1.3*mix(.75,1.25,clamp(hubLight,0.,1.));
      diffuseColor.rgb=mix(diffuseColor.rgb,hubColor,hubW.a);`,
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(mix(.97,.88,hubW.r),.98,hubW.g)*(1.0-hubW.b*.05),hubW.a);',
    )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      'vec3 hubBaseNormal=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(hubBaseNormal,normal,hubW.a));',
    )
    groundDetail(shader)
  }
  material.customProgramCacheKey = () => `hub-ground-splat-v2:${GROUND_KEY}`
  // Клон базового грунта не наследует ни обработчик, ни CSM-подключение: ставим заново
  // поверх хаб-обработчика, иначе двор в CSM-режиме освещается всеми каскадами сразу.
  setupCsmMaterial(material)
  return material
}
