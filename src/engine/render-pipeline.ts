// Линейный HDR мира → контактное GTAO → единый OutputPass. UI и оружие — снаружи.
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import type { Quality } from '../game/store'

export const CONTACT_AO = {
  low: { scale: 0, samples: 0, msaa: 0 },
  medium: { scale: .5, samples: 8, msaa: 2 },
  high: { scale: .75, samples: 12, msaa: 4 },
  ultra: { scale: 1, samples: 16, msaa: 4 },
} as const

/** Прозрачные стёкла, декали, небо/облака и FX не превращаются в глухие AO-стенки. */
export function contributesContactAO(object: THREE.Object3D): boolean {
  if (!(object instanceof THREE.Mesh) || object.userData.contactAO === false) return false
  const materials = Array.isArray(object.material) ? object.material : [object.material]
  return materials.every((m) => !m.transparent && m.depthWrite)
}

/** Composer задаёт размер beauty в пикселях; g-buffer/AO можно считать дешевле. */
export class ContactAOPass extends GTAOPass {
  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, public resolutionScale: number) {
    super(scene, camera, 1, 1)
    this.blendIntensity = .55
    this.updateGtaoMaterial({ radius: .48, thickness: .18, scale: 1, distanceFallOff: 1, screenSpaceRadius: false })
    this.updatePdMaterial({ radius: 4, depthPhi: 4, normalPhi: 4, samples: 8 })
  }
  override dispose() {
    // Three r187 не освобождает эти два материала в GTAOPass.dispose().
    super.dispose(); this.gtaoMaterial.dispose(); this.blendMaterial.dispose()
  }
  override setSize(width: number, height: number) {
    super.setSize(Math.max(1, Math.ceil(width * this.resolutionScale)), Math.max(1, Math.ceil(height * this.resolutionScale)))
  }
  override render(renderer: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget, dt = 0, mask = false) {
    const hidden: THREE.Object3D[] = []
    const shadowUpdate = renderer.shadowMap.autoUpdate
    // Beauty уже обновил тени. Нормалям не нужен второй проход shadow atlas.
    renderer.shadowMap.autoUpdate = false
    this.scene.traverse((o) => {
      if (o.visible && ((o instanceof THREE.Mesh && !contributesContactAO(o)) || o instanceof THREE.Points || o instanceof THREE.Line || o instanceof THREE.Sprite)) {
        hidden.push(o); o.visible = false
      }
    })
    try { super.render(renderer, write, read, dt, mask) }
    finally {
      hidden.forEach((o) => { o.visible = true })
      renderer.shadowMap.autoUpdate = shadowUpdate
    }
  }
}

export class WorldRenderPipeline {
  composer?: EffectComposer
  ao?: ContactAOPass
  status: 'active' | 'low' | 'unsupported' | 'disposed' = 'low'
  private quality?: Quality
  private width = 1
  private height = 1
  private pixelRatio = 1
  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {}

  configure(quality: Quality) {
    if (quality === this.quality && this.status !== 'disposed') return
    this.release()
    this.quality = quality
    const profile = CONTACT_AO[quality]
    if (!profile.scale) { this.status = 'low'; return }
    if (!this.renderer.extensions.has('EXT_color_buffer_float')) { this.status = 'unsupported'; return }
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: Math.min(profile.msaa, this.renderer.capabilities.maxSamples),
    })
    target.texture.name = 'world-linear-hdr'
    const composer = this.composer = new EffectComposer(this.renderer, target)
    composer.addPass(new RenderPass(this.scene, this.camera))
    const ao = this.ao = new ContactAOPass(this.scene, this.camera, profile.scale)
    ao.updateGtaoMaterial({ samples: profile.samples })
    composer.addPass(ao)
    composer.addPass(new OutputPass())
    this.status = 'active'
    this.resize(this.width, this.height, this.pixelRatio)
  }

  resize(width: number, height: number, pixelRatio: number) {
    this.width = Math.max(1, Math.floor(width)); this.height = Math.max(1, Math.floor(height))
    this.pixelRatio = Math.max(.5, Math.min(2, pixelRatio))
    if (!this.composer) return
    this.composer.setPixelRatio(this.pixelRatio)
    this.composer.setSize(this.width, this.height)
  }

  render(dt: number) {
    if (this.composer) this.composer.render(dt)
    else this.renderer.render(this.scene, this.camera)
  }

  private release() {
    if (this.composer) {
      this.composer.passes.forEach((pass) => pass.dispose())
      this.composer.dispose()
    }
    this.composer = undefined; this.ao = undefined
  }
  dispose() { this.release(); this.status = 'disposed'; this.quality = undefined }
}
