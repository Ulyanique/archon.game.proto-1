import * as THREE from 'three'
import { SKY_COLOR_GLSL } from './sky-color'
export function createSkyMaterial(uniforms: THREE.ShaderMaterialParameters['uniforms']) {
  return new THREE.ShaderMaterial({
    uniforms: uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    // Линейное небо: в прямом рендере преобразуют chunks, в HDR — OutputPass.
    // Не запекать ACES/sRGB здесь: иначе постобработка применит их второй раз.
    fragmentShader: `${SKY_COLOR_GLSL}
        varying vec3 vP;
        void main(){
          gl_FragColor = vec4(archonSky(normalize(vP)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
  })
}
