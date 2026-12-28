import * as THREE from 'three'

/** Слой, которого не видит ни одна камера: светят не сами светильники, а ячейки пула. */
const HIDDEN_LAYER = 5
/** Дальше по высоте — уже другой этаж. */
const OTHER_FLOOR = 6.5
interface Slot { light: THREE.PointLight; source: THREE.PointLight | null; level: number }
interface Entry { light: THREE.PointLight; missing: number }

/**
 * Каждая смена числа источников заставляет видеокарту пересобрать все шейдеры мира, а каждый
 * лишний источник считается в каждом пикселе. Поэтому светильники помещений (бункер, терминалы,
 * подъезд) остаются описанием, а светят общие ячейки: ближайшие и самые заметные. Остальные
 * ячейки того же пула достаются уличным лампам (`engine-methods/update-lights.ts`).
 */
export class LightBudget {
  private readonly slots: Slot[]
  private readonly entries = new Map<string, Entry>()
  private wait = 0
  private usable = 0
  private readonly at = new THREE.Vector3()
  constructor(private readonly root: THREE.Object3D, lights: readonly THREE.PointLight[]) {
    this.slots = lights.map((light) => ({ light, source: null, level: 0 }))
  }
  /** Сколько ячеек включено при выбранном качестве. Меняется только в настройках. */
  setActive(count: number) {
    this.usable = Math.min(count, this.slots.length)
    this.slots.forEach((slot, i) => {
      slot.light.visible = i < this.usable
      if (i >= this.usable) slot.source = null
    })
  }
  get sources() { return this.entries.size }
  /** Ячейка занята светильником помещения; уличные лампы её не трогают. */
  holds(index: number) { return !!this.slots[index]?.source }

  /** Передаёт пулу все точечные светильники объекта. Их силу и видимость по-прежнему меняет владелец. */
  adopt(object: THREE.Object3D) {
    object.traverse((node) => {
      const light = node as THREE.PointLight
      if (!light.isPointLight || this.entries.has(light.uuid)) return
      if (light.layers.mask !== 1) return // источники вида от первого лица живут в своём слое
      light.layers.set(HIDDEN_LAYER)
      this.entries.set(light.uuid, { light, missing: 0 })
    })
  }
  private lit(light: THREE.PointLight) {
    if (light.intensity <= 0.001) return false
    let node: THREE.Object3D | null = light, last: THREE.Object3D = light
    while (node) {
      if (!node.visible) return false
      last = node
      node = node.parent
    }
    return last === this.root
  }
  private choose(camera: THREE.Vector3, share: number) {
    const found: { light: THREE.PointLight; score: number }[] = []
    for (const [id, entry] of this.entries) {
      let top: THREE.Object3D = entry.light
      while (top.parent) top = top.parent
      // Объект мог ещё не попасть в сцену: забываем его, только если он не появился за две секунды.
      if (top !== this.root) {
        if (++entry.missing > 10) this.entries.delete(id)
        continue
      }
      entry.missing = 0
      if (!this.lit(entry.light)) continue
      const distance = entry.light.getWorldPosition(this.at).distanceTo(camera)
      if (distance > entry.light.distance + 26) continue
      // Через перекрытие лампа не светит: иначе бункер под ногами отбирал ячейки у уличных фонарей.
      if (Math.abs(this.at.y - camera.y) > OTHER_FLOOR) continue
      const held = this.slots.some((slot) => slot.source === entry.light)
      // Разница высот почти всегда означает перекрытие между лампой и глазом.
      const score = distance + Math.abs(this.at.y - camera.y) * 1.5 - Math.min(6, entry.light.intensity * 0.3) - (held ? 1.5 : 0)
      found.push({ light: entry.light, score })
    }
    found.sort((a, b) => a.score - b.score)
    const usable = this.slots.slice(0, this.usable)
    const wanted = new Set(found.slice(0, Math.round(this.usable * share)).map((item) => item.light))
    for (const slot of usable) {
      if (!slot.source) continue
      if (wanted.has(slot.source)) wanted.delete(slot.source)
      else slot.source = null
    }
    for (const light of wanted) {
      // Сначала тёмные ячейки: свет не «перелетает» из одного места в другое на глазах.
      const free = usable.filter((slot) => !slot.source).sort((a, b) => a.light.intensity - b.light.intensity)[0]
      if (!free) break
      free.source = light
      free.level = 0
    }
  }
  /** `share` — доля пула для помещений: 1 внутри, меньше на улице, где нужны фонари. */
  update(dt: number, camera: THREE.Vector3, share = 1) {
    this.wait -= dt
    if (this.wait <= 0) {
      this.wait = 0.2
      this.choose(camera, share)
    }
    for (const slot of this.slots) {
      const { source, light } = slot
      if (!source) continue
      slot.level += ((this.lit(source) ? 1 : 0) - slot.level) * Math.min(1, dt * 12)
      source.getWorldPosition(light.position)
      light.color.copy(source.color)
      light.distance = source.distance
      light.decay = source.decay
      light.intensity = source.intensity * slot.level
    }
  }
  /** Мгновенная раскладка: начало игры, загрузка, переход. */
  settle(camera: THREE.Vector3, share = 1) {
    this.choose(camera, share)
    for (const slot of this.slots) slot.level = 1
    this.update(0, camera, share)
    this.wait = 0.2
  }
}
