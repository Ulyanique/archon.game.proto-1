import * as THREE from 'three'
export function createEnvironmentMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      sky: { value: new THREE.Color('#8fb6cf') },
      hor: { value: new THREE.Color('#d8c3a0') },
      gnd: { value: new THREE.Color('#5a5040') },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader:
      'uniform vec3 sky; uniform vec3 hor; uniform vec3 gnd; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = y > 0.0 ? mix(hor, sky, pow(y, 0.6)) : mix(hor, gnd, pow(-y, 0.5)); gl_FragColor = vec4(c, 1.0); }',
  })
}
