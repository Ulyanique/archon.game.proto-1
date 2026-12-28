import type * as THREE from 'three'

/** Круглые мягкие точки вместо квадратов; у самых глаз пылинка растворяется, а не висит кляксой. */
export function softPoints(material: THREE.PointsMaterial, near = 0) {
  material.onBeforeCompile = (shader) => {
    if (near > 0) shader.vertexShader = 'varying float vSoft;\n' + shader.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>\nvSoft = smoothstep(${(near * 0.25).toFixed(3)}, ${near.toFixed(3)}, -mvPosition.z);`)
    shader.fragmentShader = (near > 0 ? 'varying float vSoft;\n' : '') + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `diffuseColor.a *= smoothstep(.5, .05, length(gl_PointCoord - .5))${near > 0 ? ' * vSoft' : ''};\n#include <opaque_fragment>`,
    )
  }
  material.customProgramCacheKey = () => `soft-points:${near}`
  return material
}
