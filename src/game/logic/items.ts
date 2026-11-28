import { ITEMS } from '../data'
import { derived } from '../rules'
import { G, useGame } from '../store'
import { bus } from './bus'
import { count, hasItem, removeItem } from './inventory'
import { unlockLore } from './lore'
import { hasPerk } from './progression'
import { skillNow } from './skills'

// ───── использование предметов ─────
export function useItem(id: string) {
  const s = G()
  const it = ITEMS[id]
  if (!it || count(id) < 1) return
  if (it.cat === 'weapon') {
    equipWeapon(id)
    return
  }
  if (it.cat === 'armor' || it.cat === 'clothes') {
    useGame.setState({ equipped: { ...s.equipped, armor: id } })
    s.note(`Надето: ${it.name}`)
    bus.emit('equip')
    return
  }
  if (it.cat === 'document' && id === 'doc_harper') {
    unlockLore('harper')
    return
  }
  if (it.cat === 'document' && id === 'doc_recipe_ammo') {
    s.note('Рецепты боеприпасов изучены (чертежи остаются в инвентаре)')
    return
  }
  const u = it.use
  if (!u) {
    s.note('Этим нельзя воспользоваться напрямую')
    return
  }
  const d = derived(s.character)
  const med = 1 + (hasPerk('fieldmedic') && it.cat === 'medicine' ? 0.5 : 0) + skillNow('medicine') / 400
  const patch: any = {}
  if (u.heal) patch.hp = Math.min(d.hpMax, s.hp + Math.round(u.heal * med))
  if (u.food) patch.hunger = Math.max(0, s.hunger - u.food)
  if (u.water) patch.thirst = Math.max(0, Math.min(100, s.thirst - u.water))
  if (u.rad) patch.rad = Math.max(0, Math.min(100, s.rad + u.rad))
  if (u.bleed) patch.bleeding = false
  if (u.infection) patch.infection = false
  if (u.stamina) patch.stamina = Math.min(d.staminaMax, s.stamina + u.stamina)
  useGame.setState(patch)
  removeItem(id, 1)
  s.note(`Использовано: ${it.name}`)
  if (hasPerk('fieldmedic') && it.cat === 'medicine') bus.emit('companionHeal')
  bus.emit('sfx', 'use')
}

export function equipWeapon(id: string) {
  const s = G()
  if (id !== 'fists' && !hasItem(id)) return
  if (id === s.equipped.weapon) return
  // в тактическом режиме смена оружия стоит 1 AP (кроме выхода в тактику без оружия)
  if (s.tactical && s.equipped.weapon !== 'fists') {
    if (s.ap < 1) {
      s.note('Недостаточно AP на смену оружия', 'warn')
      return
    }
    useGame.setState({ ap: s.ap - 1 })
  }
  useGame.setState({ equipped: { ...s.equipped, weapon: id } })
  bus.emit('equip')
}

export function dropItem(id: string, n = 1) {
  const have = count(id)
  if (have < 1) return
  n = Math.min(n, have)
  if (ITEMS[id].quest) {
    G().note('Квестовый предмет нельзя выбросить', 'warn')
    return
  }
  removeItem(id, n)
  const s = G()
  if (s.equipped.weapon === id && !hasItem(id)) useGame.setState({ equipped: { ...s.equipped, weapon: 'fists' } })
  if (s.equipped.armor === id && !hasItem(id)) useGame.setState({ equipped: { ...s.equipped, armor: null } })
  bus.emit('drop', id, n)
}

export function assignQuick(slot: number, id: string | null) {
  const q = [...G().quick]
  q[slot] = id
  useGame.setState({ quick: q })
}
