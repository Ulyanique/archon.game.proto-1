import * as THREE from 'three'
import { useGame } from '../../../game/store'
import { audio } from '../../audio'
import { X } from '../../ctx'
import { addInteract } from '../../interact/registry'
import { buildFloorRug, buildFloorSigns, buildWardenDesk } from '../residential-objects'
import { buildHearthFuelSet, buildLobbyFinish, buildLobbyMailboxes, buildResidentialRiser, buildStairwellBulkhead, buildWardenNoticeBoard, buildWardenParcel } from '../stairwell'
import type { ResidentialPlacementContext } from './context'

export function placeGroundFloorContent(context: ResidentialPlacementContext) {
  const { addObj, O, key } = context
  // Навигационные таблички этажей в подъезде у выхода с лестниц
  addObj(buildFloorSigns(), 0, 0, 0, 0, 'res:floor-signs')

  // 1-й этаж: конторка коменданта с Домовой книгой, почтовые ящики и доска объявлений на глухих простенках, дровница у печи
  addObj(buildWardenDesk(), -18.82, 0, 29.75, -Math.PI / 2, 'res:f1:warden-desk')
  addObj(buildWardenParcel(), -19.25, 0, 29.72, 0, 'res:f1:warden-parcel')
  addObj(buildLobbyFinish(), 0, 0, 0, 0, 'res:f1:lobby-finish')
  addObj(buildResidentialRiser(), 0, 0, 0, 0, 'res:f1:main-switchboard')
  for (const [x, y, z] of [[-29.61, 2.63, 29.35], [-29.61, 5.83, 25.55], [-29.61, 9.0, 29.3]] as const) {
    const bulkhead = buildStairwellBulkhead()
    addObj(bulkhead, x, y, z, 0, `res:stairwell:bulkhead:${y}`)
    const glow = new THREE.PointLight(0xffd39a, 3.2, 4, 2)
    glow.position.set(x + 0.22, y, z)
    bulkhead.add(glow)
    X.lightBudget?.adopt(bulkhead)
  }
  addObj(buildLobbyMailboxes(), -19.72, 0, 30.76, Math.PI, 'res:f1:mailboxes')
  addObj(buildWardenNoticeBoard(), -18.23, 0, 26.0, -Math.PI / 2, 'res:f1:notice-board')
  addObj(buildHearthFuelSet(), -23.6, 0, 21.52, 0, 'res:f1:hearth-fuel')
  addObj(buildFloorRug(1.9, 1.1, 'dark'), -24.0, 0.004, 29.95, 0, 'res:f1:entry-mat')
  O.cols.push(
    X.phys.staticBox(-18.82, 0.5, 29.75, 0.53, 0.5, 0.26, -Math.PI / 2, {
      kind: 'static',
      surface: 'wood',
    }),
  )
  const ledgerPos = new THREE.Vector3(-18.92, 1.04, 29.75)
  addInteract(key, {
    id: 'home:ledger',
    kind: 'terminal',
    radius: 1.15,
    pos: () => ledgerPos,
    prompt: () => 'Читать: Домовая книга Корпуса 2',
    act: () => {
      audio.sfx('click')
      useGame.setState({ terminal: { id: 'residential_log' } })
    },
  })
}
