import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GraphMaterial } from '../../engine/material-graph/material'
import { sphereMesh } from '../../engine/mesh/primitives'
import { polyToGeometry } from '../../engine/mesh/to-geometry'
import type { MaterialBaker } from '../../engine/material-graph/bake'
import type { Preview } from './catalog'

const aces = (x: number) => Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)))
const encode = (x: number) => Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055))

/** Миниатюры рисует тот же рендер, что и вьюпорт: второго контекста WebGL нет, вид совпадает со сценой. */
export class Thumbnails {
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(28, 1, 0.01, 200)
  private readonly environment: THREE.Texture
  private readonly cache = new WeakMap<object, Promise<string>>()
  private readonly clay = new THREE.MeshStandardMaterial({ color: '#a9a59b', roughness: 0.7 })
  private queue: Promise<unknown> = Promise.resolve()
  private closed = false

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly baker: MaterialBaker) {
    const generator = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment()
    this.environment = generator.fromScene(room, 0.04).texture
    room.dispose()
    generator.dispose()
    this.scene.environment = this.environment
    this.scene.environmentIntensity = 0.45
    const key = new THREE.DirectionalLight('#fff3de', 2.6)
    key.position.set(-2, 3, 2.5)
    this.scene.add(key)
  }
  get(preview: NonNullable<Preview>, size = 112): Promise<string> {
    const key = 'graph' in preview ? preview.graph : 'mesh' in preview ? preview.mesh : preview
    let result = this.cache.get(key)
    if (!result) {
      // По одной за раз и с уступкой кадру: открытие библиотеки не подвешивает студию.
      result = this.queue.then(() => new Promise((resolve) => setTimeout(resolve, 0))).then(() => (this.closed ? '' : this.draw(preview, size)))
      this.queue = result.catch(() => undefined)
      result.catch(() => this.cache.delete(key))
      this.cache.set(key, result)
    }
    return result
  }
  private async draw(preview: NonNullable<Preview>, size: number): Promise<string> {
    if ('swatch' in preview) return ''
    let subject: THREE.Object3D, release = () => {}
    if ('graph' in preview) {
      const material = new GraphMaterial(preview.graph, { baker: this.baker, size: 256 }), { geometry } = polyToGeometry({ ...sphereMesh(0.75, 40, 24), smooth: 60 })
      subject = new THREE.Mesh(geometry, material)
      release = () => { material.dispose(); geometry.dispose() }
    } else if ('mesh' in preview) {
      const { geometry } = polyToGeometry(preview.mesh)
      subject = new THREE.Mesh(geometry, this.clay)
      release = () => geometry.dispose()
    } else subject = await preview.load()
    if (this.closed) { release(); return '' }
    this.scene.add(subject)
    subject.updateWorldMatrix(true, true)
    const box = new THREE.Box3().setFromObject(subject), center = box.getCenter(new THREE.Vector3()), radius = Math.max(0.05, box.getSize(new THREE.Vector3()).length() / 2)
    this.camera.position.copy(center).add(new THREE.Vector3(0.62, 0.46, 1).normalize().multiplyScalar(radius / Math.sin(THREE.MathUtils.degToRad(14)) * ('graph' in preview ? 0.62 : 0.98)))
    this.camera.near = radius * 0.05; this.camera.far = radius * 20
    this.camera.updateProjectionMatrix()
    this.camera.lookAt(center)
    const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: 4 })
    const { renderer } = this, previous = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.enabled
    try {
      renderer.shadowMap.enabled = false
      renderer.setClearColor('#000000', 0)
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(this.scene, this.camera)
      const half = new Uint16Array(size * size * 4)
      renderer.readRenderTargetPixels(target, 0, 0, size, size, half)
      return this.toImage(half, size)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.setClearColor(color, alpha)
      renderer.shadowMap.enabled = shadows
      subject.removeFromParent()
      release()
      target.dispose()
    }
  }
  private toImage(half: Uint16Array, size: number): string {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const context = canvas.getContext('2d')!, image = context.createImageData(size, size), read = THREE.DataUtils.fromHalfFloat
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const from = ((size - 1 - y) * size + x) * 4, to = (y * size + x) * 4, alpha = Math.min(1, read(half[from + 3])), factor = alpha > 0 ? 1 / alpha : 0
      for (let c = 0; c < 3; c++) image.data[to + c] = encode(aces(read(half[from + c]) * factor))
      image.data[to + 3] = Math.round(alpha * 255)
    }
    context.putImageData(image, 0, 0)
    return canvas.toDataURL('image/png')
  }
  dispose() { this.closed = true; this.environment.dispose(); this.clay.dispose() }
}
