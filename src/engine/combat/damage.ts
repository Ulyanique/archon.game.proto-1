import * as THREE from 'three'
import { ITEMS } from '../../game/data'
import { bus, hasPerk, setFlag } from '../../game/logic'
import { derived } from '../../game/rules'
import { G, useGame } from '../../game/store'
import { audio } from '../audio'
import { cameraTrauma } from '../camera-trauma'
import { gamepadHaptics } from '../haptics'
import { X } from '../ctx'

export function damagePlayer(dmg: number, from?: THREE.Vector3, environmental = false) {
  const P = X.player
  if (P.dead || P.invuln > 0) return
  const s = G()
  const armor = !environmental && s.equipped.armor ? (ITEMS[s.equipped.armor]?.dr ?? 0) : 0
  const final = Math.max(1, Math.round(dmg * (1 - Math.min(0.8, armor * 0.04))))
  let hp = s.hp - final
  P.lastHurt = X.now
  if (hp <= 0) {
    if (hasPerk('survivor') && X.now - (s.flags.survivor_t ?? -1000) > 600) {
      hp = Math.round(derived(s.character).hpMax * 0.25)
      setFlag('survivor_t', X.now)
      s.note('Выживший: вы устояли на ногах', 'good')
    } else {
      useGame.setState({ hp: 0, gameOver: true })
      P.dead = true
      bus.emit('death')
      return
    }
  }
  const upd: any = { hp }
  if (!environmental && final > 10 && Math.random() < 0.2 && s.settings.survival > 0) {
    upd.bleeding = true
    if (!s.bleeding) s.note('Кровотечение!', 'bad')
  }
  useGame.setState(upd)
  cameraTrauma.add(Math.min(0.55, 0.12 + final / 180))
  gamepadHaptics.hit(final)
  bus.emit('hurt', final, from)
  audio.sfx('hurt')
}
