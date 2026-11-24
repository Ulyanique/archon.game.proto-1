// Спавн и жизненный цикл динамических событий мира (караван, аномалия, засада, торговец).
// Решение «что здесь происходит» — в game/events.ts (чистая функция), здесь — только материализация.
import * as THREE from 'three'
import { X, flashLight } from './ctx'
import { spawnSpec } from './interact'
import { heightAt, CHUNK } from './terrain'
import { G } from '../game/store'
import { setFlag, flag } from '../game/logic'
import { rollEvent, eventNote, EVENT_BY_ID, type EventKind } from '../game/events'
import { noise2 } from './noise'

const CELL = CHUNK * 2 // события ищем по крупным клеткам, чтобы не спавнить каждые 64 м
/** реальный ключ чанка — чтобы объекты события корректно выгружались вместе с чанком */
const chunkKey = (x: number, z: number) => Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK)

function spec(i: number, k: string, x: number, y: number, z: number, extra: Record<string, any> = {}) {
  return { id: `ev:${Math.round(x)}:${Math.round(z)}:${i}`, k, x, y, z, ...extra }
}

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
    const ci = Math.floor(P.pos.x / CELL), cj = Math.floor(P.pos.z / CELL)
    const key = ci + ',' + cj
    const lastCheck = this.checked.get(key) ?? -1e9
    if (!this.spawned.has(key) && X.now - lastCheck > 2) {
      this.checked.set(key, X.now)
      if (this.checked.size > 200) { for (const [k, v] of this.checked) if (X.now - v > 60) this.checked.delete(k) }
      // ключ помечается в materialize; здесь только проверка (иначе спавн повторялся бы каждый кадр)
      const distHub = Math.hypot(P.pos.x, P.pos.z)
      // только впереди игрока: событие материализуется, когда он подходит к клетке
      const kind = rollEvent(ci, cj, s.time, Math.max(distHub, 80))
      if (kind && !this.onCooldown(kind)) this.materialize(kind, ci, cj)
    }
    // поиск ближайшего активного события для подсказок и эффектов
    let best: WorldEvents['near'] = null
    for (const [k, ev] of this.spawned) {
      const d = Math.hypot(ev.x - P.pos.x, ev.z - P.pos.z)
      if (d > 110) { this.spawned.delete(k); continue }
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

  private markSpawned(kind: EventKind) { setFlag('evt_t:' + kind, G().time) }

  private materialize(kind: EventKind, ci: number, cj: number) {
    const key = ci + ',' + cj
    const cx = (ci + 0.5) * CELL + (Math.random() - 0.5) * 40
    const cz = (cj + 0.5) * CELL + (Math.random() - 0.5) * 40
    const gy = heightAt(cx, cz)
    this.spawned.set(key, { kind, x: cx, z: cz })
    this.markSpawned(kind)
    const ck = chunkKey(cx, cz)
    // журнал встреч (для вкладки «Журнал» и карты)
    const log = (G().flags.evt_log as any[] | undefined) ?? []
    setFlag('evt_log', [...log.slice(-19), { kind, x: Math.round(cx), z: Math.round(cz), h: Math.round(G().time * 10) / 10 }])
    const rec = eventNote(kind, cx, cz)
    G().note(rec.note, kind === 'ambush' ? 'bad' : kind === 'anomaly' ? 'warn' : 'good')

    switch (kind) {
      case 'caravan': {
        spawnSpec(spec(0, 'npc', cx, gy, cz, { npc: 'oskar', generic: true, name: 'Караванщик' }), ck)
        spawnSpec(spec(1, 'npc', cx + 3, gy, cz + 2, { npc: 'mama', generic: true, name: 'Караванщица' }), ck)
        for (let i = 0; i < 3; i++) spawnSpec(spec(10 + i, 'prop', cx + 5 + i, gy + 0.6, cz + 5, { type: 'crate', kind: 'rust', size: 1 }), ck)
        spawnSpec(spec(20, 'pickup', cx - 2, gy + 0.6, cz - 2, { item: 'f_ration', n: 2 }), ck)
        break
      }
      case 'trader': {
        spawnSpec(spec(0, 'npc', cx, gy, cz, { npc: 'mama', generic: true, name: 'Бродячий торговец' }), ck)
        spawnSpec(spec(1, 'prop', cx + 2, gy + 0.6, cz + 1, { type: 'crate', kind: 'metal', size: 0.9 }), ck)
        break
      }
      case 'ambush': {
        const n = 2 + Math.floor(Math.random() * 3)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2
          spawnSpec(spec(i, 'enemy', cx + Math.sin(a) * 14, heightAt(cx + Math.sin(a) * 14, cz + Math.cos(a) * 14), cz + Math.cos(a) * 14,
            { type: i === 0 && Math.random() < 0.5 ? 'raider_heavy' : 'raider', alert: true }), ck)
          // засада не должна быть «вечной» в сейве: id фиксирован клеткой
        }
        break
      }
      case 'anomaly': {
        spawnSpec(spec(0, 'prop', cx, gy + 0.5, cz, { type: 'barrel', kind: 'rad' }), ck)
        spawnSpec(spec(1, 'prop', cx + 1.6, gy + 0.5, cz + 0.8, { type: 'barrel', kind: 'rad' }), ck)
        spawnSpec(spec(2, 'pickup', cx + 0.8, gy + 1.1, cz - 0.9, { item: Math.random() < 0.35 ? 'art_shunt' : Math.random() < 0.5 ? 'e_battery' : 'm_radaway', n: 1 }), ck)
        flashLight(new THREE.Vector3(cx, gy + 2, cz), 0x9bff6a, 40, 1.2)
        break
      }
    }
  }
}
