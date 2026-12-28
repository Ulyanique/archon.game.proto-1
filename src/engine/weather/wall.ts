import * as THREE from 'three'
import { heightAt } from '../terrain'
import type { Atmosphere } from '../world/atmosphere'
import { toFront, type StormFront } from './front'
import { dustColor } from './view'

const COLUMNS = 64, ROWS = 6, HEIGHT = 430
/** Колонок, у которых за кадр уточняется высота земли. */
const GROUND_PER_FRAME = 12
/** Насколько края кромки отстают от середины, в долях ширины. */
export const WALL_BEND = 0.32
let material: THREE.ShaderMaterial | null = null

/** Два листа пыли: передняя кромка и хвост. Туман их не съедает, поэтому стена видна за километры. */
export function stormWallMaterial() {
  return (material ??= new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uDust: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uTime: { value: 0 }, uFade: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `attribute float ground; uniform vec2 uSize; varying vec3 vWall; varying float vFar; varying float vSheet;
      void main(){
        vec3 p = vec3(-abs(position.x) * abs(position.x) * uSize.x * ${WALL_BEND.toFixed(2)} - position.z * uSize.y, ground + position.y * ${HEIGHT.toFixed(1)} - 70., position.x * uSize.x);
        vWall = vec3(position.x, position.y, position.x * uSize.x); vSheet = position.z;
        vec4 view = modelViewMatrix * vec4(p, 1.); vFar = length(view.xyz);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `uniform vec3 uDust; uniform vec3 uHaze; uniform float uTime; uniform float uFade; varying vec3 vWall; varying float vFar; varying float vSheet;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float value(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
      float billow(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * value(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
      void main(){
        // Клубы катятся вверх и вдоль кромки, у каждого листа свой рисунок.
        vec2 p = vec2(vWall.z / 210. + vSheet * 31., vWall.y * 3.4 - uTime * .05);
        float n = billow(p + billow(p * .6 + uTime * .02) * 1.4);
        float edge = 1. - smoothstep(.62, 1., abs(vWall.x) + (n - .5) * .3);
        float top = 1. - smoothstep(.42, .95, vWall.y + (.5 - n) * .85);
        float alpha = edge * top * smoothstep(70., 380., vFar) * uFade * mix(.95, .7, vSheet);
        if (alpha < .004) discard;
        vec3 color = uDust * (.5 + n * .85) * mix(.72, 1.12, vWall.y);
        // Воздушная перспектива: далёкая стена сливается с дымкой у горизонта.
        color = mix(color, uHaze, (1. - exp(-vFar / 5200.)) * .62);
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
}

export class StormWall {
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly ground = new Float32Array(2 * (COLUMNS + 1))
  private next = 0
  private shown = -1
  constructor(private readonly parent: THREE.Object3D) {
    const position: number[] = [], index: number[] = []
    // z = 0 — кромка, z = 1 — хвост; хвост рисуется первым, он дальше у встречающего бурю.
    for (const sheet of [1, 0]) {
      const from = position.length / 3
      for (let row = 0; row <= ROWS; row++) for (let column = 0; column <= COLUMNS; column++) position.push((column / COLUMNS) * 2 - 1, row / ROWS, sheet)
      for (let row = 0; row < ROWS; row++) for (let column = 0; column < COLUMNS; column++) {
        const a = from + row * (COLUMNS + 1) + column, b = a + COLUMNS + 1
        index.push(a, a + 1, b, a + 1, b + 1, b)
      }
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('ground', new THREE.Float32BufferAttribute(new Float32Array(position.length / 3), 1)).setIndex(index)
    this.mesh = new THREE.Mesh(geometry, stormWallMaterial())
    this.mesh.name = 'weather:storm-wall'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.mesh.visible = false
    parent.add(this.mesh)
  }
  update(front: StormFront | null, time: number, seconds: number, inside: number, atmosphere: Atmosphere) {
    this.mesh.visible = !!front && inside < 0.9
    if (!front || !this.mesh.visible) return
    const { lead } = toFront(front, time, front.x, front.z), { uniforms } = this.mesh.material
    this.mesh.position.set(front.x + front.dirX * lead, 0, front.z + front.dirZ * lead)
    this.mesh.rotation.y = -Math.atan2(front.dirZ, front.dirX)
    this.followGround(front)
    uniforms.uSize.value.set(front.width, front.length)
    uniforms.uTime.value = seconds % 4000
    uniforms.uFade.value = (1 - inside) * Math.min(1, front.strength + 0.2)
    dustColor(atmosphere, front.hot, uniforms.uDust.value)
    uniforms.uHaze.value.copy(atmosphere.uniforms.hor.value)
  }
  /** Стена стоит на рельефе: на востоке земля на сотню метров выше, чем у посёлка. */
  private followGround(front: StormFront) {
    const { ground } = this, { x, z } = this.mesh.position, fresh = this.shown !== front.id
    this.shown = front.id
    for (let n = fresh ? ground.length : GROUND_PER_FRAME; n > 0; n--) {
      const at = this.next, sheet = at > COLUMNS ? 1 : 0, u = ((at % (COLUMNS + 1)) / COLUMNS) * 2 - 1
      this.next = (at + 1) % ground.length
      const along = -u * u * front.width * WALL_BEND - sheet * front.length, across = u * front.width
      const height = heightAt(x + front.dirX * along - front.dirZ * across, z + front.dirZ * along + front.dirX * across)
      ground[at] = fresh ? height : ground[at] + (height - ground[at]) * 0.35
    }
    const attribute = this.mesh.geometry.getAttribute('ground') as THREE.BufferAttribute, position = this.mesh.geometry.getAttribute('position')
    for (let i = 0; i < attribute.count; i++) attribute.setX(i, ground[position.getZ(i) * (COLUMNS + 1) + (i % (COLUMNS + 1))])
    attribute.needsUpdate = true
  }
  hide() { this.mesh.visible = false }
  /** Материал общий и собран заранее, поэтому остаётся жить. */
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose() }
  belongsTo(parent: THREE.Object3D) { return this.parent === parent }
}
