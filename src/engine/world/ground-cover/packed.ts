import * as THREE from 'three'
import { coverGeometry, type CoverKind } from './kinds'
import { coverMaterial } from './material'

/**
 * Инстансы одного вида без дыр: снятый предмет заменяется последним, поэтому видеокарта рисует
 * ровно столько, сколько предметов стоит на земле. Владелец узнаёт о переезде по номеру.
 */
export class PackedInstances {
  readonly mesh: THREE.InstancedMesh
  /** Клетка и её внутренний номер для каждого занятого места. */
  private readonly owner: { places: number[]; slot: number }[] = []
  constructor(kind: CoverKind, coarse: boolean, readonly capacity: number) {
    const mesh = (this.mesh = new THREE.InstancedMesh(coverGeometry(kind, coarse), coverMaterial(kind, coarse), capacity))
    mesh.setColorAt(0, new THREE.Color(1, 1, 1))
    mesh.count = 0
    mesh.name = `cover:${kind}${coarse ? ':far' : ''}`
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.castShadow = false
    mesh.userData.cast = false
    // Травинка тоньше точки контактной тени: проход по ней дал бы только мерцание.
    mesh.userData.contactAO = false
  }
  get used() { return this.mesh.count }

  /** Место под предмет; `places` — список мест его клетки, он обновляется и при переездах. */
  add(places: number[], matrix: THREE.Matrix4, color: THREE.Color) {
    const { mesh } = this, at = mesh.count
    if (at >= this.capacity) return
    mesh.setMatrixAt(at, matrix)
    mesh.setColorAt(at, color)
    this.owner[at] = { places, slot: places.length }
    places.push(at)
    mesh.count++
    this.touch(at)
  }
  removeAll(places: number[]) {
    const { mesh, owner } = this, matrix = mesh.instanceMatrix.array as Float32Array, color = mesh.instanceColor!.array as Float32Array
    while (places.length) {
      const at = places.pop()!, last = --mesh.count
      if (at === last) continue
      matrix.copyWithin(at * 16, last * 16, last * 16 + 16)
      color.copyWithin(at * 3, last * 3, last * 3 + 3)
      const moved = (owner[at] = owner[last]!)
      moved.places[moved.slot] = at
      this.touch(at)
    }
    owner.length = mesh.count
  }
  private low = Infinity
  private high = -1
  private touch(at: number) { this.low = Math.min(this.low, at); this.high = Math.max(this.high, at) }
  /** На видеокарту уходит один отрезок со всеми изменениями кадра. */
  flush() {
    const from = this.low, to = Math.min(this.high, this.mesh.count - 1)
    this.low = Infinity; this.high = -1
    if (to < from) return
    for (const [attribute, size] of [[this.mesh.instanceMatrix, 16], [this.mesh.instanceColor!, 3]] as const) {
      attribute.addUpdateRange(from * size, (to - from + 1) * size)
      attribute.needsUpdate = true
    }
  }
  dispose() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    ;(this.mesh.material as THREE.Material).dispose()
    this.mesh.dispose()
  }
}
