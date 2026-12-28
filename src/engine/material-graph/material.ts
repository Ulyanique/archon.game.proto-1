import * as THREE from 'three'
import type { Graph } from '../graph/types'
import type { BakedMaps, MaterialBaker } from './bake'
import { compileMaterialGraph, type CompiledMaterial } from './compile'

const VERTEX_DECLARE = /* glsl */ `
varying vec3 vGraphP; varying vec3 vGraphN; varying vec3 vGraphW; varying mat3 vGraphR;
#ifdef GRAPH_UV
varying vec2 vGraphUv;
#endif`
const VERTEX_BODY = /* glsl */ `
mat4 graphModel = modelMatrix;
#ifdef USE_INSTANCING
graphModel = modelMatrix * instanceMatrix;
#endif
vec3 graphScale = max(vec3(length(graphModel[0].xyz), length(graphModel[1].xyz), length(graphModel[2].xyz)), vec3(1e-5));
mat3 graphAxes = mat3(graphModel[0].xyz / graphScale.x, graphModel[1].xyz / graphScale.y, graphModel[2].xyz / graphScale.z);
vGraphW = (graphModel * vec4(transformed, 1.)).xyz;
#ifdef GRAPH_WORLD
vGraphP = vGraphW; vGraphN = graphAxes * (objectNormal / graphScale); vGraphR = mat3(1.);
#else
vGraphP = transformed * graphScale; vGraphN = objectNormal / graphScale; vGraphR = graphAxes;
#endif
#ifdef GRAPH_UV
vGraphUv = uv;
#endif`
const FRAGMENT_DECLARE = /* glsl */ `
varying vec3 vGraphP; varying vec3 vGraphN; varying vec3 vGraphW; varying mat3 vGraphR;
uniform sampler2D gColor, gNormal, gOrm, gEmission; uniform float gTile, gVariation, gDust, gPower; uniform vec3 gDustColor, gTint;
#ifdef GRAPH_UV
varying vec2 vGraphUv;
#endif
float gHash3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float gValue(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f);
  return mix(mix(mix(gHash3(i), gHash3(i + vec3(1,0,0)), f.x), mix(gHash3(i + vec3(0,1,0)), gHash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(gHash3(i + vec3(0,0,1)), gHash3(i + vec3(1,0,1)), f.x), mix(gHash3(i + vec3(0,1,1)), gHash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec4 gAlbedo; vec3 gSurface, gEmit, gBump;
void graphSample(vec2 uv, vec2 dx, vec2 dy, vec3 U, vec3 V, float weight) {
  gAlbedo += textureGrad(gColor, uv, dx, dy) * weight; gSurface += textureGrad(gOrm, uv, dx, dy).xyz * weight;
  vec2 n = textureGrad(gNormal, uv, dx, dy).xy * 2. - 1.; gBump += (U * n.x + V * n.y) * weight;
  #ifdef GRAPH_EMISSION
  gEmit += textureGrad(gEmission, uv, dx, dy).rgb * weight;
  #endif
}`
const FRAGMENT_SAMPLE = /* glsl */ `
gAlbedo = vec4(0.); gSurface = vec3(0.); gEmit = vec3(0.); gBump = vec3(0.);
vec3 graphN = normalize(vGraphN), graphP = vGraphP / gTile, graphDx = dFdx(graphP), graphDy = dFdy(graphP);
#ifdef DOUBLE_SIDED
if (!gl_FrontFacing) graphN = -graphN;
#endif
#ifdef GRAPH_UV
graphSample(vGraphUv / gTile, dFdx(vGraphUv / gTile), dFdy(vGraphUv / gTile), vec3(1,0,0), vec3(0,1,0), 1.);
#else
vec3 graphWeight = abs(graphN);
#ifdef GRAPH_TRIPLANAR
graphWeight = pow(graphWeight, vec3(5.)); graphWeight /= graphWeight.x + graphWeight.y + graphWeight.z;
#else
graphWeight = graphWeight.y >= max(graphWeight.x, graphWeight.z) - .001 ? vec3(0,1,0) : graphWeight.x > graphWeight.z ? vec3(1,0,0) : vec3(0,0,1);
#endif
if (graphWeight.x > .02) graphSample(graphP.zy, graphDx.zy, graphDy.zy, vec3(0,0,1), vec3(0,1,0), graphWeight.x);
if (graphWeight.y > .02) graphSample(graphP.xz, graphDx.xz, graphDy.xz, vec3(1,0,0), vec3(0,0,1), graphWeight.y);
if (graphWeight.z > .02) graphSample(graphP.xy, graphDx.xy, graphDy.xy, vec3(1,0,0), vec3(0,1,0), graphWeight.z);
#endif
gAlbedo.rgb *= gTint;
float graphMacro = gValue(vGraphW * .31) * .6 + gValue(vGraphW * 1.7 + 19.) * .4;
gAlbedo.rgb *= 1. + (graphMacro - .5) * gVariation * 2.; gSurface.y = clamp(gSurface.y + (graphMacro - .5) * gVariation * .5, .03, 1.);
float graphUp = (vGraphR * graphN).y, graphDust = gDust * smoothstep(.45, .95, graphUp + (graphMacro - .5) * .7) * (.55 + .45 * gSurface.x);
gAlbedo.rgb = mix(gAlbedo.rgb, gDustColor, graphDust); gSurface.y = mix(gSurface.y, .97, graphDust); gSurface.z *= 1. - graphDust;
diffuseColor *= vec4(gAlbedo.rgb, gAlbedo.a);`

