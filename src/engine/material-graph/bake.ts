import * as THREE from 'three'
import type { CompiledMaterial } from './compile'
import { PATTERN_GLSL } from './glsl'

export interface BakedMaps {
  color: THREE.Texture
  normal: THREE.Texture
  orm: THREE.Texture
  emission: THREE.Texture | null
  dispose(): void
}

const VERTEX = 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const SURFACE = /* glsl */ `
in vec2 vUv; out vec4 result; uniform int uMode; uniform float uRelief; uniform vec2 uTexel; uniform sampler2D uHeight;
float h(vec2 offset) { return texture(uHeight, vUv + offset * uTexel).r; }
void main() {
  if (uMode == 0) { result = vec4(clamp(graphHeight(fract(vUv)), 0., 1.), 0., 0., 1.); return; }
  if (uMode == 1) {
    // Собель сглаживает шум квантования и даёт ровные блики на кромках.
    float dx = (h(vec2(1, -1)) + 2. * h(vec2(1, 0)) + h(vec2(1, 1)) - h(vec2(-1, -1)) - 2. * h(vec2(-1, 0)) - h(vec2(-1, 1))) / 8.;
    float dy = (h(vec2(-1, 1)) + 2. * h(vec2(0, 1)) + h(vec2(1, 1)) - h(vec2(-1, -1)) - 2. * h(vec2(0, -1)) - h(vec2(1, -1))) / 8.;
    result = vec4(normalize(vec3(-vec2(dx, dy) * uRelief, 1.)) * .5 + .5, h(vec2(0))); return;
  }
  vec3 color, orm, emission; float opacity; graphSurface(fract(vUv), color, orm, emission, opacity);
  if (uMode == 2) { result = vec4(clamp(color, 0., 1.), clamp(opacity, 0., 1.)); return; }
  if (uMode == 4) { result = vec4(clamp(emission, 0., 1.), 1.); return; }
  // Впадины рельефа затеняются по нескольким радиусам: швы и трещины читаются без отдельной карты.
  float c = h(vec2(0)), cavity = 0.;
  for (int ring = 0; ring < 3; ring++) for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + float(ring) * .39, r = pow(3., float(ring)) * 2.; cavity += max(0., h(vec2(cos(a), sin(a)) * r) - c) / (1. + float(ring)); }
  float ao = clamp(1. - cavity * .125 * min(1., uRelief * .02 + .35) * 2.2, .15, 1.);
  result = vec4(clamp(orm.x * ao, 0., 1.), clamp(orm.y, .03, 1.), clamp(orm.z, 0., 1.), 1.);
}`

const quad = () => { const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); return geometry }

/** Запекает скомпилированный граф в PBR-карты. Карты общие для всех материалов с тем же ключом. */
export class MaterialBaker {
  private readonly cache = new Map<string, { maps: BakedMaps; users: number }>()
  private readonly programs = new Map<string, THREE.RawShaderMaterial>()
  private readonly mesh = new THREE.Mesh(quad())
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.Camera()
  bakes = 0

  constructor(private readonly renderer: THREE.WebGLRenderer, public size = 1024) {
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)
  }

  acquire(compiled: CompiledMaterial, size = this.size): BakedMaps {
    const key = `${size}|${compiled.key}`
    const cached = this.cache.get(key)
    if (cached) { cached.users++; return cached.maps }
    const maps = this.bake(compiled, size)
    let released = false
    const dispose = maps.dispose
    maps.dispose = () => {
      const entry = this.cache.get(key)
      if (!entry || released || --entry.users > 0) return
      released = true
      this.cache.delete(key)
      dispose()
    }
    this.cache.set(key, { maps, users: 1 })
    return maps
  }

  private program(compiled: CompiledMaterial): THREE.RawShaderMaterial {
    let material = this.programs.get(compiled.glsl)
    if (!material) {
      const declarations = Object.entries(compiled.uniforms).map(([name, value]) => `uniform ${typeof value === 'number' ? 'float' : 'vec3'} ${name};`).join('\n')
      material = new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
        vertexShader: `precision highp float; in vec3 position; in vec2 uv; ${VERTEX}`,
        fragmentShader: `precision highp float; precision highp int;\n${declarations}\n${PATTERN_GLSL}\n${compiled.glsl}\n${SURFACE}`,
        uniforms: { uMode: { value: 0 }, uRelief: { value: 1 }, uTexel: { value: new THREE.Vector2() }, uHeight: { value: null }, ...Object.fromEntries(Object.keys(compiled.uniforms).map((name) => [name, { value: 0 }])) },
      })
      this.programs.set(compiled.glsl, material)
      // Редактор меняет структуру часто: старые программы не должны копиться бесконечно.
      if (this.programs.size > 48) { const oldest = this.programs.keys().next().value as string; this.programs.get(oldest)!.dispose(); this.programs.delete(oldest) }
    }
    for (const [name, value] of Object.entries(compiled.uniforms)) material.uniforms[name].value = typeof value === 'number' ? value : new THREE.Vector3(...value)
    return material
  }

  private target(size: number, srgb: boolean, half = false) {
    const target = new THREE.WebGLRenderTarget(size, size, {
      type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, depthBuffer: false,
      generateMipmaps: !half, minFilter: half ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    })
    target.texture.anisotropy = half ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    return target
  }

  private bake(compiled: CompiledMaterial, size: number): BakedMaps {
    this.bakes++
    const material = this.program(compiled)
    this.mesh.material = material
    const renderer = this.renderer
    const previous = renderer.getRenderTarget()
    const autoClear = renderer.autoClear, xr = renderer.xr.enabled, shadows = renderer.shadowMap.autoUpdate
    renderer.xr.enabled = false
    renderer.shadowMap.autoUpdate = false
    material.uniforms.uTexel.value.set(1 / size, 1 / size)
    material.uniforms.uRelief.value = ((compiled.settings.depth / 1000) * size) / compiled.settings.tile
    const draw = (mode: number, target: THREE.WebGLRenderTarget) => { material.uniforms.uMode.value = mode; renderer.setRenderTarget(target); renderer.render(this.scene, this.camera) }
    const height = this.target(size, false, true)
    material.uniforms.uHeight.value = null
    draw(0, height)
    material.uniforms.uHeight.value = height.texture
    const normal = this.target(size, false), color = this.target(size, true), orm = this.target(size, false)
    const emission = compiled.settings.emissive ? this.target(size, true) : null
    draw(1, normal); draw(2, color); draw(3, orm)
    if (emission) draw(4, emission)
    material.uniforms.uHeight.value = null
    renderer.setRenderTarget(previous)
    renderer.autoClear = autoClear; renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = shadows
    height.dispose()
    return { color: color.texture, normal: normal.texture, orm: orm.texture, emission: emission?.texture ?? null, dispose: () => { color.dispose(); normal.dispose(); orm.dispose(); emission?.dispose() } }
  }

  dispose() {
    for (const { maps } of this.cache.values()) maps.dispose()
    this.cache.clear()
    for (const material of this.programs.values()) material.dispose()
    this.programs.clear()
    this.mesh.geometry.dispose()
  }
}
