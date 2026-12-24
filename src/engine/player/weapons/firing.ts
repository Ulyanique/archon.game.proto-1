import { bus, count, setFlag, skillNow } from '../../../game/logic'
import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'
import { X, flashLight, makeNoise } from '../../ctx'
import { _o } from '../vectors'
import { currentWeapon, magOf } from './current'
import { reload } from './reload'
import { flashMuzzle, vm } from './view-model'

import { meleeHit } from './melee'
import { fireVolley } from './volley'
export { meleeHit } from './melee'

export function tryFire() {
  const P = X.player
  const s = G()
  const w = currentWeapon()
  if (P.dead || P.held) return
  if (P.fireCd > 0 || P.reload > 0 || P.swap > 0.5) return
  if (w.type === 'throw') return
  const tac = s.tactical
  if (tac && s.ap < w.ap) {
    s.note('Недостаточно AP', 'warn')
    P.fireCd = 0.3
    return
  }
  const id = w.id
  if (w.type === 'melee') {
    P.fireCd = 60 / w.rpm
    P.swing = 0.3
    if (tac) useGame.setState({ ap: s.ap - w.ap })
    meleeHit(w)
    return
  }
  const mag = magOf(id)
  if (mag <= 0) {
    audio.sfx('dry')
    P.fireCd = 0.25
    if (count(w.ammo!) > 0) reload()
    return
  }
  if (P.jam) {
    audio.sfx('dry')
    s.note('Осечка! Перезарядите (R)', 'warn')
    P.fireCd = 0.4
    return
  }
  const cond = s.cond[id] ?? 100
  if (cond < 35 && Math.random() < (35 - cond) / 160) {
    P.jam = true
    audio.sfx('dry')
    s.note('Заклинило! Перезарядите (R) — или отремонтируйте оружие', 'bad')
    return
  }
  // Модель оружия появляется с первым нарисованным кадром: до него выстрел не тратит патрон.
  if (!vm) return
  P.fireCd = 60 / w.rpm
  useGame.setState({
    mags: { ...s.mags, [id]: mag - 1 },
    cond: { ...s.cond, [id]: Math.max(0, cond - 0.12 * (w.type === 'energy' ? 0.4 : 1)) },
  })
  if (tac) useGame.setState({ ap: s.ap - w.ap })
  const skill = skillNow(w.skill)
  fireVolley(w, cond, skill, s, P, tac)
  // отдача, звук, шум, вспышка
  P.recoil = Math.min(2, P.recoil + w.recoil * 0.5)
  P.pitch += w.recoil * 0.0065 * (P.aiming ? 0.7 : 1) * (1.2 - skill / 200)
  P.yaw += (Math.random() - 0.5) * w.recoil * 0.004
  flashMuzzle()
  flashLight(_o, 0xffc070, 7, 0.06)
  audio.shot(w.type, null)
  makeNoise(X.player.pos, w.noise * (w.type === 'energy' ? 1 : 1))
  bus.emit('shot', w.type)
  setFlag('tut_shot')
  if (mag - 1 <= 0 && count(w.ammo!) > 0) setTimeout(() => reload(), 250)
}
