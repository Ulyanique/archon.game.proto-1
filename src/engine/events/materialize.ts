import { eventNote, type EventKind } from '../../game/events'
import { setFlag } from '../../game/logic'
import { G } from '../../game/store'
import { heightAt } from '../terrain'
import { buildEventAmbush } from './recipes/ambush'
import { buildEventAnomaly } from './recipes/anomaly'
import { buildEventCaravan } from './recipes/caravan'
import { buildEventTrader } from './recipes/trader'
import { CELL, chunkKey } from './shared'
import type { SpawnedEvent } from './types'
export function materializeEvent(kind: EventKind, ci: number, cj: number, spawned: Map<string, SpawnedEvent>, markSpawned: () => void) {
  const key = ci + ',' + cj
  const cx = (ci + 0.5) * CELL + (Math.random() - 0.5) * 40
  const cz = (cj + 0.5) * CELL + (Math.random() - 0.5) * 40
  const gy = heightAt(cx, cz)
  spawned.set(key, { kind, x: cx, z: cz })
  markSpawned()
  const ck = chunkKey(cx, cz)
  // журнал встреч (для вкладки «Журнал» и карты)
  const log = (G().flags.evt_log as any[] | undefined) ?? []
  setFlag('evt_log', [...log.slice(-19), { kind, x: Math.round(cx), z: Math.round(cz), h: Math.round(G().time * 10) / 10 }])
  const rec = eventNote(kind, cx, cz)
  G().note(rec.note, kind === 'ambush' ? 'bad' : kind === 'anomaly' ? 'warn' : 'good')

  const ctx = { cx, cz, gy, ck }
  switch (kind) {
    case 'caravan':
      buildEventCaravan(ctx)
      break
    case 'trader':
      buildEventTrader(ctx)
      break
    case 'ambush':
      buildEventAmbush(ctx)
      break
    case 'anomaly':
      buildEventAnomaly(ctx)
      break
  }
}
