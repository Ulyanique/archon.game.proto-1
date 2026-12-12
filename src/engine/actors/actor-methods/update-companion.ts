import { HOME_COMPANION_SPOT } from '../../../game/home'
import { setFlag } from '../../../game/logic'
import { derived } from '../../../game/rules'
import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'
import { X } from '../../ctx'
import { updateActorSpatialIndex } from '../spatial-index'
import { doorOpen } from '../../interact/doors'
import type { Actor } from '../actor'
import { _a, _b } from '../actor-resources'
import { COMP_LINES, COMP_WEAPON } from '../shared'

function openUnlockedDoorAhead(actor: Actor) {
  for (const d of X.doors) {
    const s = d.spec
    if (s.mode !== 'hinge' || s.lock || s.gate || s.openFlag || doorOpen(s)) continue
    if (Math.abs(actor.pos.y - s.y) < 1.35 && Math.hypot(actor.pos.x - s.x, actor.pos.z - s.z) < 1.55) {
      setFlag('door:' + d.id, true)
    }
  }
}

export function ActorUpdateCompanion(this: Actor, dt: number): void {
  const P = X.player
  const g = G()
  if (!g.companion.active) return
  if (this.state === 'downed') {
    this.downed -= dt
    this.move(0, 0, 0, dt)
    if (this.downed <= 0) {
      this.hp = this.maxHp * 0.5
      this.state = 'idle'
    }
    return
  }
  this.hp = Math.min(this.maxHp, this.hp + dt * 0.8)
  const stayHome = !!g.flags.kira_home
  const stayHere = !!g.flags.kira_wait
  const d = this.pos.distanceTo(P.pos)
  if (!stayHome && !stayHere && (d > 45 || this.pos.y < P.pos.y - 25)) {
    this.teleportNear()
    return
  }
  // поиск цели
  let tgt: Actor | null = null
  let best = stayHome ? 14 : 38
  for (const a of X.actors) {
    if (a.dead || a.kind === 'companion' || !a.hostileNow() || a.disabled) continue
    const dd = a.pos.distanceTo(this.pos)
    if (
      dd < best &&
      X.phys.los(_a.set(this.pos.x, this.pos.y + 1.4, this.pos.z), _b.set(a.pos.x, a.pos.y + a.height * 0.6, a.pos.z), this.body)
    ) {
      best = dd
      tgt = a
    }
  }
  if (tgt && !stayHere && !stayHome) {
    this.faceTarget(tgt.pos, dt, 10)
    if (best > 22) this.walkTo(tgt.pos.x, tgt.pos.z, 4.2, dt, 18, false, false, tgt.pos.y)
    else if (best < 8) {
      const away = this.pos.clone().sub(tgt.pos).setY(0).normalize()
      this.walkTo(this.pos.x + away.x * 5, this.pos.z + away.z * 5, 3.8, dt, 0.5, false, false, this.pos.y)
    } else this.move(0, 0, 0, dt)
    if (this.fireCd <= 0) {
      this.fireCd = (60 / COMP_WEAPON.rpm) * 1.2
      this.shoot(COMP_WEAPON, _b.set(tgt.pos.x, tgt.pos.y + tgt.height * 0.65, tgt.pos.z), 'companion', 1)
      if (g.settings.showThreat) {
        /* ничего */
      }
    }
    return
  }
  // лечение игрока
  this.healT -= dt
  if (this.healT <= 0 && g.hp < derived(g.character).hpMax * 0.3 && d < 8) {
    this.healT = 150
    useGame.setState({ hp: Math.min(derived(g.character).hpMax, g.hp + 45), bleeding: false })
    g.note('Кира перевязывает вас', 'good')
    audio.sfx('use')
  }
  this.chatT -= dt
  if (this.chatT <= 0 && d < 10) {
    this.chatT = 70 + Math.random() * 90
    g.note('Кира: «' + COMP_LINES[Math.floor(Math.random() * COMP_LINES.length)] + '»', 'info')
  }
  // секреты
  for (const it of X.interactables) {
    if (!it.secret || G().flags['seen:' + it.id]) continue
    if (it.pos().distanceTo(this.pos) < 9) {
      setFlag('seen:' + it.id, true)
      g.note('Кира: «Слышишь? За этой стеной пустота. Что-то тут не так.»', 'good')
    }
  }
  if (stayHome) {
    const hd = Math.hypot(this.pos.x - HOME_COMPANION_SPOT.x, this.pos.z - HOME_COMPANION_SPOT.z)
    if (hd > 95) {
      this.pos.set(HOME_COMPANION_SPOT.x, HOME_COMPANION_SPOT.y, HOME_COMPANION_SPOT.z)
      updateActorSpatialIndex(this)
      this.prev.copy(this.pos)
      this.yaw = HOME_COMPANION_SPOT.yaw
      this.body.setTranslation({ x: this.pos.x, y: this.pos.y + this.cOff, z: this.pos.z }, true)
      this.path = []
      return
    }
    openUnlockedDoorAhead(this)
    const arrived = this.walkTo(HOME_COMPANION_SPOT.x, HOME_COMPANION_SPOT.z, 3.2, dt, 0.55, false, true, HOME_COMPANION_SPOT.y)
    if (arrived) {
      if (d < 6) this.faceTarget(P.pos, dt, 3)
      else this.turnTo(HOME_COMPANION_SPOT.yaw, dt, 3)
    }
    return
  }
  if (stayHere) {
    this.move(0, 0, 0, dt)
    this.faceTarget(P.pos, dt, 2)
    return
  }
  const playerFloorY = P.pos.y - 0.92
  if (d > 3.8) {
    openUnlockedDoorAhead(this)
    this.walkTo(P.pos.x, P.pos.z, d > 10 ? 7 : d > 6 ? 5 : 3.6, dt, 3, false, false, playerFloorY)
  } else {
    this.move(0, 0, 0, dt)
    if (d < 6) this.faceTarget(P.pos, dt, 2)
  }
  // защита от застревания
  this.stuckT += this.speedNow < 0.3 && d > 8 ? dt : -this.stuckT
  if (this.stuckT > 4) {
    this.teleportNear()
    this.stuckT = 0
  }
}
