import { vehicleHud } from '../vehicles'
import { hasPerk } from '../../game/logic'
import { G, useGame } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { camForward, tacticalTarget } from '../player'
import { CHUNK } from '../terrain'
export function EngineHud(this: Engine, dt: number): void {
  this.hudT -= dt
  if (this.hudT > 0) return
  this.hudT = 0.1
  const s = G()
  const P = X.player
  // угроза
  let threat = 0
  let combat = false
  for (const a of X.actors) {
    if (a.dead || a.kind !== 'enemy') continue
    const d = a.pos.distanceTo(P.pos)
    if (a.state === 'engage' && d < 70) {
      threat = 1
      if (d < 55) combat = true
    } else if (a.state === 'investigate' && d < 50) {
      threat = Math.max(threat, 0.4)
    } else if (d < 25 && a.hostileNow()) {
      threat = Math.max(threat, 0.18)
    }
  }
  this.threatSmooth += (threat - this.threatSmooth) * 0.2
  this.combat = combat
  const radar: { x: number; z: number; k: number }[] = []
  const R = hasPerk('observer') ? 80 : 55
  for (const a of X.actors) {
    if (a.dead || a.kind === 'companion') continue
    const dx = a.pos.x - P.pos.x,
      dz = a.pos.z - P.pos.z
    if (Math.abs(a.pos.y - P.pos.y) < 8 && dx * dx + dz * dz < R * R)
      radar.push({ x: dx, z: dz, k: a.kind === 'enemy' ? (a.hostileNow() ? 2 : 1) : a.hostile ? 2 : 0 })
  }
  // цель под перекрестием
  let target = s.target
  if (!s.tactical) {
    const h = X.phys.raycast(X.camera.position, camForward(this._f), 70, P.body)
    if (h?.owner?.kind === 'actor') {
      const a = h.owner.ref as any
      target = a.dead ? null : { name: a.name, hp: Math.max(0, a.hp), max: a.maxHp }
    } else target = null
  } else {
    const tt = tacticalTarget()
    target = tt
      ? { name: tt.actor.name, hp: Math.max(0, tt.actor.hp), max: tt.actor.maxHp, part: s.aimPart, chance: Math.round(tt.chance * 100) }
      : null
  }
  const dis = s.discovered
  const cx = Math.floor(P.pos.x / CHUNK) + ',' + Math.floor(P.pos.z / CHUNK)
  const patch: any = {
    pose: { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw },
    radar,
    threat: this.threatSmooth,
    target,
    aiming: P.aiming,
  }
  if (!dis.includes(cx)) {
    // открытие карты вокруг игрока (радиус 2 чанка); кап — чтобы сейв не пух бесконечно
    const extra: string[] = []
    const ccx = Math.floor(P.pos.x / CHUNK),
      ccz = Math.floor(P.pos.z / CHUNK)
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const k = ccx + i + ',' + (ccz + j)
        if (!dis.includes(k)) extra.push(k)
      }
    patch.discovered = [...dis, ...extra].slice(-3000)
  }
  const driving = vehicleHud()
  if (driving) patch.hudMsg = driving
  else if (!P.dead && !this.sceneRuntime && !X.world.physicsCoverageReady(P.pos.x, P.pos.z, 0.4)) patch.hudMsg = 'ГОТОВИТСЯ МЕСТНОСТЬ'
  else if (s.hudMsg === 'ГОТОВИТСЯ МЕСТНОСТЬ') patch.hudMsg = null
  // Не публикуем новый pose/radar-объект без изменений: иначе подписчики
  // (HUD и его поддерево) перерендериваются 10–20 Гц даже на месте.
  const p = patch
  const samePose = s.pose.x === p.pose.x && s.pose.y === p.pose.y && s.pose.z === p.pose.z && s.pose.yaw === p.pose.yaw
  const sameRadar =
    s.radar.length === p.radar.length &&
    s.radar.every((r, i) => r.x === p.radar[i].x && r.z === p.radar[i].z && r.k === p.radar[i].k)
  const sameTarget =
    s.target === p.target ||
    (!!s.target &&
      !!p.target &&
      s.target.name === p.target.name &&
      s.target.hp === p.target.hp &&
      s.target.max === p.target.max &&
      s.target.part === p.target.part &&
      s.target.chance === p.target.chance)
  const sameHudMsg = !('hudMsg' in p) || s.hudMsg === p.hudMsg
  const sameDiscovered = !('discovered' in p) || s.discovered === p.discovered
  if (!samePose || !sameRadar || s.threat !== p.threat || s.aiming !== p.aiming || !sameTarget || !sameHudMsg || !sameDiscovered)
    useGame.setState(patch)
}
