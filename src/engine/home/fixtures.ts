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
import { spawnResidentialExterior } from './exterior-props'

function buildHeadboardShelf() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  const wood = mat('wood')
  p.box('home-plate-back', dark, [0.68, 0.18, 0.025], [0, 0.28, 0])
  p.box('home-plate-label', label('КВАРТИРА 3 · ЛИЧНОЕ ЖИЛЬЁ'), [0.62, 0.13, 0.012], [0, 0.28, 0.018])
  p.round('bedside-shelf', wood, [0.62, 0.032, 0.2], [0, 0, 0.09], 0.008)
  p.box('shelf-bracket-l', steel, [0.025, 0.13, 0.16], [-0.24, -0.065, 0.08])
  p.box('shelf-bracket-r', steel, [0.025, 0.13, 0.16], [0.24, -0.065, 0.08])
  p.cylinder('tin-mug', steel, 0.042, 0.09, [-0.18, 0.06, 0.1])
  p.box('logbook', mat('orange'), [0.16, 0.03, 0.12], [0.15, 0.032, 0.1], [0, 0.18, 0])
  // Механический будильник со циферблатом и звонковыми чашечками
  p.cylinder('alarm-body', dark, 0.048, 0.034, [-0.02, 0.065, 0.09], [Math.PI / 2, 0, 0])
  p.cylinder('alarm-face', mat('cloth'), 0.04, 0.008, [-0.02, 0.065, 0.106], [Math.PI / 2, 0, 0])
  p.cylinder('alarm-bell-l', steel, 0.018, 0.012, [-0.052, 0.112, 0.09], [0, 0, 0.5])
  p.cylinder('alarm-bell-r', steel, 0.018, 0.012, [0.012, 0.112, 0.09], [0, 0, -0.5])
  // Настенное бра для чтения с конусным плафоном и шнурком выключателя справа от полки
  p.cylinder('sconce-plate', dark, 0.046, 0.018, [0.44, 0.18, 0.01], [Math.PI / 2, 0, 0])
  p.beam('sconce-arm', steel, [0.44, 0.18, 0.015], [0.44, 0.24, 0.14], 0.008)
  p.beam('sconce-shade', mat('cloth'), [0.44, 0.15, 0.14], [0.44, 0.25, 0.14], 0.072, 0.42)
  p.beam('sconce-pull-cord', steel, [0.44, 0.14, 0.03], [0.44, -0.04, 0.03], 0.003)
  p.cylinder('sconce-pull-bead', mat('orange'), 0.009, 0.02, [0.44, -0.05, 0.03])
  batchStaticAssembly(p.g)
  return p.g
}

function buildPersonalStashBox() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  const olive = mat('green')
  // Габариты: ширина 0.92, высота 0.62, глубина 0.54; фасад смотрит в +Z локально.
  p.round('stash-body', olive, [0.9, 0.55, 0.52], [0, 0.295, 0], 0.014)
  p.round('stash-lid', steel, [0.93, 0.072, 0.55], [0, 0.585, 0], 0.012)
  for (const rx of [-0.28, 0, 0.28]) {
    p.box('lid-rib', dark, [0.032, 0.014, 0.48], [rx, 0.625, 0])
  }
  for (const sx of [-0.43, 0.43]) {
    p.box('stash-skid', dark, [0.065, 0.03, 0.5], [sx, 0.015, 0])
    p.box('stash-handle', steel, [0.03, 0.04, 0.18], [sx + Math.sign(sx) * 0.03, 0.36, 0])
    for (const sz of [-0.25, 0.25]) {
      p.box('corner-guard', dark, [0.05, 0.54, 0.05], [sx * 1.01, 0.295, sz])
    }
  }
  p.box('stash-hasp', steel, [0.075, 0.15, 0.03], [0, 0.52, 0.276])
  p.round('stash-padlock', mat('orange'), [0.058, 0.068, 0.032], [0, 0.445, 0.288], 0.008)
  p.ring('padlock-shackle', steel, 0.02, [0, 0.485, 0.286])
  p.box('stash-label', label('ЛИЧНЫЙ ЯЩИК · КВ. 3'), [0.58, 0.12, 0.012], [0, 0.31, 0.268])
  batchStaticAssembly(p.g)
  return p.g
}

function buildCompanionCorner() {
  const p = new Parts()
  const cloth = mat('cloth')
  const dark = mat('dark')
  const steel = mat('metal')
  const wood = mat('wood')
  // Реечный деревянный поддон под снаряжение напарника
  for (let i = -2; i <= 2; i++) {
    p.box('gear-mat-slat', wood, [0.66, 0.016, 0.08], [0, 0.008, i * 0.11])
  }
  p.cylinder('bedroll', cloth, 0.125, 0.6, [0, 0.14, -0.17], [0, 0, Math.PI / 2])
  for (const bx of [-0.18, 0.18]) {
    p.cylinder('bedroll-strap', dark, 0.13, 0.026, [bx, 0.14, -0.17], [0, 0, Math.PI / 2])
  }
  p.round('courier-pack', mat('rust'), [0.38, 0.44, 0.24], [-0.1, 0.25, 0.16], 0.025)
  p.round('pack-flap', dark, [0.39, 0.12, 0.25], [-0.1, 0.43, 0.16], 0.02)
  p.box('pack-pocket-side', mat('rust'), [0.07, 0.22, 0.15], [-0.31, 0.21, 0.16])
  p.box('pack-strap-l', dark, [0.04, 0.38, 0.26], [-0.19, 0.25, 0.16])
  p.box('pack-strap-r', dark, [0.04, 0.38, 0.26], [-0.01, 0.25, 0.16])
  p.cylinder('canteen', steel, 0.056, 0.17, [0.2, 0.1, 0.12])
  p.cylinder('canteen-cap', dark, 0.02, 0.03, [0.2, 0.195, 0.12])
  // Походный фонарь рядом с рюкзаком
  p.cylinder('camp-lamp-base', dark, 0.048, 0.036, [0.23, 0.034, -0.02])
  p.cylinder('camp-lamp-globe', mat('glass'), 0.038, 0.09, [0.23, 0.095, -0.02])
  p.cylinder('camp-lamp-top', mat('orange'), 0.05, 0.024, [0.23, 0.15, -0.02])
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
