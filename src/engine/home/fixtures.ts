import * as THREE from 'three'
import { HOME_BED, HOME_FLOOR_Y, HOME_STASH } from '../../game/home'
import { openDialogue, setCompanionHome } from '../../game/logic'
import { G, useGame } from '../../game/store'
import { audio } from '../audio'
import { X } from '../ctx'
import { addInteract, objs } from '../interact/registry'
import {
  buildCompanionCorner,
  buildGateGuardIntercom,
  buildHeadboardShelf,
  buildPersonalStashBox,
  createHomeShowerFlow,
  updateHomeShowerFlow,
} from './fixtures/index'
import { spawnResidentialContent } from './furnishing'
import { spawnResidentialExterior } from './exterior-props'
import { spawnStartBunker, updateStartBunkerEffects } from './start-bunker'

let homeShowerFlow: THREE.Group | null = null

/** Update only the home fixture effects that are actively animated (currently shower water). */
export function updateHomeFixtureEffects(_dt = 1 / 60) {
  updateStartBunkerEffects()
  if (!homeShowerFlow?.parent) {
    homeShowerFlow = null
    return
  }
  const running = G().flags.home_shower_on === true
  homeShowerFlow.visible = running
  if (running) updateHomeShowerFlow(homeShowerFlow, X.now * 2.8)
}

/** Размещает интерактивное оснащение квартиры игрока (кровать, личный ящик, место напарника) и щиток караула изнутри ворот. */
export function spawnHomeFixtures(cx: number, cz: number, key: string) {
  if (cx === 0 && cz === 0) spawnStartBunker(key, objs(key))
  const resCx = Math.floor(-24 / 64)
  const resCz = Math.floor(26 / 64)
  if (!G().flags.bunker_mode && cx === resCx && cz === resCz && !X.interactables.some((i) => i.id === 'home:bed')) {
    const O = objs(key)

    // Прикроватная полка на глухой восточной стене прямо над изголовьем кровати игрока
    const shelf = buildHeadboardShelf()
    shelf.position.set(-18.25, HOME_FLOOR_Y + 1.18, HOME_BED.z)
    shelf.rotation.y = -Math.PI / 2
    shelf.name = 'home:headboard-shelf'
    X.scene.add(shelf)
    O.meshes.push(shelf)

    const bedPos = new THREE.Vector3(HOME_BED.x - 0.15, HOME_FLOOR_Y + 0.72, HOME_BED.z)
    addInteract(key, {
      id: 'home:bed',
      kind: 'device',
      radius: 1.35,
      pos: () => bedPos,
      prompt: () => 'Лечь спать (отдых и сохранение)',
      act: () => {
        const threatNear = X.actors.some(
          (a) => !a.dead && a.kind === 'enemy' && a.state === 'engage' && a.pos.distanceTo(X.player.pos) < 35,
        )
        if (threatNear) {
          G().note('Спать нельзя: поблизости враги!', 'bad')
          audio.sfx('bad')
          return
        }
        audio.sfx('use')
        useGame.setState({ homeUi: 'sleep' })
      },
    })

    const showerControl = new THREE.Vector3(-22.01, HOME_FLOOR_Y + 1.064, 21.8)
    addInteract(key, {
      id: 'home:shower',
      kind: 'device',
      radius: 1.25,
      pos: () => showerControl,
      prompt: () => G().flags.home_shower_on ? 'Выключить душ' : 'Включить душ',
      act: () => {
        const on = !G().flags.home_shower_on
        useGame.setState({ flags: { ...G().flags, home_shower_on: on } })
        audio.sfx('click')
        G().note(on ? 'Душ включён' : 'Душ выключен', 'info')
      },
    })

    const stash = buildPersonalStashBox()
    stash.position.set(HOME_STASH.x, HOME_STASH.y + 0.012, HOME_STASH.z)
    stash.rotation.y = HOME_STASH.ry
    stash.name = 'home:personal-stash'
    X.scene.add(stash)
    O.meshes.push(stash)
    O.cols.push(
      X.phys.staticBox(HOME_STASH.x, HOME_STASH.y + 0.31, HOME_STASH.z, 0.46, 0.31, 0.27, HOME_STASH.ry, {
        kind: 'static',
        surface: 'metal',
      }),
    )

    const stashFocus = new THREE.Vector3(HOME_STASH.x - 0.18, HOME_STASH.y + 0.52, HOME_STASH.z)
    addInteract(key, {
      id: 'home:stash',
      kind: 'container',
      radius: 1.2,
      pos: () => stashFocus,
      prompt: () => {
        let total = 0
        for (const n of Object.values(G().stash)) total += n
        return total > 0 ? `Личный ящик (предметов: ${total})` : 'Личный ящик (пусто)'
      },
      act: () => {
        audio.sfx('door')
        useGame.setState({ homeUi: 'stash' })
      },
    })

    // Походное снаряжение и место отдыха напарника рядом с диваном в гостиной
    const corner = buildCompanionCorner()
    corner.position.set(-20.42, HOME_FLOOR_Y + 0.015, 30.25)
    corner.rotation.y = Math.PI
    corner.name = 'home:companion-corner'
    X.scene.add(corner)
    O.meshes.push(corner)

    const compFocus = new THREE.Vector3(-20.45, HOME_FLOOR_Y + 0.42, 29.85)
    addInteract(key, {
      id: 'home:companion',
      kind: 'device',
      radius: 1.35,
      pos: () => compFocus,
      prompt: () => {
        const s = G()
        if (!s.companion.active) return 'Место напарника (свободно)'
        return s.flags.kira_home ? 'Позвать Киру с собой' : 'Оставить Киру отдыхать дома'
      },
      act: () => {
        const s = G()
        if (!s.companion.active) {
          s.note('Свободное место в гостиной — здесь может отдыхать и ждать ваш напарник', 'info')
          audio.sfx('click')
          return
        }
        const nextHome = !s.flags.kira_home
        setCompanionHome(nextHome)
        audio.sfx('ok')
        s.note(
          nextHome ? 'Кира останется ждать вас дома в квартире №3' : 'Кира собирает снаряжение и снова идёт за вами',
          nextHome ? 'info' : 'good',
        )
      },
    })

    spawnResidentialContent(key)
    // The bathroom is created by residential furnishing above; attach water beads in its local frame.
    const bath = X.scene.getObjectByName('res:f3:bathroom')
    if (bath) {
      homeShowerFlow = createHomeShowerFlow()
      bath.add(homeShowerFlow)
    }
    spawnResidentialExterior(cx, cz, key)
  }

  // Щиток вызова караула на внутренней стойке южных ворот (для выхода из поселения).
  if (cx === 0 && cz === 0 && !X.interactables.some((i) => i.id === 'hub:gate:intercom')) {
    const O = objs(key)
    const intercom = buildGateGuardIntercom()
    intercom.position.set(5.55, 0, 49.38)
    intercom.rotation.y = Math.PI
    intercom.name = 'hub:gate-intercom'
    X.scene.add(intercom)
    O.meshes.push(intercom)
    const callFocus = new THREE.Vector3(5.55, 1.32, 49.3)
    addInteract(key, {
      id: 'hub:gate:intercom',
      kind: 'device',
      radius: 1.0,
      pos: () => callFocus,
      prompt: () => 'Вызвать караул у ворот (Боллард)',
      act: () => {
        audio.sfx('click')
        openDialogue('bollard')
      },
    })
  }
}
