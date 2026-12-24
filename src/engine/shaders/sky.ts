import * as THREE from 'three'
import { SKY_COLOR_GLSL } from './sky-color'

/** Купол: воздух, диск солнца и луны, дальние хребты у горизонта. */
export function createSkyMaterial(uniforms: THREE.ShaderMaterialParameters['uniforms']) {
  return new THREE.ShaderMaterial({
    // Тот же объект, что у атмосферы, а не копия: замена значения там сразу видна на небе.
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    // Линейное небо: в прямом рендере преобразуют chunks, в HDR — FinishPass.
    // Не запекать ACES/sRGB здесь: иначе постобработка применит их второй раз.
    fragmentShader: `${SKY_COLOR_GLSL}
        uniform sampler2D noiseMap; uniform vec3 moonDir; uniform float moon; uniform float ridges;
        varying vec3 vP;
        /** Высота гряды в направлении азимута: на востоке море, там хребтов нет. */
        float ridge(vec2 flat_, float seed, float scale){
          float turn = atan(flat_.y, flat_.x) / 6.2831853;
          float n = texture2D(noiseMap, vec2(turn * scale, seed)).g * .62 + texture2D(noiseMap, vec2(turn * scale * 4., seed + .37)).g * .27 + texture2D(noiseMap, vec2(turn * scale * 15., seed + .61)).r * .11;
          return max(0., n - .3) * (1. - smoothstep(.25, .8, flat_.x));
        }
        void main(){
          vec3 d = normalize(vP);
          vec3 color = archonAir(d, top, hor, sunDir, sunCol, haze);
          float s = dot(d, sunDir);
          // Диск солнца — полградуса с мягким краем; вокруг яркая корона, её подхватывает свечение.
          float disc = smoothstep(.99985, .99993, s);
          color += sunCol * (disc * 26. + pow(max(s, 0.), 2200.) * 5. + pow(max(s, 0.), 420.) * .9) * smoothstep(-.03, .01, d.y);
          float m = dot(d, moonDir);
          if (moon > .001 && m > .996) {
            vec3 side = normalize(cross(vec3(0., 1., 0.), moonDir)), up = cross(moonDir, side);
            vec2 face = vec2(dot(d, side), dot(d, up)) / .0125;
            float r = length(face), body = 1. - smoothstep(.93, 1., r);
            float seas = texture2D(noiseMap, face * .11 + .31).r;
            float lit = smoothstep(-.35, .55, face.x * .8 + face.y * .25 + .45);
            color = mix(color, vec3(.82, .87, .95) * (.55 + .6 * seas) * (.06 + lit) * 1.5, body * moon);
            color += vec3(.32, .4, .56) * exp(-max(0., r - 1.) * .9) * .1 * moon * (1. - body);
          }
          if (ridges > .001 && d.y < .14 && d.y > -.01) {
            vec2 flat_ = normalize(d.xz);
            vec3 air = archonAir(normalize(vec3(d.x, 0., d.z)), top, hor, sunDir, sunCol, haze);
            vec3 rock = mix(top, hor, .35) * .42;
            float px = fwidth(d.y) * 1.2 + .0006;
            float back = ridge(flat_, .13, 2.) * .15, front = ridge(flat_, .71, 3.) * .085;
            // Чем ниже по склону, тем плотнее воздух: подножия тонут в дымке.
            color = mix(color, mix(rock, air, .8 + .16 * smoothstep(.05, 0., d.y)), smoothstep(px, -px, d.y - back) * ridges);
            color = mix(color, mix(rock, air, .64 + .33 * smoothstep(.035, 0., d.y)), smoothstep(px, -px, d.y - front) * ridges);
          }
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
  })
}
