import { buildBench } from './kit-parts/bench'
import { buildBin } from './kit-parts/bin'
import { buildBulkhead } from './kit-parts/bulkhead'
import { buildCableTray } from './kit-parts/cable-tray'
import { buildCivicBench } from './kit-parts/civic-bench'
import { buildDownpipe } from './kit-parts/downpipe'
import { buildDrainChannel } from './kit-parts/drain-channel'
import { buildFlue } from './kit-parts/flue'
import { buildLitter } from './kit-parts/litter'
import { buildMarketStall } from './kit-parts/market-stall'
import { buildMedicalBed } from './kit-parts/medical-bed'
import { buildMedicalCabinet } from './kit-parts/medical-cabinet'
import { buildPallet } from './kit-parts/pallet'
import { buildPartsBin } from './kit-parts/parts-bin'
import { buildPlanter } from './kit-parts/planter'
import { buildRadiator } from './kit-parts/radiator'
import { buildRoadsideRubble } from './kit-parts/roadside-rubble'
import { buildSink } from './kit-parts/sink'
import { buildStreetLamp } from './kit-parts/street-lamp'
import { buildSupplyStack } from './kit-parts/supply-stack'
import { buildUtilityBox } from './kit-parts/utility-box'
import { buildWaitingCanopy } from './kit-parts/waiting-canopy'
import { buildWallVent } from './kit-parts/wall-vent'
import { buildWindow } from './kit-parts/window'
import { buildWorkbench } from './kit-parts/workbench'
import * as THREE from 'three'
import type { KitKind } from '../kit-contract'
import { mat } from '../materials'
import { label } from './label'
import { Parts } from './parts'
import { enamel, metal, templates } from './resources'
import { tree } from './tree'

/** Разделяем неизменяемые геометрии/материалы; каждый вызов возвращает свою иерархию. */
export function kitMesh(kind: KitKind, variant = 0): THREE.Group {
  variant = Math.abs(Math.floor(variant)) % 4
  const key = `${kind}:${variant}`
  if (templates.has(key)) return templates.get(key)!.clone(true)
  const p = new Parts(),
    wood = mat('wood'),
    dark = mat('dark')
  if (kind === 'tree' || kind === 'poplar') tree(p, variant, kind === 'poplar')
  else if (kind.startsWith('sign-')) {
    const text =
      (
        {
          'sign-workshop': 'МАСТЕРСКАЯ / ТГ-9',
          'sign-clinic': '+  МЕДПУНКТ',
          'sign-admin': 'РЕГИСТРАЦИЯ / 09',
          'sign-market': 'ОБМЕН И ПРИПАСЫ',
          'sign-bar': 'ДНО БОЧКИ',
          'sign-gate': 'ПРИЁМНАЯ — 9',
        } as Record<string, string>
      )[kind] ?? kind
    p.box('enamel-sign', metal, [2.8, 0.7, 0.07], [0, 0, 0])
    p.box('lettering', label(text), [2.72, 0.62, 0.005], [0, 0, 0.04])
    for (const x of [-1.3, 1.3]) p.cylinder('sign-bolt', enamel, 0.02, 0.016, [x, 0.26, 0.048], [Math.PI / 2, 0, 0])
  } else
    switch (kind) {
      case 'civicBench':
        buildCivicBench({ p, wood, dark, variant, kind })
        break
      case 'drainChannel':
        buildDrainChannel({ p, wood, dark, variant, kind })
        break
      case 'pallet':
        buildPallet({ p, wood, dark, variant, kind })
        break
      case 'roadsideRubble':
        buildRoadsideRubble({ p, wood, dark, variant, kind })
        break
      case 'workbench':
        buildWorkbench({ p, wood, dark, variant, kind })
        break
      case 'partsBin':
        buildPartsBin({ p, wood, dark, variant, kind })
        break
      case 'flue':
        buildFlue({ p, wood, dark, variant, kind })
        break
      case 'cableTray':
        buildCableTray({ p, wood, dark, variant, kind })
        break
      case 'supplyStack':
        buildSupplyStack({ p, wood, dark, variant, kind })
        break
      case 'medicalCabinet':
        buildMedicalCabinet({ p, wood, dark, variant, kind })
        break
      case 'waitingCanopy':
        buildWaitingCanopy({ p, wood, dark, variant, kind })
        break
      case 'wallVent':
        buildWallVent({ p, wood, dark, variant, kind })
        break
      case 'utilityBox':
        buildUtilityBox({ p, wood, dark, variant, kind })
        break
      case 'streetLamp':
        buildStreetLamp({ p, wood, dark, variant, kind })
        break
      case 'marketStall':
        buildMarketStall({ p, wood, dark, variant, kind })
        break
      case 'downpipe':
        buildDownpipe({ p, wood, dark, variant, kind })
        break
      case 'bulkhead':
        buildBulkhead({ p, wood, dark, variant, kind })
        break
      case 'window':
        buildWindow({ p, wood, dark, variant, kind })
        break
      case 'bench':
        buildBench({ p, wood, dark, variant, kind })
        break
      case 'planter':
        buildPlanter({ p, wood, dark, variant, kind })
        break
      case 'medicalBed':
        buildMedicalBed({ p, wood, dark, variant, kind })
        break
      case 'sink':
        buildSink({ p, wood, dark, variant, kind })
        break
      case 'radiator':
        buildRadiator({ p, wood, dark, variant, kind })
        break
      case 'bin':
        buildBin({ p, wood, dark, variant, kind })
        break
      case 'litter':
        buildLitter({ p, wood, dark, variant, kind })
        break
    }
  p.g.name = `kit:${kind}`
  templates.set(key, p.g)
  return p.g.clone(true)
}
