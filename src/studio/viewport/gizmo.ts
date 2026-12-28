import * as THREE from 'three'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'

export type GizmoMode = 'translate' | 'rotate' | 'scale'
/** Обёртка над манипулятором: сообщает матрицу изменения относительно начала перетаскивания. */
export class Gizmo {
  private readonly pivot = new THREE.Object3D()
  private readonly controls: TransformControls
  private readonly start = new THREE.Matrix4()
  dragging = false
  onStart: () => void = () => {}
  onChange: (delta: THREE.Matrix4, mode: GizmoMode) => void = () => {}
  onEnd: () => void = () => {}

  constructor(camera: THREE.Camera, element: HTMLElement, overlay: THREE.Scene, invalidate: () => void) {
    this.controls = new TransformControls(camera, element)
    this.controls.setSize(0.85)
    overlay.add(this.pivot, this.controls.getHelper())
    this.controls.addEventListener('change', invalidate)
    this.controls.addEventListener('dragging-changed', (event) => {
      this.dragging = event.value as boolean
      if (this.dragging) { this.pivot.updateMatrixWorld(); this.start.copy(this.pivot.matrixWorld).invert(); this.onStart() } else this.onEnd()
    })
    this.controls.addEventListener('objectChange', () => { this.pivot.updateMatrixWorld(); this.onChange(this.pivot.matrixWorld.clone().multiply(this.start), this.controls.getMode() as GizmoMode) })
  }
  attach(position: THREE.Vector3, rotation: THREE.Quaternion, mode: GizmoMode, space: 'world' | 'local', snap: boolean) {
    if (this.dragging) return
    this.pivot.position.copy(position); this.pivot.quaternion.copy(rotation); this.pivot.scale.set(1, 1, 1)
    this.pivot.updateMatrixWorld()
    this.controls.setMode(mode)
    this.controls.setSpace(mode === 'scale' ? 'local' : space)
    this.controls.setTranslationSnap(snap ? 0.1 : null)
    this.controls.setRotationSnap(snap ? THREE.MathUtils.degToRad(15) : null)
    this.controls.setScaleSnap(snap ? 0.1 : null)
    this.controls.attach(this.pivot)
    this.controls.enabled = true
  }
  detach() { if (!this.dragging) { this.controls.detach(); this.controls.enabled = false } }
  /** Курсор уже над осью: клик принадлежит манипулятору. */
  get hovered() { return this.controls.enabled && !!this.controls.axis }
  dispose() { this.controls.dispose() }
}
