import { ITEMS } from '../../../game/data'
import { count, removeItem } from '../../../game/logic'
import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'
import { X } from '../../ctx'
import { currentWeapon, magOf } from './current'

export function reload() {
  const P = X.player
  const s = G()
  const w = currentWeapon()
  if (!w.ammo || P.reload > 0) return
  const id = w.id
  const mag = magOf(id)
  if (P.jam) {
    P.jam = false
    P.reload = P.reloadTotal = 0.8
    audio.sfx('reload')
    return
  }
  if (mag >= w.mag) return
  const have = count(w.ammo)
  if (have <= 0) {
    s.note('Нет боеприпасов: ' + ITEMS[w.ammo].name, 'warn')
    return
  }
  const need = Math.min(w.mag - mag, have)
  // в тактическом режиме перезарядка стоит AP: иначе можно стоять и стрелять без ограничений
  const apCost = s.tactical ? Math.max(1, Math.round((w.ap ?? 2) * 0.7)) : 0
  if (apCost > 0) {
    if (s.ap < apCost) {
      s.note('Недостаточно AP на перезарядку', 'warn')
      return
    }
    useGame.setState({ ap: s.ap - apCost })
  }
  const t = w.reload * (1.2 - s.character.special.A * 0.04)
  P.reload = P.reloadTotal = t
  audio.sfx('reload')
  setTimeout(() => {
    if (X.player.dead) return
    removeItem(w.ammo!, need)
    useGame.setState({ mags: { ...G().mags, [id]: magOf(id) + need } })
  }, t * 900)
}
