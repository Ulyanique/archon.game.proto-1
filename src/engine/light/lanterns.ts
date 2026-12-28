import * as THREE from 'three'
import { hoursLeft, LANTERN_HOURS, LANTERN_ITEM, placedLanterns, withPlaced, withRefilled, withTaken, type Lantern } from '../../game/lanterns'
import { addItem, count, removeItem } from '../../game/logic'
import { G, useGame } from '../../game/store'
import { audio } from '../audio'
import { X } from '../ctx'
import { addInteract } from '../interact/registry'
import { mat } from '../materials'
import { isDriving } from '../vehicles'
import { lampMats } from '../world/lighting'
import { lanternModel, type LanternModel } from './lantern-model'
import { litLanterns } from './state'

/** Ключ точек взаимодействия. Фонари переживают выгрузку чанка: их владелец — игрок. */
const OWNER = 'lanterns'
const NEAR = 160
const down = new THREE.Vector3(0, -1, 0), ahead = new THREE.Vector3(), from = new THREE.Vector3()
const solid = (collider: { handle: number }) => { const kind = X.phys.owners.get(collider.handle)?.kind; return kind === 'static' || kind === 'terrain' }

/** Держит модели и свет в соответствии с флагами: загрузка, сон и перестановка идут одним путём. */
export class LanternField {
  private readonly models = new Map<string, LanternModel>()
  private wait = 0

  update(dt: number) {
    this.wait -= dt
    if (this.wait <= 0) { this.wait = 0.3; this.sync() }
    for (const [id, { light }] of this.models) if (light.userData.level > 0) light.intensity = light.userData.level * (1 + Math.sin(X.now * 9 + id.length * 7 + light.id) * 0.035 + Math.sin(X.now * 23 + light.id) * 0.02)
  }
  private sync() {
    const { flags, time } = G(), wanted = new Map(placedLanterns(flags).filter((item) => Math.hypot(item.x - X.player.pos.x, item.z - X.player.pos.z) < NEAR).map((item) => [item.id, item]))
    for (const id of this.models.keys()) if (!wanted.has(id)) this.remove(id)
    litLanterns.length = 0
    for (const [id, lantern] of wanted) {
      const model = this.models.get(id) ?? this.add(lantern), left = hoursLeft(lantern, time)
      // Последний час свет желтеет и слабеет: видно, что пора менять батарею.
      const level = left <= 0 ? 0 : 13 * Math.min(1, 0.35 + left * 0.65)
      model.light.userData.level = level
      if (!level) model.light.intensity = 0
      model.glass.material = level ? lampMats.amber : mat('dark')
      if (level) litLanterns.push(lantern)
    }
  }
  private add(lantern: Lantern) {
    const model = lanternModel()
    model.group.position.set(lantern.x, lantern.y, lantern.z)
    model.group.rotation.y = lantern.ry
    model.group.name = lantern.id
    X.scene.add(model.group)
    X.lightBudget?.adopt(model.light)
    this.models.set(lantern.id, model)
    const focus = new THREE.Vector3(lantern.x, lantern.y + 0.16, lantern.z), current = () => placedLanterns(G().flags).find((item) => item.id === lantern.id)
    addInteract(OWNER, {
      id: lantern.id, kind: 'device', radius: 0.8, pos: () => focus,
      prompt: () => {
        const item = current()
        if (!item) return null
        const left = hoursLeft(item, G().time)
        return left > 0 ? `Забрать фонарь (заряда на ${Math.max(1, Math.round(left))} ч)` : count('e_battery') > 0 ? 'Заменить батарею в фонаре' : 'Забрать пустой фонарь'
      },
      act: () => this.use(lantern.id),
    })
    return model
  }
  private use(id: string) {
    const { flags, time } = G(), lantern = placedLanterns(flags).find((item) => item.id === id)
    if (!lantern) return
    if (hoursLeft(lantern, time) <= 0 && count('e_battery') > 0) {
      const next = withRefilled(flags, id, time)
      if (!next) return
      removeItem('e_battery', 1)
      useGame.setState({ flags: next })
      audio.sfx('use')
      G().note(`Батарея заменена: света на ${LANTERN_HOURS} ч`, 'good')
    } else {
      const next = withTaken(flags, id, time)
      if (!next) return
      useGame.setState({ flags: next })
      addItem(LANTERN_ITEM, 1)
      audio.sfx('pickup')
    }
    this.sync()
  }
  /** Ставит фонарь перед игроком на то, что там есть: пол, стол, склон. */
  place() {
    const P = X.player, s = G()
    if (P.swimming || isDriving()) { s.note('Здесь фонарь не поставить', 'warn'); return }
    ahead.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw))
    from.set(P.pos.x, P.pos.y + 0.5, P.pos.z)
    const wall = X.phys.raycast(from, ahead, 1.5, P.body, solid), reach = wall ? Math.max(0.15, wall.dist - 0.25) : 1.15
    from.addScaledVector(ahead, reach)
    const floor = X.phys.raycast(from, down, 2.6, P.body, solid)
    if (!floor || floor.normal.y < 0.6) { s.note('Нужна ровная поверхность', 'warn'); return }
    const next = withPlaced(s.flags, { x: floor.point.x, y: floor.point.y, z: floor.point.z, ry: P.yaw }, s.time, count(LANTERN_ITEM))
    if (!next) { s.note('Больше фонарей не поставить: заберите старые', 'warn'); return }
    useGame.setState({ flags: next })
    removeItem(LANTERN_ITEM, 1)
    audio.sfx('use')
    this.sync()
  }
  private remove(id: string) {
    this.models.get(id)?.group.removeFromParent()
    this.models.delete(id)
    X.interactables = X.interactables.filter((item) => item.id !== id)
  }
  /** Новая игра и загрузка: мир уже пуст, модели появятся из флагов. */
  reset() {
    for (const id of [...this.models.keys()]) this.remove(id)
    this.wait = 0
  }
}
