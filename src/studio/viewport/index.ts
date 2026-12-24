import * as THREE from 'three'
import type { Vec3 } from '../../engine/scene/types'
import { addObject, duplicateObjects, patchObjects, withDescendants, type NewObject } from '../state/commands'
import { objectById, setStudio, settle, studio, useStudio, type StudioState } from '../state/store'
import { decompose, localMatrix, worldMatrix } from '../state/transforms'
import { Gizmo, type GizmoMode } from './gizmo'
import { Markers } from './markers'
import { MeshEditor } from './mesh-editor'
import { Navigation } from './navigation'
import { Outline } from './outline'
import { Picker } from './picker'
import { Stage, type StageQuality } from './stage'
import { DrawTool } from './tools/draw'
import { OpeningTool } from './tools/opening'
import { PushTool } from './tools/push'
import type { ToolContext, ViewportTool } from './tools/types'
import { WallTool } from './tools/wall'

const GIZMO: Partial<Record<StudioState['tool'], GizmoMode>> = { move: 'translate', rotate: 'rotate', scale: 'scale' }

/** Связывает состояние студии с трёхмерным видом. React сюда не заходит: кадры не зависят от интерфейса. */
export class StudioViewport {
  readonly stage: Stage
  readonly navigation: Navigation
  readonly picker: Picker
  readonly mesh: MeshEditor
  private readonly markers: Markers
  private readonly outline: Outline
  private readonly gizmo: Gizmo
  private readonly tools: Partial<Record<StudioState['tool'], ViewportTool>>
  private readonly start = new Map<string, THREE.Matrix4>()
  private hovered: string | null = null
  private press: { x: number; y: number; event: PointerEvent; boxed: boolean } | null = null
  private readonly marquee = document.createElement('div')
  private readonly cleanup: (() => void)[] = []
  private statusAt = 0

  constructor(private readonly canvas: HTMLCanvasElement, quality: StageQuality) {
    this.stage = new Stage(canvas, quality)
    const { view, camera, overlay, invalidate } = this.stage
    this.markers = new Markers(view)
    this.outline = new Outline(view)
    overlay.add(this.markers.root, this.outline.root)
    this.gizmo = new Gizmo(camera, canvas, overlay, invalidate)
    this.navigation = new Navigation(camera, canvas, invalidate)
    this.picker = new Picker(camera, canvas, view, this.markers)
    this.mesh = new MeshEditor(view, this.picker, camera, canvas)
    overlay.add(this.mesh.root)
    const context: ToolContext = { picker: this.picker, view, overlay, camera, canvas, invalidate }
    this.tools = { wall: new WallTool(context), opening: new OpeningTool(context), push: new PushTool(context), draw: new DrawTool(context) }
    this.marquee.className = 'st-marquee'
    canvas.parentElement!.append(this.marquee)
    this.bindGizmo()
    this.bindPointer()
    this.stage.onFrame = (dt) => this.navigation.update(dt)
    this.stage.onBeforeRender = () => this.flush()
    this.stage.onModel = () => { this.stale = true }
    this.stage.onRendered = ({ triangles, calls }) => { const now = performance.now(); if (now - this.statusAt < 300) return; this.statusAt = now; const status = { objects: studio().document?.objects.length ?? 0, triangles, calls }; if (JSON.stringify(status) !== JSON.stringify(studio().status)) setStudio({ status }) }
    this.cleanup.push(useStudio.subscribe((state, previous) => this.react(state, previous)))
    this.react(studio(), null)
  }

