import { ITEMS } from '../../game/data'
import { addItem, applyEffects, flag, gainXp, hasItem, setFlag } from '../../game/logic'
import { G } from '../../game/store'
import { audio } from '../audio'
import { X, makeNoise } from '../ctx'
import { lockerMesh } from '../models'
import type { Spec } from '../sites'
import { check } from './checks'
import { _p, addInteract, objs } from './registry'

// ───────────── контейнеры ─────────────
export function spawnContainer(s: Spec, key: string, O: ReturnType<typeof objs>) {
  if (s.hidden) return
  const scale = s.scale ?? 1
  const g = lockerMesh()
  g.scale.setScalar(scale)
  g.position.set(s.x, s.y, s.z)
  g.rotation.y = s.ry
  X.scene.add(g)
  O.meshes.push(g)
  O.cols.push(X.phys.staticBox(s.x, s.y + 0.6 * scale, s.z, 0.45 * scale, 0.6 * scale, 0.3 * scale, s.ry, { kind: 'static' }))
  const id = s.id
  addInteract(key, {
    id: 'c:' + id,
    kind: 'container',
    radius: 0.9 * scale,
    pos: () => _p.set(s.x, s.y + 0.7 * scale, s.z),
    secret: !!s.secret,
    prompt: () => {
      if (flag('opened:' + id)) return null
      const lk = s.lock && !flag('unlocked:' + id)
      return lk ? `Открыть ${s.name} (замок ${s.lock})` : `Обыскать: ${s.name}`
    },
    act: () => {
      if (s.needFlag && !flag(s.needFlag)) {
        G().note(s.lockedMsg ?? 'Заперто', 'warn')
        audio.sfx('bad')
        return
      }
      if (s.lock && !flag('unlocked:' + id)) {
        if (flag('jam:' + id)) {
          if (G().character.special.S >= 7 && hasItem('w_crowbar')) {
            G().note('Вы выламываете замок монтировкой', 'warn')
            makeNoise(_p.set(s.x, s.y, s.z), 40)
            setFlag('unlocked:' + id, true)
          } else {
            G().note('Замок заклинило. Нужна грубая сила (Сила 7 + монтировка).', 'bad')
            return
          }
        } else {
          const r = check('lockpick', s.lock)
          if (r === 'success') {
            setFlag('unlocked:' + id, true)
            gainXp(25, true)
          } else if (r === 'partial') {
            G().note('Отмычка соскальзывает… попробуйте ещё раз', 'warn')
            return
          } else {
            setFlag('jam:' + id, true)
            return
          }
        }
      }
      setFlag('opened:' + id, true)
      const got: string[] = []
      for (const [item, n] of s.loot as [string, number][]) {
        addItem(item, n, true)
        got.push(`${ITEMS[item].name}${n > 1 ? ' ×' + n : ''}`)
      }
      G().note(`${s.name}: ${got.join(', ')}`, 'good')
      audio.sfx('pickup')
      if (s.secret) {
        applyEffects([{ t: 'secret' }])
        G().note('Вы нашли секрет!', 'good')
      }
    },
  })
}
