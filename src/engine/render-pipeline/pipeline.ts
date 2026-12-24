import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import type { Quality } from '../../game/store'
import { CONTACT_AO, ContactAOPass } from './contact-ao'
import { FocusPass } from './focus'

export class WorldRenderPipeline {
  composer?: EffectComposer
  ao?: ContactAOPass
  private focus?: FocusPass
  status: 'active' | 'low' | 'unsupported' | 'disposed' = 'low'
  private quality?: Quality
  private width = 1
  private height = 1
  private pixelRatio = 1
  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
  ) {}

  configure(quality: Quality) {
    if (quality === this.quality && this.status !== 'disposed') return
    this.release()
    this.quality = quality
    const profile = CONTACT_AO[quality]
    if (!profile.scale) {
      this.status = 'low'
      return
    }
    if (!this.renderer.extensions.has('EXT_color_buffer_float')) {
      this.status = 'unsupported'
      return
    }
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: Math.min(profile.msaa, this.renderer.capabilities.maxSamples),
    })
    target.texture.name = 'world-linear-hdr'
    const composer = (this.composer = new EffectComposer(this.renderer, target))
    composer.addPass(new RenderPass(this.scene, this.camera))
    const ao = (this.ao = new ContactAOPass(this.scene, this.camera, profile.scale))
    ao.updateGtaoMaterial({ samples: profile.samples })
    composer.addPass(ao)
    composer.addPass(new OutputPass())
    this.status = 'active'
    this.resize(this.width, this.height, this.pixelRatio)
  }

  resize(width: number, height: number, pixelRatio: number) {
    this.width = Math.max(1, Math.floor(width))
    this.height = Math.max(1, Math.floor(height))
    this.pixelRatio = Math.max(0.5, Math.min(2, pixelRatio))
    if (!this.composer) return
    this.composer.setPixelRatio(this.pixelRatio)
    this.composer.setSize(this.width, this.height)
  }

  /** Глубина резкости. Проход живёт, только пока размытие включено: обычный кадр за него не платит. */
  setFocus(distance: number, blur: number) {
    const { composer, ao } = this
    if (!composer || !ao || blur <= 0) {
      this.dropFocus()
      return
    }
    if (!this.focus) {
      this.focus = new FocusPass(this.camera, ao.depthTexture)
      // Перед OutputPass: размываем линейный свет, а не готовую картинку.
      composer.insertPass(this.focus, composer.passes.length - 1)
    }
    this.focus.set(distance, blur)
  }
  private dropFocus() {
    if (!this.focus) return
    this.composer?.removePass(this.focus)
    this.focus.dispose()
    this.focus = undefined
  }

  render(dt: number) {
    if (this.composer) this.composer.render(dt)
    else this.renderer.render(this.scene, this.camera)
  }

  private release() {
    this.dropFocus()
    if (this.composer) {
      this.composer.passes.forEach((pass) => pass.dispose())
      this.composer.dispose()
    }
    this.composer = undefined
    this.ao = undefined
  }
  dispose() {
    this.release()
    this.status = 'disposed'
    this.quality = undefined
  }
}
