import * as THREE from 'three'
import { MINE_SURVEY } from '../../game/data/mine-survey'
import { advanceQuest } from '../../game/logic'
import { minePower, minePowerPrompt, toggleMinePower } from '../../game/logic/mine-survey'
import { useGame } from '../../game/store'
import { Parts, batchStaticAssembly } from '../assemblies'
import { label } from '../assemblies/label'
import { X } from '../ctx'
import { addInteract, objs } from '../interact/registry'
import { mat } from '../materials'
import { mineSections, sectionPoint } from './layout'

type Station = 'board' | 'power' | 'record'
export const mineStations = [
  { id: 'board' as Station, section: MINE_SURVEY.boardSection, text: 'РАЗВЕДКА · МАРШРУТ' },
  { id: 'power' as Station, section: MINE_SURVEY.powerSection, text: '24 V · СВЕТ ЗАБОЯ' },
  { id: 'record' as Station, section: MINE_SURVEY.recordSection, text: 'Zn-06 · ЖУРНАЛ ПРОБ' },
]
/** Fixed to rock by four anchors, not freestanding immovable clutter. Local +Z faces the walking lane. */
function stationModel(id: Station, text: string) {
  const p = new Parts(),
    steel = mat('metal'),
    dark = mat('dark')
  const width = id === 'power' ? 0.62 : 0.7,
    height = id === 'power' ? 0.92 : 0.62,
    center = 1.05
  p.box('bolted-backplate', steel, [width, height, 0.035], [0, center, -0.12])
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      p.cylinder('rock-anchor', dark, 0.025, 0.045, [x * (width / 2 - 0.05), center + y * (height / 2 - 0.05), -0.09], [Math.PI / 2, 0, 0])
    }
  if (id === 'power') {
    // Open protective frame makes the compact battery, terminals and retaining strap readable.
    // Battery envelope: 165 × 90 × 115 mm; installed, strapped and wired, not loose loot.
    p.box('battery-shelf', steel, [0.4, 0.035, 0.27], [0, 0.7, 0])
    p.box('24V-10Ah-battery', mat('green'), [0.165, 0.115, 0.09], [0, 0.775, 0])
    p.box('battery-retaining-strap', dark, [0.025, 0.13, 0.1], [0, 0.78, 0])
    for (const x of [-0.06, 0.06]) {
      p.cylinder('battery-terminal', steel, 0.009, 0.018, [x, 0.841, 0])
      p.beam('battery-lead', dark, [x, 0.85, 0], [x, 1.1, 0], 0.008)
    }
    for (const x of [-0.27, 0.27]) p.box('guard-upright', steel, [0.03, 0.86, 0.25], [x, center, 0])
    p.box('isolator-enclosure', dark, [0.3, 0.24, 0.13], [0, 1.17, 0])
    p.cylinder('rotary-isolator', mat('orange'), 0.065, 0.04, [0, 1.17, 0.085], [Math.PI / 2, 0, 0])
    const handle = p.box('switch-handle', dark, [0.025, 0.11, 0.04], [0, 1.17, 0.12])
    handle.rotation.z = minePower().on ? Math.PI / 2 : 0
    p.beam('output-conduit', dark, [0, 1.3, -0.03], [0, 2.5, -0.136], 0.015)
    p.box('nameplate', label('24 V · 10 Ah · 2 × 6 W'), [0.51, 0.12, 0.02], [0, 1.45, 0.02])
  } else {
    p.box('gasketed-document-pocket', dark, [width - 0.12, height - 0.13, 0.08], [0, center, 0])
    p.box(
      'paper-map-under-cover',
      label(id === 'board' ? 'КАРСТ → 6 ВИТКОВ → ЗАБОЙ' : 'ПРОБА Zn-06 · КОПИЯ'),
      [width - 0.2, 0.23, 0.015],
      [0, center, 0.05],
    )
    p.box('hinged-weather-cover', steel, [width - 0.1, 0.05, 0.16], [0, center + height / 2 - 0.03, 0.04])
    p.box('cover-latch', steel, [0.05, 0.08, 0.04], [0, center - height / 2 + 0.08, 0.065])
  }
  p.box('station-title', label(text), [width, 0.14, 0.02], [0, center + height / 2 + 0.12, -0.06])
  const handle = p.g.getObjectByName('switch-handle')
  batchStaticAssembly(p.g, new Set(handle ? [handle] : []))
  return p.g
}
export function spawnMineWorksite(cx: number, cz: number, key: string) {
  for (const station of mineStations) {
    const s = mineSections[station.section]
    if (Math.floor(s.x / 64) !== cx || Math.floor(s.z / 64) !== cz || X.interactables.some((i) => i.id === `mine:${station.id}`)) continue
    const O = objs(key),
      group = stationModel(station.id, station.text),
      yaw = Math.atan2(-s.nx, -s.nz)
    const pos = new THREE.Vector3(...sectionPoint(s, s.half - 0.19, 0))
    group.position.copy(pos)
    group.rotation.y = yaw
    group.name = `subsurface:station:${station.id}`
    X.scene.add(group)
    O.meshes.push(group)
    // Same local envelope as the bolted body. Small latch, title and lead remain visual details.
    O.cols.push(
      X.phys.staticBox(pos.x, pos.y + 1.05, pos.z, station.id === 'power' ? 0.31 : 0.35, station.id === 'power' ? 0.46 : 0.31, 0.17, yaw, {
        kind: 'static',
        part: 'mine-equipment',
        surface: 'metal',
      }),
    )
    const focus = pos.clone().add(new THREE.Vector3(0, 1.15, 0.18).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw))
    addInteract(key, {
      id: `mine:${station.id}`,
      kind: station.id === 'power' ? 'device' : 'terminal',
      radius: 0.65,
      pos: () => focus,
      prompt: () =>
        station.id === 'power' ? minePowerPrompt() : station.id === 'board' ? 'Читать маршрут разведки' : 'Открыть журнал проб Zn-06',
      act: () => {
        if (station.id === 'power') {
          toggleMinePower()
          const handle = group.getObjectByName('switch-handle')
          if (handle) handle.rotation.z = minePower().on ? Math.PI / 2 : 0
          return
        }
        if (station.id === 'board') advanceQuest('side_mine', 'go')
        useGame.setState({ terminal: { id: station.id === 'board' ? 'mine_board' : 'mine_record' } })
      },
    })
  }
}
