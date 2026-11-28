import * as THREE from 'three'
import { type AnimClip } from '../../anim'
import { X } from '../../ctx'
import { std } from '../../models'
import type { Actor } from '../actor'
import { ROUTINE_BOARD, ROUTINE_PAPER, routineCargo } from '../actor-resources'
import { angDiff } from '../shared'
export function ActorRender(this: Actor, alpha: number, dt: number): void {
  const g = this.group
  g.position.lerpVectors(this.prev, this.pos, alpha)
  const yaw = this.prevYaw + angDiff(this.prevYaw, this.yaw) * alpha
  g.rotation.y = yaw
  const m = this.model
  const armed = this.state === 'engage' || this.state === 'retreat' || this.kind === 'companion' || this.aimAnim > 0
  if (m.kind === 'humanoid' || m.kind === 'beast') {
    const clip: AnimClip = this.anim.update(dt, {
      speed: this.speedNow,
      aimed: armed,
      firing: this.firedNow,
      reloading: this.reloadT > 0,
      sinceHit: X.now - this.lastHurt,
      dead: this.dead,
      downed: this.downed > 0,
    })
    this.firedNow = false
    const pose = this.anim.pose()
    if (m.kind === 'humanoid') {
      const sw = pose.legSwing
      m.legs[0].rotation.x = sw
      m.legs[1].rotation.x = -sw
      // колено сгибается у той ноги, что идёт назад; пятка не «протыкает» землю
      if (m.knees) {
        m.knees[0].rotation.x = pose.knee
        m.knees[1].rotation.x = Math.max(0, sw) * 0.55
      }
      if (armed) {
        // прицеливание: обе руки к оружию, отдача/перезарядка добавляют движение
        const kick = pose.recoil * 0.22
        const drop = pose.reload * 0.5
        m.arms[0].rotation.x = -1.1 + kick - drop * 0.6
        m.arms[1].rotation.x = -1.35 + kick * 1.4 - drop
      } else {
        m.arms[0].rotation.x = -pose.armSwing
        m.arms[1].rotation.x = pose.armSwing
      }
      // Бытовые позы смешиваются только у мирных NPC, без влияния на боевые клипы.
      const r = this.kind === 'npc' && !this.hostile ? this.routine : undefined
      const action = !this.talking ? r?.action : null,
        carry = !!r?.carrying
      const active = carry || !!action
      this.runtime.routineBlend = THREE.MathUtils.damp(this.runtime.routineBlend, active ? 1 : 0, 10, dt)
      const blend = this.runtime.routineBlend
      if (carry || action === 'inspect' || action === 'sort' || action === 'lift') {
        const t = r?.elapsed ?? 0,
          pulse = Math.sin(t * (action === 'sort' ? 5 : 2))
        this.runtime.routineArm = carry ? -0.8 : action === 'inspect' ? -0.87 : action === 'lift' ? -0.7 : -1.05 + pulse * 0.12
      }
      if (blend > 0.001 && !armed) for (const a of m.arms) a.rotation.x = THREE.MathUtils.lerp(a.rotation.x, this.runtime.routineArm, blend)
      if (!this.runtime.cargo && r?.def.id === 'market-supply') {
        this.runtime.cargo = routineCargo()
        this.runtime.cargo.name = 'routine-cargo'
        this.runtime.cargo.scale.setScalar(0.44)
        this.runtime.cargo.position.set(0, 1.08, 0.4)
        g.add(this.runtime.cargo)
      }
      if (!this.runtime.clipboard && r) {
        this.runtime.clipboard = new THREE.Group()
        this.runtime.clipboard.name = 'routine-clipboard'
        const board = new THREE.Mesh(ROUTINE_BOARD, std('#5c4e35'))
        this.runtime.clipboard.add(board)
        const paper = new THREE.Mesh(ROUTINE_PAPER, std('#c9c5ad'))
        paper.position.y = 0.016
        this.runtime.clipboard.add(paper)
        this.runtime.clipboard.position.set(0, 1.08, 0.43)
        this.runtime.clipboard.rotation.x = -0.25
        g.add(this.runtime.clipboard)
      }
      if (this.runtime.cargo) this.runtime.cargo.visible = !!carry && blend > 0.5
      if (this.runtime.clipboard) this.runtime.clipboard.visible = action === 'inspect' && !carry && blend > 0.5
      if (m.gun) m.gun.visible = armed
      if (m.head) {
        // «взгляд»: у мирных провожает игрока, у бойцов смотрит на цель
        const look = this.kind === 'npc' && !this.hostile && this.dist < 7
        if (look)
          m.head.rotation.y = Math.max(
            -0.7,
            Math.min(0.7, angDiff(yaw, Math.atan2(X.player.pos.x - this.pos.x, X.player.pos.z - this.pos.z))),
          )
        else m.head.rotation.y *= 0.9
      }
      g.position.y += pose.bob
      if (clip === 'death' || this.downed > 0) g.rotation.x = pose.lean
      else g.rotation.x = pose.lean * 0.6
      // крен корпуса в шаге: без него походка остаётся «на рельсах»
      g.rotation.z = pose.roll * (clip === 'run' ? 1.4 : 1)
    } else {
      for (let i = 0; i < 4; i++)
        m.legs[i].rotation.x =
          Math.sin(this.anim.phase * 1.4 + (i % 2 ? Math.PI : 0) + (i > 1 ? 1 : 0)) * 0.9 * Math.min(1, this.speedNow / 2)
      g.rotation.x = this.attackAnim > 0 ? -0.4 : 0
    }
    if (this.attackAnim > 0) this.attackAnim -= dt
  } else if (m.kind === 'drone') {
    g.position.y += Math.sin(X.now * 2 + this.pos.x) * 0.08
  }
  this.dist = this.pos.distanceTo(X.player.pos)
}
