import * as THREE from 'three'
import type { WallOpening, WallShape } from '../../../engine/scene/types'
import { patchObjects } from '../../state/commands'
import { setStudio, studio, toast } from '../../state/store'
import { Preview } from './preview'
import type { ToolContext, ViewportTool } from './types'

export const OPENINGS = { door: { label: 'Дверь', width: 1, height: 2.1, y: 0 }, window: { label: 'Окно', width: 1.4, height: 1.2, y: 0.9 }, hole: { label: 'Проём', width: 1.2, height: 1.2, y: null } } as const
const overlaps = (wall: WallShape, o: Omit<WallOpening, 'id'>) => wall.openings.some((item) => o.x < item.x + item.width && o.x + o.width > item.x && o.y < item.y + item.height && o.y + o.height > item.y)

/** Окна и двери ставятся щелчком по стене: призрак показывает точное место, пересечения запрещены. */
export class OpeningTool implements ViewportTool {
  hint = 'Щёлкните по стене. Вид проёма — на панели снизу'
  private readonly preview: Preview
  private ghost: { id: string; opening: Omit<WallOpening, 'id'>; free: boolean } | null = null
  constructor(private readonly context: ToolContext) { this.preview = new Preview(context.overlay, context.invalidate) }
  move(event: PointerEvent) {
    this.ghost = null
    this.context.picker.aim(event)
    const hit = this.context.picker.surface(), item = hit && this.context.view.objects.get(hit.id), wall = item?.source.wall
    if (!hit || !item || !wall) { this.preview.hide(); return setStudio({ hint: this.hint }) }
    const local = item.root.worldToLocal(hit.point.clone()), kind = studio().openingKind, size = OPENINGS[kind], step = studio().snap && !event.shiftKey ? 0.1 : 0.001
    const width = Math.min(size.width, wall.length), height = Math.min(size.height, wall.height), snap = (value: number) => Math.round(Math.round(value / step) * step * 1e4) / 1e4
    const x = THREE.MathUtils.clamp(snap(local.x - width / 2), 0, wall.length - width)
    const y = THREE.MathUtils.clamp(size.y ?? snap(local.y - height / 2), 0, wall.height - height)
    const opening = { kind, x, y, width, height }, free = !overlaps(wall, opening), z = (Math.sign(local.z) || 1) * (wall.thickness / 2 + 0.01)
    this.ghost = { id: hit.id, opening, free }
    this.preview.loop([[x, y], [x + width, y], [x + width, y + height], [x, y + height]].map(([px, py]) => new THREE.Vector3(px, py, z).applyMatrix4(item.root.matrixWorld)))
    setStudio({ hint: free ? `${size.label} · слева ${x.toFixed(2)} м · справа ${(wall.length - x - width).toFixed(2)} м` : 'Здесь уже есть проём' })
  }
  down(event: PointerEvent) {
    this.move(event)
    if (!this.ghost) return
    if (!this.ghost.free) return toast('Проёмы не должны пересекаться')
    const { id, opening } = this.ghost
    patchObjects([id], `Добавить: ${OPENINGS[opening.kind].label}`, (object) => { const used = new Set(object.wall!.openings.map((item) => item.id)); let index = 1; while (used.has(`opening-${index}`)) index++; object.wall = { ...object.wall!, openings: [...object.wall!.openings, { ...opening, id: `opening-${index}` }] } })
    setStudio({ selection: [id] })
  }
  up() {}
  cancel() { this.ghost = null; this.preview.hide() }
}
