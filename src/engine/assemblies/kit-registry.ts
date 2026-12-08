import type { KitKind } from '../kit-contract'
import { buildBench } from './kit-parts/bench'
import { buildBin } from './kit-parts/bin'
import { buildBulkhead } from './kit-parts/bulkhead'
import { buildCableTray } from './kit-parts/cable-tray'
import { buildCivicBench } from './kit-parts/civic-bench'
import type { KitMeshContext } from './kit-parts/context'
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

export const kitBuilders: ReadonlyMap<KitKind, (ctx: KitMeshContext) => void> = new Map([
  ['civicBench', buildCivicBench],
  ['drainChannel', buildDrainChannel],
  ['pallet', buildPallet],
  ['roadsideRubble', buildRoadsideRubble],
  ['workbench', buildWorkbench],
  ['partsBin', buildPartsBin],
  ['flue', buildFlue],
  ['cableTray', buildCableTray],
  ['supplyStack', buildSupplyStack],
  ['medicalCabinet', buildMedicalCabinet],
  ['waitingCanopy', buildWaitingCanopy],
  ['wallVent', buildWallVent],
  ['utilityBox', buildUtilityBox],
  ['streetLamp', buildStreetLamp],
  ['marketStall', buildMarketStall],
  ['downpipe', buildDownpipe],
  ['bulkhead', buildBulkhead],
  ['window', buildWindow],
  ['bench', buildBench],
  ['planter', buildPlanter],
  ['medicalBed', buildMedicalBed],
  ['sink', buildSink],
  ['radiator', buildRadiator],
  ['bin', buildBin],
  ['litter', buildLitter],
])
