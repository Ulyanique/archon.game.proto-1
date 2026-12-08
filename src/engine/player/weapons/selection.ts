import { ITEMS, WEAPONS } from '../../../game/data'
import { bus, count, equipWeapon, useItem } from '../../../game/logic'
import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'
import { X } from '../../ctx'
import { throwGrenade } from './grenade'

export function setTactical(on: boolean) {
  const s = G()
  if (s.tactical === on) return
  // AP не пополняется при входе — иначе режим абузится переключением Q
  useGame.setState({ tactical: on })
  s.note(on ? 'Тактический режим: время замедлено, действия расходуют AP (V — часть тела)' : 'Реальное время', 'info')
  audio.sfx('click')
}

export function quickSlot(i: number) {
  const id = G().quick[i]
  if (!id) return
  const it = ITEMS[id]
  if (!it) return
  if (count(id) < 1) return
  if (it.cat === 'weapon') {
    if (id === 'g_frag') {
      throwGrenade()
      return
    }
    equipWeapon(id)
  } else useItem(id)
}

export function cycleWeapon(dir: number) {
  const s = G()
  const list = ['fists', ...Object.keys(WEAPONS).filter((k) => k !== 'g_frag' && count(k) > 0)]
  const i = list.indexOf(s.equipped.weapon)
  equipWeapon(list[(i + dir + list.length) % list.length])
}

bus.on('equip', () => {
  X.player.reload = 0
  X.player.jam = false
})