  private react(state: StudioState, previous: StudioState | null) {
    const changed = (key: keyof StudioState) => !previous || state[key] !== previous[key]
    if (changed('play')) { this.stage.paused = state.play === 'playing'; this.stage.invalidate() }
    if (changed('tool') || changed('editing') || changed('play')) { if (previous) this.tools[previous.tool]?.cancel(); this.hovered = null; setStudio({ hint: this.tools[state.tool]?.hint ?? '' }) }
    if (['document', 'selection', 'tool', 'space', 'snap', 'editing', 'element', 'elements'].some((key) => changed(key as keyof StudioState))) { this.stale = true; this.stage.invalidate() }
  }
  private stale = true
  private shownScene: string | null = null
  /** Приводит вид к состоянию студии. Вызывается перед кадром и там, где нужен точный ответ сразу. */
  flush() {
    if (!this.stale) return
    this.stale = false
    const { document } = studio()
    if (!document) return
    this.stage.sync(document)
    this.refresh()
    if (this.shownScene !== document.id) { this.shownScene = document.id; this.frameAll() }
  }
  private refresh() {
    const { document, selection, editing } = studio()
    if (!document) return
    this.markers.sync(document, selection)
    this.markers.root.visible = !editing
    this.outline.show(editing ? [] : selection, editing || this.tools[studio().tool] ? null : this.hovered)
    this.mesh.sync()
    this.placeGizmo()
    this.stage.invalidate()
  }
  private placeGizmo() {
    const { document, selection, tool, space, snap, editing } = studio(), mode = GIZMO[tool]
    if (this.gizmo.dragging) return
    if (!mode || !document) return this.gizmo.detach()
    if (editing) { const pivot = this.mesh.pivot(); return pivot ? this.gizmo.attach(pivot.position, pivot.rotation, mode, space, snap) : this.gizmo.detach() }
    const items = selection.map((id) => objectById(document, id)).filter((item) => item && !item.locked)
    if (!items.length) return this.gizmo.detach()
    const position = new THREE.Vector3(), rotation = new THREE.Quaternion(), at = new THREE.Vector3()
    for (const item of items) position.add(at.setFromMatrixPosition(worldMatrix(document, item!)))
    position.divideScalar(items.length)
    if (items.length === 1) worldMatrix(document, items[0]!).decompose(at, rotation, new THREE.Vector3())
    this.gizmo.attach(position, space === 'local' || mode === 'scale' ? rotation : new THREE.Quaternion(), mode, space, snap)
  }
  private bindGizmo() {
    this.gizmo.onStart = () => {
      const { document, selection, editing } = studio()
      this.start.clear()
      if (editing) return this.mesh.begin()
      if (!document) return
      // Shift в начале перетаскивания — копия, как в Unreal Alt-перетаскивание.
      const ids = this.duplicateOnDrag ? duplicateObjects(selection, [0, 0, 0]) : selection
      const current = studio().document!
      const all = new Set(ids)
      for (const id of ids) { const object = objectById(current, id); if (object && !object.locked && !(object.parent && all.has(object.parent))) this.start.set(id, worldMatrix(current, object)) }
    }
    this.gizmo.onChange = (delta, mode) => {
      const { document, editing } = studio()
      if (editing) return this.mesh.transform(delta)
      if (!document) return
      const next = new Map<string, ReturnType<typeof decompose>>()
      for (const [id, matrix] of this.start) {
        const object = objectById(document, id)
        if (!object) continue
        const world = delta.clone().multiply(matrix), parent = objectById(document, object.parent)
        next.set(id, decompose(parent ? world.premultiply(worldMatrix(document, parent).invert()) : world))
      }
      const label = mode === 'translate' ? 'Переместить' : mode === 'rotate' ? 'Повернуть' : 'Масштаб'
      patchObjects([...next.keys()], label, (object) => { const value = next.get(object.id)!; object.position = value.position; if (mode !== 'translate') object.rotation = value.rotation; if (mode === 'scale') object.scale = value.scale.map((item) => (Math.abs(item) < 0.001 ? 0.001 : item)) as Vec3 }, 'gizmo')
    }
    this.gizmo.onEnd = () => { if (studio().editing) this.mesh.end(); else settle(); this.placeGizmo() }
  }
  private get duplicateOnDrag() { return !!this.press?.event.shiftKey || this.shift }
  private shift = false

