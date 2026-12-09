import * as THREE from 'three'
import { HOME_BED, HOME_FLOOR_Y, HOME_STASH } from '../../game/home'
import { openDialogue, setCompanionHome } from '../../game/logic'
import { G, useGame } from '../../game/store'
import { Parts, batchStaticAssembly } from '../assemblies'
import { label } from '../assemblies/label'
import { audio } from '../audio'
import { X } from '../ctx'
import { addInteract, objs } from '../interact/registry'
import { mat } from '../materials'
import { spawnResidentialContent } from './furnishing'

function buildHeadboardShelf() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  const wood = mat('wood')
  p.box('home-plate-back', dark, [0.68, 0.18, 0.025], [0, 0.24, 0])
  p.box('home-plate-label', label('КВАРТИРА 3 · ЛИЧНОЕ ЖИЛЬЁ'), [0.62, 0.13, 0.012], [0, 0.24, 0.018])
  p.box('bedside-shelf', wood, [0.58, 0.03, 0.18], [0, 0, 0.08])
  p.box('shelf-bracket-l', steel, [0.025, 0.12, 0.15], [-0.22, -0.06, 0.07])
  p.box('shelf-bracket-r', steel, [0.025, 0.12, 0.15], [0.22, -0.06, 0.07])
  p.cylinder('tin-mug', steel, 0.042, 0.09, [-0.15, 0.06, 0.09])
  p.box('logbook', mat('orange'), [0.16, 0.03, 0.12], [0.12, 0.03, 0.09], [0, 0.18, 0])
  batchStaticAssembly(p.g)
  return p.g
}

function buildPersonalStashBox() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  const olive = mat('green')
  // Габариты: ширина 0.92, высота 0.62, глубина 0.54; фасад смотрит в +Z локально.
  p.box('stash-body', olive, [0.9, 0.56, 0.52], [0, 0.29, 0])
  p.box('stash-lid', steel, [0.92, 0.07, 0.54], [0, 0.585, 0])
  for (const sx of [-0.43, 0.43]) {
    p.box('stash-skid', dark, [0.06, 0.03, 0.5], [sx, 0.015, 0])
    p.box('stash-handle', steel, [0.03, 0.04, 0.18], [sx + Math.sign(sx) * 0.03, 0.36, 0])
  }
  p.box('stash-hasp', steel, [0.07, 0.14, 0.03], [0, 0.52, 0.275])
  p.box('stash-padlock', mat('orange'), [0.055, 0.065, 0.03], [0, 0.45, 0.285])
  p.box('stash-label', label('ЛИЧНЫЙ ЯЩИК · КВ. 3'), [0.58, 0.12, 0.012], [0, 0.32, 0.268])
  batchStaticAssembly(p.g)
  return p.g
}

function buildCompanionCorner() {
  const p = new Parts()
  const cloth = mat('cloth')
  const dark = mat('dark')
  const steel = mat('metal')
  p.cylinder('bedroll', cloth, 0.12, 0.58, [0, 0.12, -0.18], [0, 0, Math.PI / 2])
  p.box('courier-pack', mat('rust'), [0.38, 0.44, 0.24], [-0.08, 0.24, 0.18], [0.08, 0.25, 0])
  p.box('pack-strap-l', dark, [0.04, 0.38, 0.26], [-0.17, 0.24, 0.18], [0.08, 0.25, 0])
  p.box('pack-strap-r', dark, [0.04, 0.38, 0.26], [0.01, 0.24, 0.18], [0.08, 0.25, 0])
  p.cylinder('canteen', steel, 0.055, 0.17, [0.22, 0.09, 0.16])
  batchStaticAssembly(p.g)
  return p.g
}

function buildGateGuardIntercom() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.box('guard-box', dark, [0.34, 0.46, 0.1], [0, 1.32, 0])
  p.box('speaker-grille', steel, [0.22, 0.14, 0.02], [0, 1.4, 0.055])
  p.cylinder('call-button', mat('orange'), 0.032, 0.025, [0, 1.2, 0.058], [Math.PI / 2, 0, 0])
  p.box('guard-plate', label('КАРАУЛ · БОЛЛАРД'), [0.32, 0.09, 0.012], [0, 1.62, 0.02])
  batchStaticAssembly(p.g)
  return p.g
}

/** Размещает интерактивное оснащение квартиры игрока (кровать, личный ящик, место напарника) и щиток караула изнутри ворот. */
export function spawnHomeFixtures(cx: number, cz: number, key: string) {
  const resCx = Math.floor(-24 / 64)
  const resCz = Math.floor(26 / 64)
  if (cx === resCx && cz === resCz && !X.interactables.some((i) => i.id === 'home:bed')) {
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
