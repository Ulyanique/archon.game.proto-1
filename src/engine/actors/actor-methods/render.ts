import { renderHumanoidPose } from './render/humanoid'
import { renderBeastPose } from './render/beast'
import { type AnimClip } from '../../anim'
import { X } from '../../ctx'
import type { Actor } from '../actor'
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
      renderHumanoidPose.call(this, m, pose, clip, armed, yaw, dt)
    } else {
      renderBeastPose.call(this, m)
    }
    if (this.attackAnim > 0) this.attackAnim -= dt
  } else if (m.kind === 'drone') {
    g.position.y += Math.sin(X.now * 2 + this.pos.x) * 0.08
  }
  const hitOffset = this.runtime.hitResponse.update(dt)
  g.position.x += hitOffset.x
  g.position.z += hitOffset.z
  this.dist = this.pos.distanceTo(X.player.pos)
}