export interface GraphMaterialOptions { baker: MaterialBaker | null; size?: number; tint?: string }

/** Стандартный PBR-материал движка, управляемый графом: свет, тени, туман и AO остаются штатными. */
export class GraphMaterial extends THREE.MeshStandardMaterial {
  readonly isGraphMaterial = true
  private maps: BakedMaps | null = null
  private compiled: CompiledMaterial | null = null
  private variant = ''
  private readonly shared: Record<string, THREE.IUniform> = {
    gColor: { value: null }, gNormal: { value: null }, gOrm: { value: null }, gEmission: { value: null }, gTile: { value: 1 }, gVariation: { value: 0 },
    gDust: { value: 0 }, gPower: { value: 1 }, gDustColor: { value: new THREE.Color() }, gTint: { value: new THREE.Color('#ffffff') },
  }

  constructor(graph: Graph, private readonly options: GraphMaterialOptions) {
    super({ color: '#ffffff', roughness: 1, metalness: 0 })
    if (options.tint) (this.shared.gTint.value as THREE.Color).set(options.tint)
    this.setGraph(graph)
  }

  /** Обновляет карты; шейдер поверхности пересобирается только при смене проекции или режима. */
  setGraph(graph: Graph, size = this.options.size) {
    const compiled = compileMaterialGraph(graph)
    const { settings } = compiled
    if (!this.options.baker) {
      // Без GPU (тесты, сервер) остаётся честная однотонная поверхность.
      this.compiled = compiled
      this.transparent = settings.transparent
      return
    }
    const previous = this.maps
    this.maps = this.options.baker.acquire(compiled, size)
    previous?.dispose()
    this.compiled = compiled
    const u = this.shared
    u.gColor.value = this.maps.color; u.gNormal.value = this.maps.normal; u.gOrm.value = this.maps.orm; u.gEmission.value = this.maps.emission
    u.gTile.value = settings.tile; u.gVariation.value = settings.variation; u.gDust.value = settings.dust; u.gPower.value = settings.power
    ;(u.gDustColor.value as THREE.Color).set(settings.dustColor)
    this.transparent = settings.transparent
    this.depthWrite = !settings.transparent
    this.side = settings.sides ? THREE.DoubleSide : THREE.FrontSide
    this.envMapIntensity = 1
    const variant = `graph:${settings.projection}:${settings.space}:${settings.emissive}`
    if (variant !== this.variant) { this.variant = variant; this.needsUpdate = true }
  }
  get settings() { return this.compiled?.settings ?? null }
  /** Множитель свечения для логики уровня: лампа может мигать без повторного запекания. */
  set glow(value: number) { this.shared.gPower.value = (this.compiled?.settings.power ?? 1) * value }

  override customProgramCacheKey() { return this.variant }
  override onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    const settings = this.compiled?.settings
    if (!this.maps || !settings) return
    Object.assign(shader.uniforms, this.shared)
    const defines = [settings.projection === 'uv' ? '#define GRAPH_UV' : settings.projection === 'triplanar' ? '#define GRAPH_TRIPLANAR' : '', settings.space === 'world' ? '#define GRAPH_WORLD' : '', settings.emissive ? '#define GRAPH_EMISSION' : ''].filter(Boolean).join('\n')
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `${defines}\n#include <common>\n${VERTEX_DECLARE}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_BODY}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${defines}\n#include <common>\n${FRAGMENT_DECLARE}`)
      .replace('#include <map_fragment>', FRAGMENT_SAMPLE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gSurface.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gSurface.z;')
      .replace('#include <normal_fragment_maps>', `
#ifdef GRAPH_UV
{ vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 d1 = dFdx(vGraphUv), d2 = dFdy(vGraphUv); vec3 c2 = cross(p2, normal), c1 = cross(normal, p1), T = c2 * d1.x + c1 * d2.x, B = c2 * d1.y + c1 * d2.y; float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); normal = normalize(normal + (T * gBump.x + B * gBump.y) * inv); }
#else
normal = normalize(mat3(viewMatrix) * (vGraphR * normalize(graphN + gBump * (1. - graphDust * .7))));
#endif`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gSurface.x; reflectedLight.indirectSpecular *= clamp(gSurface.x * 1.2 - .1, 0., 1.);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gEmit * gPower;')
  }
  override dispose() {
    this.maps?.dispose()
    this.maps = null
    super.dispose()
  }
}
