import * as THREE from 'three'
import { BUNKER_BED, BUNKER_STASH } from '../../../game/home'
import { canGoOnAir, onAirHours, stormReport } from '../../../game/radio'
import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'
import { X } from '../../ctx'
import { addInteract } from '../../interact/registry'
import { BUNKER_FLOOR } from './geometry'
import { updateBunkerLighting } from './lighting'

export function registerBunkerInteractions(key: string) {
  const bedFocus = new THREE.Vector3(BUNKER_BED.x, BUNKER_FLOOR + 0.8, BUNKER_BED.z)
  addInteract(key, {
    id: 'bunker:bed', kind: 'device', radius: 1.45, pos: () => bedFocus,
    prompt: () => 'Отдохнуть на койке (сон и сохранение)',
    act: () => {
      if (X.actors.some((actor) => !actor.dead && actor.kind === 'enemy' && actor.pos.distanceTo(X.player.pos) < 35)) {
        G().note('Отдых невозможен: рядом опасность', 'bad')
        audio.sfx('bad')
        return
      }
      audio.sfx('use')
      useGame.setState({ homeUi: 'sleep' })
    },
  })

  const stashFocus = new THREE.Vector3(BUNKER_STASH.x, BUNKER_FLOOR + 0.5, BUNKER_STASH.z)
  addInteract(key, {
    id: 'bunker:stash', kind: 'container', radius: 1.25, pos: () => stashFocus,
    prompt: () => {
      const count = Object.values(G().stash).reduce((sum, amount) => sum + amount, 0)
      return count ? `Личный запас бункера (${count})` : 'Личный запас бункера (пусто)'
    },
    act: () => {
      audio.sfx('door')
      useGame.setState({ homeUi: 'stash' })
    },
  })

  const switchPos = new THREE.Vector3(23.0, BUNKER_FLOOR + 1.1, 8.85)
  addInteract(key, {
    id: 'bunker:power', kind: 'device', radius: 1.1, pos: () => switchPos,
    prompt: () => G().flags.bunker_lights_off ? 'Включить свет в бункере' : 'Выключить свет в бункере',
    act: () => {
      const off = !G().flags.bunker_lights_off
      useGame.setState({ flags: { ...G().flags, bunker_lights_off: off } })
      updateBunkerLighting(X.now, Number(G().flags.power ?? 0.35), off)
      audio.sfx('click')
      G().note(off ? 'Аварийный режим освещения' : 'Освещение бункера включено', 'info')
    },
  })

  const ventPos = new THREE.Vector3(25.0, BUNKER_FLOOR + 1.25, 6.25)
  addInteract(key, {
    id: 'bunker:ventilation', kind: 'device', radius: 1.15, pos: () => ventPos,
    prompt: () => G().flags.bunker_vent_off ? 'Включить вентиляцию' : 'Остановить вентиляцию',
    act: () => {
      const off = !G().flags.bunker_vent_off
      useGame.setState({ flags: { ...G().flags, bunker_vent_off: off } })
      audio.sfx('click')
      G().note(off ? 'Вентилятор остановлен; воздух циркулировать не будет' : 'Циркуляция воздуха восстановлена', off ? 'bad' : 'good')
    },
  })

  const showerPos = new THREE.Vector3(15.65, BUNKER_FLOOR + 1.064, 4.55)
  addInteract(key, {
    id: 'bunker:shower', kind: 'device', radius: 1.15, pos: () => showerPos,
    prompt: () => G().flags.home_shower_on ? 'Выключить душ' : 'Включить душ',
    act: () => {
      const on = !G().flags.home_shower_on
      useGame.setState({ flags: { ...G().flags, home_shower_on: on } })
      audio.sfx('click')
      G().note(on ? 'Душ включён; запас воды ограничен' : 'Душ выключен', 'info')
    },
  })

  const radioPos = new THREE.Vector3(8.1, BUNKER_FLOOR + 1.23, 8.65)
  addInteract(key, {
    id: 'bunker:radio', kind: 'device', radius: 1.2, pos: () => radioPos,
    prompt: () => G().flags['bunker:radio'] ? 'Настроить аварийный приёмник' : 'Включить аварийный приёмник',
    act: () => {
      const mode = (Number(G().flags['bunker:radio'] ?? 0) + 1) % 4
      useGame.setState({ flags: { ...G().flags, 'bunker:radio': mode } })
      audio.sfx('click')
      G().note(['Приёмник выключен', 'Настроен сигнал убежища', stormReport(G().time), 'Неизвестная несущая'][mode], 'info')
    },
  })

  const airPos = new THREE.Vector3(9.6, BUNKER_FLOOR + 1.15, 8.55)
  addInteract(key, {
    id: 'bunker:air', kind: 'device', radius: 1.1, pos: () => airPos,
    prompt: () => canGoOnAir() ? 'Выйти в эфир «Ночной линии»' : onAirHours(G().time) ? 'Смена в эфире закончена' : '«Ночная линия» выходит с 20:00 до 05:00',
    act: () => {
      if (!canGoOnAir()) {
        audio.sfx('dry')
        G().note(onAirHours(G().time) ? 'На сегодня эфир закончен. Плёнка остывает' : 'Днём вас никто не слушает: все заняты', 'info')
        return
      }
      audio.sfx('use')
      useGame.setState({ homeUi: 'radio' })
    },
  })
}