  private bindPointer() {
    const on = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void) => { this.canvas.addEventListener(type, handler); this.cleanup.push(() => this.canvas.removeEventListener(type, handler)) }
    this.canvas.tabIndex = -1
    on('pointerdown', (event) => {
      this.canvas.focus({ preventScroll: true })
      this.shift = event.shiftKey
      if (event.button !== 0 || event.altKey || this.navigation.active || this.gizmo.dragging || this.gizmo.hovered) return
      const tool = this.tools[studio().tool]
      if (tool && !studio().editing) { this.canvas.setPointerCapture(event.pointerId); return tool.down(event) }
      this.press = { x: event.clientX, y: event.clientY, event, boxed: false }
      this.canvas.setPointerCapture(event.pointerId)
    })
    on('pointermove', (event) => {
      if (this.navigation.active || this.gizmo.dragging) return
      const tool = this.tools[studio().tool]
      if (tool && !studio().editing) return tool.move(event)
      if (this.press) return this.dragBox(event)
      if (!studio().editing && event.buttons === 0) this.hover(event)
    })
    on('pointerup', (event) => {
      const tool = this.tools[studio().tool]
      if (tool && !studio().editing) return tool.up(event)
      const press = this.press
      this.press = null
      this.marquee.style.display = 'none'
      if (!press) return
      if (press.boxed) this.selectBox(press, event)
      else if (studio().editing) this.mesh.click(event)
      else this.click(event)
    })
    on('pointercancel', () => { this.press = null; this.marquee.style.display = 'none' })
    on('dblclick', (event) => {
      if (studio().editing || this.tools[studio().tool]) return
      const id = this.under(event)
      if (!id) return
      // Первый двойной щелчок входит в группу, следующий — в правку сетки.
      if (studio().selection[0] !== id) return setStudio({ selection: [id] })
      const object = objectById(studio().document, id)
      if (object?.kind === 'mesh') setStudio({ editing: id, elements: [], tool: 'move' })
      else if (object?.kind === 'procedural') setStudio({ graph: { type: 'geometry', id } })
    })
    on('pointerleave', () => { if (this.hovered) { this.hovered = null; this.refresh() } })
  }
  private under(event: { clientX: number; clientY: number }): string | null {
    this.picker.aim(event)
    return this.picker.marker() ?? this.picker.surface({ ignore: (id) => objectById(studio().document, id)?.locked === true })?.id ?? null
  }
  /** Щелчок выбирает верхнюю группу, пока пользователь не вошёл внутрь неё. */
  private promote(id: string): string {
    const { document, selection } = studio(), chain = [id]
    for (let object = objectById(document, id); object?.parent; object = objectById(document, object.parent)) chain.push(object.parent)
    const inside = chain.findIndex((item) => selection.includes(item))
    if (inside >= 0) return chain[inside]
    const siblings = new Set(selection.map((item) => objectById(document, item)?.parent).filter(Boolean))
    return chain.find((item) => siblings.has(objectById(document, item)?.parent)) ?? chain[chain.length - 1]
  }
  private hover(event: PointerEvent) {
    const now = performance.now()
    if (now - this.hoverAt < 40) return
    this.hoverAt = now
    const raw = this.under(event), id = raw && this.promote(raw)
    if (id !== this.hovered) { this.hovered = id; this.refresh() }
  }
  private hoverAt = 0
  private click(event: PointerEvent) {
    const raw = this.under(event), id = raw && this.promote(raw), { selection } = studio(), many = event.shiftKey || event.ctrlKey || event.metaKey
    if (!id) { if (!many) setStudio({ selection: [] }); return }
    setStudio({ selection: many ? (selection.includes(id) ? selection.filter((item) => item !== id) : [...selection, id]) : [id], panel: 'object' })
  }
  private dragBox(event: PointerEvent) {
    const press = this.press!
    if (!press.boxed && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 5) return
    press.boxed = true
    const box = this.canvas.getBoundingClientRect(), style = this.marquee.style
    style.display = 'block'
    style.left = `${Math.min(press.x, event.clientX) - box.left}px`; style.top = `${Math.min(press.y, event.clientY) - box.top}px`
    style.width = `${Math.abs(event.clientX - press.x)}px`; style.height = `${Math.abs(event.clientY - press.y)}px`
  }
  private selectBox(press: { x: number; y: number }, event: PointerEvent) {
    const box = this.canvas.getBoundingClientRect()
    const x0 = Math.min(press.x, event.clientX) - box.left, x1 = Math.max(press.x, event.clientX) - box.left, y0 = Math.min(press.y, event.clientY) - box.top, y1 = Math.max(press.y, event.clientY) - box.top
    const many = event.shiftKey || event.ctrlKey || event.metaKey, { document, editing, selection } = studio()
    if (editing) return this.mesh.box(x0, y0, x1, y1, many)
    const found = new Set(many ? selection : []), at = new THREE.Vector3(), bounds = new THREE.Box3()
    for (const object of document?.objects ?? []) {
      if (object.locked || object.hidden || object.parent) continue
      const root = this.stage.view.objects.get(object.id)?.root
      if (!root) continue
      bounds.setFromObject(root)
      if (bounds.isEmpty()) root.getWorldPosition(at); else bounds.getCenter(at)
      at.project(this.stage.camera)
      const x = ((at.x + 1) / 2) * box.width, y = ((1 - at.y) / 2) * box.height
      if (at.z < 1 && x >= x0 && x <= x1 && y >= y0 && y <= y1) found.add(object.id)
    }
    setStudio({ selection: [...found] })
  }

  key(event: KeyboardEvent): boolean { return this.tools[studio().tool]?.key?.(event) ?? false }
  get navigating() { return this.navigation.active }

  /** Ставит новый объект под курсор или перед камерой. */
  place(item: NewObject, pointer?: { clientX: number; clientY: number }): string {
    this.flush()
    const box = this.canvas.getBoundingClientRect()
    this.picker.aim(pointer ?? { clientX: box.left + box.width / 2, clientY: box.top + box.height * 0.6 })
    const point = this.picker.place()?.point ?? this.navigation.target.clone().setY(0)
    if (studio().snap) { point.x = Math.round(point.x * 10) / 10; point.z = Math.round(point.z * 10) / 10 }
    if (item.object.kind === 'light') point.y += 2.4
    else if (item.object.kind === 'sound') point.y += 1
    return addObject(item, point.toArray().map((value) => Math.round(value * 1e4) / 1e4) as Vec3)
  }
  objectAt(pointer: { clientX: number; clientY: number }): string | null { return this.under(pointer) }
  slotAt(pointer: { clientX: number; clientY: number }): { id: string; slot: number } | null {
    this.picker.aim(pointer)
    const hit = this.picker.surface(), view = hit && this.stage.view.objects.get(hit.id)
    if (!hit || !view?.poly || hit.face === null) return hit ? { id: hit.id, slot: 0 } : null
    const groups = view.poly.geometry.groups, triangle = view.poly.triangleFace.indexOf(hit.face) * 3
    const group = groups.findIndex((item) => triangle >= item.start && triangle < item.start + item.count)
    return { id: hit.id, slot: view.poly.slots[Math.max(0, group)] }
  }
  private bounds(ids: Iterable<string>): THREE.Box3 {
    const box = new THREE.Box3(), at = new THREE.Vector3()
    for (const id of ids) { const root = this.stage.view.objects.get(id)?.root; if (!root) continue; const own = new THREE.Box3().setFromObject(root); if (own.isEmpty()) own.setFromCenterAndSize(root.getWorldPosition(at), new THREE.Vector3(1, 1, 1)); box.union(own) }
    return box
  }
  focus() {
    this.flush()
    const { document, selection, editing } = studio()
    if (!document) return
    const pivot = editing ? this.mesh.pivot() : null
    if (pivot) return this.navigation.focus(pivot.position, 1)
    if (!selection.length) return this.frameAll()
    const box = this.bounds(withDescendants(document, selection))
    if (!box.isEmpty()) this.navigation.focus(box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3()).length() / 2)
  }
  private frameAll() {
    const { document } = studio()
    if (!document) return
    const box = this.bounds(document.objects.filter((item) => !item.hidden && item.kind !== 'light').map((item) => item.id))
    // Огромная земля не должна отодвигать камеру от места действия.
    if (!box.isEmpty()) this.navigation.focus(new THREE.Vector3(0, 1.2, 0), Math.min(9, box.getSize(new THREE.Vector3()).length() / 2))
  }
  drop(ids: readonly string[]) {
    this.flush()
    const { document } = studio()
    if (!document) return
    const skip = withDescendants(document, ids), down = new THREE.Raycaster()
    const heights = new Map<string, number>()
    for (const id of ids) {
      const box = this.bounds([id])
      if (box.isEmpty()) continue
      const center = box.getCenter(new THREE.Vector3())
      down.set(new THREE.Vector3(center.x, box.max.y + 0.01, center.z), new THREE.Vector3(0, -1, 0))
      const hit = down.intersectObject(this.stage.view.root, true).find((item) => { for (let node: THREE.Object3D | null = item.object; node; node = node.parent) if (skip.has(node.userData.sceneId as string)) return false; return item.point.y < box.max.y })
      heights.set(id, (hit?.point.y ?? 0) - box.min.y)
    }
    const { objects } = document
    const next = new Map([...heights].map(([id, shift]) => { const object = objects.find((item) => item.id === id)!, parent = objectById(document, object.parent), world = worldMatrix(document, object).premultiply(new THREE.Matrix4().makeTranslation(0, shift, 0)); return [id, decompose(parent ? world.premultiply(worldMatrix(document, parent).invert()) : world).position] }))
    patchObjects([...next.keys()], 'Поставить на поверхность', (object) => { object.position = next.get(object.id)! })
  }
  /** Матрица объекта в мире — для экспорта и тестов. */
  matrix(id: string) { const { document } = studio(), object = objectById(document, id); return document && object ? worldMatrix(document, object) : localMatrix({ id: '', name: '', kind: 'group', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] }) }
  dispose() { for (const clean of this.cleanup) clean(); for (const tool of Object.values(this.tools)) tool.cancel(); this.navigation.dispose(); this.gizmo.dispose(); this.marquee.remove(); this.stage.dispose() }
}
