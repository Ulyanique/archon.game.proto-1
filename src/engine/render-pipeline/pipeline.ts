import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'
import type { Quality } from '../../game/store'
import { CONTACT_AO, ContactAOPass } from './contact-ao'
import { FinishPass, GLOW_LEVELS } from './finish'
import { FocusPass } from './focus'
import { temporalAOEnabled } from './temporal-ao'
import { jitterOffset, TAAU_SCALE, TemporalAAResolvePass, taauFlagEnabled } from './temporal-aa'

export class WorldRenderPipeline {
  composer?: EffectComposer
  ao?: ContactAOPass
  private focus?: FocusPass
  private finish?: FinishPass
  private taaResolve?: TemporalAAResolvePass
  private readonly jitterScratch = new THREE.Matrix4()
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
    const ao = (this.ao = new ContactAOPass(this.scene, this.camera, profile.scale, temporalAOEnabled()))
    ao.updateGtaoMaterial({ samples: profile.samples })
    composer.addPass(ao)
    const finish = (this.finish = new FinishPass(GLOW_LEVELS[quality]))
    composer.addPass(finish)
    if (taauFlagEnabled(quality)) {
      // TAAU: цепочка ниже дисплейного разрешения, временное разрешение последним.
      const resolve = (this.taaResolve = new TemporalAAResolvePass(this.camera))
      resolve.setDepthSource(ao)
      composer.addPass(resolve)
    } else {
      // MSAA в beauty не сглаживает алиасинг шейдеров: края теней, листву и блики.
      // SMAA стоит последним, уже после ACES/sRGB в FinishPass, где он спроектирован работать.
      composer.addPass(new SMAAPass())
    }
    this.status = 'active'
    this.resize(this.width, this.height, this.pixelRatio)
  }

  resize(width: number, height: number, pixelRatio: number) {
    this.width = Math.max(1, Math.floor(width))
    this.height = Math.max(1, Math.floor(height))
    this.pixelRatio = Math.max(0.5, Math.min(2, pixelRatio))
    if (!this.composer) return
    this.composer.setPixelRatio(this.pixelRatio * (this.taaResolve ? TAAU_SCALE : 1))
    this.composer.setSize(this.width, this.height)
    if (this.taaResolve) {
      this.taaResolve.setDisplaySize(
        Math.max(1, Math.round(this.width * this.pixelRatio)),
        Math.max(1, Math.round(this.height * this.pixelRatio)),
      )
    }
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
      // Перед FinishPass: размываем линейный свет, а не готовую картинку.
      // SMAA всегда последний, поэтому «перед последним» больше не равно «перед FinishPass».
      const at = this.finish ? composer.passes.indexOf(this.finish) : composer.passes.length - 1
      composer.insertPass(this.focus, at >= 0 ? at : composer.passes.length - 1)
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
    if (!this.composer) {
      this.renderer.render(this.scene, this.camera)
      return
    }
    const resolve = this.taaResolve
    if (!resolve) {
      this.composer.render(dt)
      return
    }
    // Джиттер камеры на этот кадр: Halton-смещение проекции в долях пикселя низкого
    // разрешения. Проекция восстанавливается сразу после кадра — вне composer её никто не видит.
    this.jitterScratch.copy(this.camera.projectionMatrix)
    const [jx, jy] = jitterOffset(resolve.frame)
    const elements = this.camera.projectionMatrix.elements
    // Амплитуда 0.5px: полная полупиксельная сетка на истории с глубиной ниже
    // дисплейного разрешения даёт ползущие края в покое (замер стенда: 2.54% пикселей).
    elements[8] += jx / Math.max(1, Math.round(this.width * this.pixelRatio * TAAU_SCALE))
    elements[9] += jy / Math.max(1, Math.round(this.height * this.pixelRatio * TAAU_SCALE))
    this.composer.render(dt)
    this.camera.projectionMatrix.copy(this.jitterScratch)
  }

  private release() {
    this.dropFocus()
    if (this.composer) {
      this.composer.passes.forEach((pass) => pass.dispose())
      this.composer.dispose()
    }
    this.composer = undefined
    this.ao = undefined
    this.finish = undefined
    this.taaResolve = undefined
  }
  dispose() {
    this.release()
    this.status = 'disposed'
    this.quality = undefined
  }
}
