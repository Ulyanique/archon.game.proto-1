import { addItem, advanceQuest, applyEffects, flag, gainXp, openDialogue, setFlag } from '../../game/logic'
import { derived } from '../../game/rules'
import { G, useGame } from '../../game/store'
import { audio } from '../audio'
import { X, makeNoise } from '../ctx'
import { deviceMesh } from '../models'
import type { Spec } from '../sites'
import { check } from './checks'
import { _p, addInteract, objs } from './registry'

// ───────────── устройства ─────────────
export function spawnDevice(s: Spec, key: string, O: ReturnType<typeof objs>) {
  const { g, size } = deviceMesh(s.dev)
  g.position.set(s.x, s.y, s.z)
  g.rotation.y = s.ry
  X.scene.add(g)
  O.meshes.push(g)
  O.cols.push(X.phys.staticBox(s.x, s.y + size[1] / 2, s.z, size[0] / 2, size[1] / 2, size[2] / 2, s.ry, { kind: 'static' }))
  const st = G
  const confirm = { t: 0 }
  const need2 = (msg: string) => {
    if (X.now - confirm.t > 5) {
      confirm.t = X.now
      st().note(msg, 'warn')
      return false
    }
    return true
  }
  const def: Record<string, { prompt: () => string | null; act: () => void }> = {
    generator: {
      prompt: () => 'Осмотреть генератор',
      act: () => {
        const pw = Math.round(((flag('power') ?? 0.35) as number) * 100)
        if (!flag('gen_checked')) {
          setFlag('gen_checked', true)
          const r = check('science', 55)
          if (r !== 'fail') {
            st().note('Анализ линии: часть мощности уходит на восток — в Объект К.', 'good')
            applyEffects([
              { t: 'flag', k: 'knows_archive' },
              { t: 'quest', id: 'main_power', stage: 'found' },
              { t: 'xp', n: r === 'success' ? 120 : 50 },
            ])
          } else st().note('Показания противоречивы. Генератор ворчит.', 'warn')
        } else st().note(`ТГ-9: мощность ${pw}%. ${flag('power_fixed') ? 'Реле стабилизировано.' : ''}`)
      },
    },
    jobs: {
      prompt: () => 'Доска работ',
      act: () => {
        useGame.setState({ jobsOpen: true })
        audio.sfx('term')
      },
    },
    vending: {
      prompt: () => ((flag('vend') ?? 0) >= 4 ? 'Автомат (пусто)' : 'Автомат «Вольт» — 10 кр.'),
      act: () => {
        const n = flag('vend') ?? 0
        if (n >= 4) {
          st().note('Автомат: «Ваш запрос принят. Ваш запрос отклонён. Спасибо».')
          return
        }
        if (st().money < 10) {
          st().note('Недостаточно кредитов', 'bad')
          return
        }
        useGame.setState({ money: st().money - 10 })
        setFlag('vend', n + 1)
        addItem('d_volt', 1)
        audio.sfx('coin')
      },
    },
    medstation: {
      prompt: () => 'Медицинская станция',
      act: () => {
        const free = (st().rep.settlers ?? 0) >= 30
        const cost = free ? 0 : 20
        if (st().money < cost) {
          st().note('Нужно 20 кр.', 'bad')
          return
        }
        useGame.setState({
          money: st().money - cost,
          hp: derived(st().character).hpMax,
          bleeding: false,
          infection: false,
          rad: Math.max(0, st().rad - 30),
        })
        st().note(cost ? 'Станция: лечение за 20 кр.' : 'Станция: бесплатно — для своих', 'good')
        audio.sfx('use')
      },
    },
    intercom: {
      prompt: () => (flag('archive_open') ? null : 'Переговорное устройство'),
      act: () => openDialogue('gatekeeper', s.node ?? 'door'),
    },
    breaker_ext: {
      prompt: () => (flag('archive_breaker_off') ? null : 'Внешний щит питания'),
      act: () => {
        if (flag('archive_breaker_off')) return
        const r = check('electronics', 40)
        if (r === 'success') {
          setFlag('archive_breaker_off', true)
          advanceQuest('main_power', 'inside')
          gainXp(220)
          st().note('Внешний контур обесточен: турели и дроны отключены, шлюз открылся (отказоустойчивый режим).', 'good')
        } else if (r === 'partial') {
          st().note('Искра бьёт по руке. Щит не поддаётся (−10 здоровья).', 'warn')
          useGame.setState({ hp: Math.max(1, st().hp - 10) })
        } else {
          setFlag('machines_alert', true)
          st().note('Сработала сигнализация!', 'bad')
          audio.sfx('alarm')
          makeNoise(_p.set(s.x, s.y, s.z), 80)
          for (const a of X.actors)
            if (a.def?.faction === 'machines') {
              a.state = 'investigate'
              a.lastKnown = X.player.pos.clone()
            }
        }
      },
    },
    breaker_main: {
      prompt: () => (flag('archive_resolved') || flag('archive_dead') ? null : 'Главный рубильник Объекта К'),
      act: () => {
        if (!need2('Это обесточит весь комплекс — культуры мозга погаснут. Нажмите ещё раз, чтобы подтвердить.')) return
        applyEffects([
          { t: 'flag', k: 'archive_dead' },
          { t: 'flag', k: 'archive_breaker_off' },
          { t: 'flag', k: 'archive_resolved' },
          { t: 'power', v: 1 },
          { t: 'rep', f: 'settlers', n: 15 },
          { t: 'rep', f: 'cult', n: -25 },
          { t: 'rep', f: 'machines', n: -40 },
          { t: 'done', id: 'main_power', outcome: 'cut' },
          { t: 'xp', n: 350 },
        ])
        audio.sfx('door')
        st().note('Объект К обесточен. Тишина — абсолютная.', 'bad')
      },
    },
    router: {
      prompt: () => (flag('archive_resolved') ? null : 'Консоль маршрутизации питания'),
      act: () => {
        if (!need2('Вы перенаправите весь поток себе: поселение останется во тьме. Нажмите ещё раз, чтобы подтвердить.')) return
        const r = check('electronics', 45)
        if (r === 'fail') {
          st().note('Консоль отвергает команду.', 'bad')
          return
        }
        applyEffects([
          { t: 'flag', k: 'power_private' },
          { t: 'flag', k: 'archive_resolved' },
          { t: 'power', v: 0.15 },
          { t: 'rep', f: 'settlers', n: -15 },
          { t: 'rep', f: 'machines', n: 5 },
          { t: 'done', id: 'main_power', outcome: 'private' },
          { t: 'xp', n: 350 },
        ])
        st().note('Маршрут принят. Тайник маршрутизации разблокирован.', 'good')
      },
    },
  }
  const d = def[s.dev]
  if (!d) return
  addInteract(key, {
    id: 'dev:' + s.id,
    kind: 'device',
    radius: Math.max(0.9, size[0] * 0.55),
    pos: () => _p.set(s.x, s.y + size[1] * 0.6, s.z),
    prompt: d.prompt,
    act: d.act,
  })
}
