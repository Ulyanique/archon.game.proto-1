import { advanceQuest, flag, gainXp, hasItem, setFlag } from '../../../game/logic'
import { G } from '../../../game/store'
import { audio } from '../../audio'
import { makeNoise } from '../../ctx'
import type { Spec } from '../../sites'
import { check } from '../checks'
import { _p, addInteract } from '../registry'

import { doorOpen } from './state'

export function registerDoorInteraction(s: Spec, key: string) {
  const isOpen = () => doorOpen(s)
  addInteract(key, {
    id: 'd:' + s.id,
    kind: 'door',
    radius: Math.max(1.2, s.w * 0.4),
    pos: () => _p.set(s.x, s.y + 1.2, s.z),
    prompt: () => {
      if (isOpen()) return s.gate || s.lock ? null : 'Закрыть'
      if (s.gate) return 'Ворота (закрыты)'
      return s.lock ? `${s.name} — заперто` : `Открыть: ${s.name}`
    },
    act: () => {
      if (isOpen()) {
        if (!s.lock && !s.gate && !s.openFlag) setFlag('door:' + s.id, false)
        return
      }
      if (s.gate) {
        G().note('Ворота закрыты. Допуск выдаёт Боллард — или найдите «технологический проём».', 'warn')
        audio.sfx('bad')
        return
      }
      const lk = s.lock
      if (!lk) {
        setFlag('door:' + s.id, true)
        return
      }
      if (lk.key && hasItem(lk.key)) {
        G().note('Карта допуска принята', 'good')
        setFlag('door:' + s.id, true)
        if (s.openFlag) {
          setFlag(s.openFlag, true)
          advanceQuest('main_power', 'inside')
        }
        return
      }
      if (flag('jam:' + s.id)) {
        if (G().character.special.S >= 7 && hasItem('w_crowbar') && !lk.key) {
          G().note('Вы взламываете дверь монтировкой', 'warn')
          makeNoise(_p.set(s.x, s.y, s.z), 60)
          setFlag('door:' + s.id, true)
          return
        }
        G().note(lk.hack ? 'Замок заклинило. Рядом есть терминал или другой путь.' : 'Замок заклинило.', 'bad')
        return
      }
      const r = check('lockpick', lk.pick)
      if (r === 'success') {
        setFlag('door:' + s.id, true)
        gainXp(40, true)
        if (s.openFlag) {
          setFlag(s.openFlag, true)
          advanceQuest('main_power', 'inside')
        }
      } else if (r === 'partial') G().note('Отмычка скользит… попробуйте ещё раз', 'warn')
      else setFlag('jam:' + s.id, true)
    },
  })
}
