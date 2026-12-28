import * as THREE from 'three'

/**
 * Метровая сетка пола. Растворяется вдали, поэтому горизонт чистый. Это линии, а не плоскость:
 * они перекрываются предметами и не участвуют в расчёте затенения.
 */
export function createGrid(radius = 50): THREE.LineSegments {
  const points: number[] = []
  for (let i = -radius; i <= radius; i++) points.push(i, 0, -radius, i, 0, radius, -radius, 0, i, radius, 0, i)
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { radius: { value: radius } },
    // Небольшой сдвиг глубины убирает мерцание на полу, лежащем ровно на нуле.
    vertexShader: 'varying vec3 at; varying vec2 local; void main() { local = position.xz; vec4 world = modelMatrix * vec4(position, 1.); at = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; gl_Position.z -= .00025 * gl_Position.w; }',
    fragmentShader: `varying vec3 at; varying vec2 local; uniform float radius;
void main() {
  float fade = 1. - smoothstep(radius * .15, radius * .9, length(local));
  vec2 near = abs(at.xz), ten = abs(fract(at.xz / 10. + .5) - .5) * 10.;
  float alpha = min(ten.x, ten.y) < .01 ? .34 : .13;
  vec3 color = vec3(1.);
  if (near.y < .01) { color = vec3(.9, .42, .36); alpha = .6; } else if (near.x < .01) { color = vec3(.4, .6, .9); alpha = .6; }
  gl_FragColor = vec4(color, alpha * fade);
}`,
  })
  const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), material)
  grid.frustumCulled = false
  grid.raycast = () => {}
  return grid
}
