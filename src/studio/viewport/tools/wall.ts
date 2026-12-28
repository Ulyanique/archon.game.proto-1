import * as THREE from 'three'
import { baseObject } from '../../../engine/scene/create'
import type { SceneObject } from '../../../engine/scene/types'
import { addObject } from '../../state/commands'
import { setStudio, studio } from '../../state/store'
import { Preview } from './preview'
import type { ToolContext, ViewportTool } from './types'

export const wallDefaults = { height: 2.8, thickness: 0.2 }
const UP = new THREE.Vector3(0, 1, 0)

/** Концы осевых линий существующих стен: к ним прилипает новая стена, углы сходятся без щелей. */
function wallEnds(context: ToolContext): THREE.Vector3[] {
  const ends: THREE.Vector3[] = []
  for (const { source, root } of context.view.objects.values()) {
    if (!source.wall) continue
    const { length, thickness } = source.wall
    for (const x of [thickness / 2, length - thickness / 2]) ends.push(new THREE.Vector3(x, 0, 0).applyMatrix4(root.matrixWorld))
  }
  return ends
}

/** Стены рисуются щелчками, как линии: каждый отрезок — отдельный объект с проёмами. */
export class WallTool implements ViewportTool {
  hint = 'Щёлкайте, чтобы вести стену · Shift — без привязки · Enter — закончить'
  private readonly preview: Preview
  private start: THREE.Vector3 | null = null
  private end: THREE.Vector3 | null = null
  constructor(private readonly context: ToolContext) { this.preview = new Preview(context.overlay, context.invalidate) }

  private point(event: PointerEvent): THREE.Vector3 | null {
    this.context.picker.aim(event)
    const place = this.start ? this.context.picker.ground(this.start.y) : this.context.picker.place((id) => !!this.context.view.objects.get(id)?.source.wall)?.point
    if (!place) return null
    const point = place.clone(), free = event.shiftKey || !studio().snap
    if (this.start) point.y = this.start.y
    const end = wallEnds(this.context).filter((item) => Math.abs(item.y - point.y) < 0.6).sort((a, b) => a.distanceTo(point) - b.distanceTo(point))[0]
    if (!free && end && Math.hypot(end.x - point.x, end.z - point.z) < 0.4) return point.set(end.x, this.start?.y ?? end.y, end.z)
    if (free) return point
    if (this.start) {
      const delta = point.clone().sub(this.start), step = Math.PI / 12, angle = Math.round(Math.atan2(delta.z, delta.x) / step) * step, length = Math.round(Math.hypot(delta.x, delta.z) * 10) / 10
      return point.set(this.start.x + Math.cos(angle) * length, this.start.y, this.start.z + Math.sin(angle) * length)
    }
    return point.set(Math.round(point.x * 10) / 10, Math.abs(point.y) < 0.02 ? 0 : point.y, Math.round(point.z * 10) / 10)
  }
  move(event: PointerEvent) {
    const point = this.point(event)
    this.end = point
    if (!point) return this.preview.hide()
    const { height, thickness } = wallDefaults
    if (!this.start) { setStudio({ hint: this.hint }); return this.preview.box(point.clone().setY(point.y + height / 2), new THREE.Vector3(thickness, height, thickness), new THREE.Quaternion()) }
    const delta = point.clone().sub(this.start), length = delta.length()
    setStudio({ hint: `${length.toFixed(2)} м · ${Math.round(THREE.MathUtils.radToDeg(Math.atan2(-delta.z, delta.x)))}° · Enter — закончить` })
    if (length < 0.05) return this.preview.hide()
    this.preview.box(this.start.clone().add(point).multiplyScalar(0.5).setY(this.start.y + height / 2), new THREE.Vector3(length + thickness, height, thickness), new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-delta.z, delta.x)))
  }
  down(event: PointerEvent) {
    if (event.detail > 1) return this.finish()
    this.move(event)
    if (!this.end) return
    if (this.start) {
      const delta = this.end.clone().sub(this.start), length = delta.length()
      if (length < 0.1) return this.finish()
      const { height, thickness } = wallDefaults, direction = delta.divideScalar(length), from = this.start.clone().addScaledVector(direction, -thickness / 2)
      const like = [...(studio().document?.objects ?? [])].reverse().find((item) => item.kind === 'wall')
      const object: SceneObject = { ...baseObject('', 'Стена', 'wall'), rotation: [0, Math.round(THREE.MathUtils.radToDeg(Math.atan2(-direction.z, direction.x)) * 1e4) / 1e4, 0], wall: { length: Math.round((length + thickness) * 1e4) / 1e4, height, thickness, openings: [] }, slots: like?.slots ?? ['plaster', 'painted-metal', 'glass'], body: 'static' }
      addObject({ object, presets: like ? [] : ['plaster', 'painted-metal', 'glass'] }, [from.x, from.y, from.z])
    }
    this.start = this.end.clone()
  }
  up() {}
  private finish() { this.start = null; this.preview.hide(); setStudio({ hint: this.hint }) }
  key(event: KeyboardEvent) { if (event.code === 'Enter' || (event.code === 'Escape' && this.start)) { this.finish(); return true } return false }
  cancel() { this.finish(); this.end = null }
}
