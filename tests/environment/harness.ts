import '../stubs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
export const result: Record<string, string> = {}
export const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex')
export const record = (name: string, v: unknown) => {
  result[name] = hash(v)
}
export const originalRandom = Math.random
export let randomCalls = 0
export function seed(value = 173) {
  randomCalls = 0
  Math.random = () => {
    randomCalls++
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 4294967296
  }
}
export const bytes = (v: ArrayBufferView) =>
  createHash('sha256')
    .update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))
    .digest('hex')
/** Текстуру описываем, а не выписываем: её пиксели в JSON занимали гигабайты памяти. */
const uniform = (value: any): unknown =>
  value?.isTexture ? { texture: value.name, width: value.image?.width, height: value.image?.height, wrapS: value.wrapS, wrapT: value.wrapT } : value?.toArray ? value.toArray() : value
export function node(o: THREE.Object3D): unknown {
  const m = o as THREE.Mesh,
    light = o as THREE.Light,
    shadow = (o as THREE.DirectionalLight).shadow
  const mat = (v: THREE.Material): unknown => {
    const p = v as THREE.MeshBasicMaterial & THREE.ShaderMaterial & THREE.PointsMaterial
    return {
      type: v.type,
      color: p.color?.toArray(),
      opacity: v.opacity,
      transparent: v.transparent,
      side: v.side,
      fog: p.fog,
      depthWrite: v.depthWrite,
      size: p.size,
      sizeAttenuation: p.sizeAttenuation,
      vertexShader: p.vertexShader,
      fragmentShader: p.fragmentShader,
      uniforms:
        p.uniforms && Object.fromEntries(Object.entries(p.uniforms).map(([k, { value }]) => [k, uniform(value)])),
      map: p.map && {
        wrapS: p.map.wrapS,
        wrapT: p.map.wrapT,
        repeat: p.map.repeat.toArray(),
        width: (p.map.image as { width: number }).width,
        height: (p.map.image as { height: number }).height,
      },
    }
  }
  return {
    type: o.type,
    pos: o.position.toArray(),
    rot: o.rotation.toArray(),
    scale: o.scale.toArray(),
    visible: o.visible,
    order: o.renderOrder,
    culled: o.frustumCulled,
    geometry: m.geometry && {
      index: m.geometry.index && bytes(m.geometry.index.array),
      attributes: Object.fromEntries(
        Object.entries(m.geometry.attributes).map(([k, a]) => [k, { size: a.itemSize, data: bytes(a.array) }]),
      ),
    },
    material: m.material && (Array.isArray(m.material) ? m.material.map(mat) : mat(m.material)),
    light: light.isLight && {
      color: light.color.toArray(),
      intensity: light.intensity,
      ground: (o as THREE.HemisphereLight).groundColor?.toArray(),
      shadow: shadow && {
        cast: o.castShadow,
        size: shadow.mapSize.toArray(),
        bias: shadow.bias,
        normalBias: shadow.normalBias,
        camera: [shadow.camera.left, shadow.camera.right, shadow.camera.top, shadow.camera.bottom, shadow.camera.near, shadow.camera.far],
      },
    },
    children: o.children.map(node),
  }
}
