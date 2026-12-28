import * as THREE from 'three'
import { noiseMap } from '../textures/noise-map'

/** Общие для слоя облаков значения кадра. Прозрачность и цвет остаются обычными полями материала. */
export interface CloudUniforms {
  sunDir: { value: THREE.Vector3 }
  /** Свет на обращённой к солнцу стороне и цвет воздуха, в котором тонут дальние облака. */
  sunCol: { value: THREE.Color }
  haze: { value: THREE.Color }
  /** Сдвиг ветром и доля затянутого неба 0–1. */
  drift: { value: THREE.Vector2 }
  cover: { value: number }
}

/**
 * Облачный слой на полусфере: направление взгляда проецируется на плоскость, поэтому облака
 * сходятся к горизонту, как настоящие. Объём даёт вторая выборка в сторону солнца: край к свету
 * светится, а толща темнеет.
 */
export function createCloudMaterial(uniforms: CloudUniforms) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, fog: false, side: THREE.BackSide })
  material.name = 'sky-clouds'
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { cNoise: { value: noiseMap() }, cSun: uniforms.sunDir, cSunCol: uniforms.sunCol, cHaze: uniforms.haze, cDrift: uniforms.drift, cCover: uniforms.cover })
    shader.vertexShader = 'varying vec3 vCloud;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloud = position;')
    shader.fragmentShader = `varying vec3 vCloud; uniform sampler2D cNoise; uniform vec3 cSun; uniform vec3 cSunCol; uniform vec3 cHaze; uniform vec2 cDrift; uniform float cCover;
      float mass(vec2 p){
        vec2 bend = texture2D(cNoise, p * .37 + .2).rg - .5;
        float n = texture2D(cNoise, p + bend * .09).r * .58 + texture2D(cNoise, p * 2.7 + bend * .2 + cDrift * .3).r * .27 + texture2D(cNoise, p * 7.9 - cDrift * .5).g * .15;
        return n;
      }
      float wisps(vec2 p){ return texture2D(cNoise, vec2(p.x * .5 + p.y * .2, p.y * 2.1 - p.x * .3)).g * texture2D(cNoise, p * .31 + .5).r; }
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
        vec3 cd = normalize(vCloud);
        float rise = max(cd.y, 0.);
        vec2 cp = cd.xz / (rise + .1) * .16 + cDrift;
        vec2 sunStep = normalize(cSun.xz + 1e-4) * .022;
        float edge = mix(.66, .34, cCover);
        float n = mass(cp), toSun = mass(cp + sunStep);
        float body = smoothstep(edge, edge + .2, n);
        float thick = smoothstep(edge, edge + .42, n);
        float shade = clamp((n - toSun) * 3.2 + .5, 0., 1.);
        float glow = pow(max(dot(cd, cSun), 0.), 7.);
        vec3 light = diffuseColor.rgb * mix(.46, 1.06, shade) * mix(1.04, .66, thick);
        light += cSunCol * (shade * .3 + glow * (1. - thick) * 1.1);
        float high = wisps(cp * .55 + .3) * .55 * (1. - body);
        light = mix(diffuseColor.rgb * 1.02 + cSunCol * glow * .5, light, clamp(body * 3., 0., 1.));
        // У горизонта облака уходят в тот же воздух, что и земля.
        light = mix(cHaze, light, smoothstep(.0, .2, rise) * .82 + .18 * smoothstep(.2, .6, rise));
        outgoingLight = light;
        diffuseColor.a = clamp(body * mix(.72, 1., thick) + high, 0., 1.) * opacity * smoothstep(.012, .11, rise);
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'sky-clouds-v1'
  return material
}
