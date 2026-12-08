import * as THREE from 'three'
export function createSkyMaterial(uniforms: THREE.ShaderMaterialParameters['uniforms']) {
  return new THREE.ShaderMaterial({
    uniforms: uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    // Линейное небо: в прямом рендере преобразуют chunks, в HDR — OutputPass.
    // Не запекать ACES/sRGB здесь: иначе постобработка применит их второй раз.
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;
        void main(){
          vec3 d = normalize(vP);
          float h = max(d.y, 0.0);
          vec3 c = mix(hor, top, pow(h, 0.5));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          c += sunCol * (pow(s, 18.0) * 0.55 + pow(s, 500.0) * 2.5);
          // мягкая дымка у самого горизонта — воздух не «обрезан» линией
          c = mix(c, hor * 1.02, pow(1.0 - h, 6.0) * 0.5);
          gl_FragColor = vec4(c * 0.82, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
  })
}
