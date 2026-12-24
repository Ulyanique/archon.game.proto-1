import { atMineEntrance, mineSectionAt } from './subsurface/layout'
// Спавн и жизненный цикл динамических событий мира (караван, аномалия, засада, торговец).
// Решение «что здесь происходит» — в game/events.ts (чистая функция), здесь — только материализация.
import * as THREE from 'three'
import { EVENT_BY_ID, rollEvent, type EventKind } from '../game/events'
import { flag, setFlag } from '../game/logic'
import { omenWeights } from '../game/radio/omens'
import { G } from '../game/store'
import { X, flashLight } from './ctx'
import { noise2 } from './noise'
import { heightAt } from './terrain'

import { materializeEvent } from './events/materialize'
import { CELL } from './events/shared'

export class WorldEvents {
  private spawned = new Map<string, { kind: EventKind; x: number; z: number }>()
  private checked = new Map<string, number>()
  private lastPulse = 0
  /** ближайшее известное игроку событие — для HUD */
  near: { kind: EventKind; name: string; x: number; z: number; d: number } | null = null

  update() {
    const s = G()
    if (s.screen !== 'game' || s.paused) return
    const P = X.player
    // These are surface encounters, not ambushes or anomalies through 300 m of rock.
    if (atMineEntrance(P.pos.x, P.pos.z, 50) || mineSectionAt(P.pos.x, P.pos.y, P.pos.z)) {
      this.near = null
      return
    }
    const ci = Math.floor(P.pos.x / CELL),
      cj = Math.floor(P.pos.z / CELL)
    const key = ci + ',' + cj
    const lastCheck = this.checked.get(key) ?? -1e9
    if (!this.spawned.has(key) && X.now - lastCheck > 2) {
      this.checked.set(key, X.now)
      if (this.checked.size > 200) {
        for (const [k, v] of this.checked) if (X.now - v > 60) this.checked.delete(k)
      }
      // ключ помечается в materialize; здесь только проверка (иначе спавн повторялся бы каждый кадр)
      const distHub = Math.hypot(P.pos.x, P.pos.z)
      // только впереди игрока: событие материализуется, когда он подходит к клетке
      const kind = rollEvent(ci, cj, s.time, Math.max(distHub, 80), omenWeights(s.flags, s.time))
      if (kind && !this.onCooldown(kind)) this.materialize(kind, ci, cj)
    }
    // поиск ближайшего активного события для подсказок и эффектов
    let best: WorldEvents['near'] = null
    for (const [k, ev] of this.spawned) {
      const d = Math.hypot(ev.x - P.pos.x, ev.z - P.pos.z)
      if (d > 110) {
        this.spawned.delete(k)
        continue
      }
      if (!best || d < best.d) best = { kind: ev.kind, name: EVENT_BY_ID[ev.kind].name, x: ev.x, z: ev.z, d }
    }
    this.near = best

    // аномалия «дышит»: вспышки света и радиация вблизи
    if (best?.kind === 'anomaly' && best.d < 40 && X.now - this.lastPulse > 1.2) {
      this.lastPulse = X.now
      const pos = new THREE.Vector3(best.x + noise2(X.now, best.z) * 2, heightAt(best.x, best.z) + 1.6, best.z + noise2(best.x, X.now) * 2)
      flashLight(pos, 0x88ff66, 22, 0.5)
    }
  }

  private onCooldown(kind: EventKind): boolean {
    const last = flag('evt_t:' + kind) as number | undefined
    if (last === undefined) return false
    return G().time - last < EVENT_BY_ID[kind].cooldownH
  }

  private markSpawned(kind: EventKind) {
    setFlag('evt_t:' + kind, G().time)
  }

  private materialize(kind: EventKind, ci: number, cj: number) {
    materializeEvent(kind, ci, cj, this.spawned, () => this.markSpawned(kind))
  }
}
