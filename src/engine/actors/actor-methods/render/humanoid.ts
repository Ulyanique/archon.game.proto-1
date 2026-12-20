import type { AnimClip, Pose } from '../../../anim'
import { X } from '../../../ctx'
import type { ActorModel } from '../../../models'
import type { Actor } from '../../actor'
import { angDiff } from '../../shared'
import { MELEE_WINDUP_SECONDS } from '../../melee-windup'
import { renderRoutinePose } from './routine'

export function renderHumanoidPose(this: Actor, m: ActorModel, pose: Pose, clip: AnimClip, armed: boolean, yaw: number, dt: number) {
  const g = this.group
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
  if (this.meleeWindup > 0) {
    const tell = Math.min(1, this.meleeWindup / MELEE_WINDUP_SECONDS)
    m.arms[0].rotation.x -= tell * 0.65
    m.arms[1].rotation.x -= tell * 0.4
  }
  renderRoutinePose.call(this, m, armed, dt)
  if (m.gun) m.gun.visible = armed
  if (m.head) {
    // «взгляд»: у мирных провожает игрока, у бойцов смотрит на цель
    const look = this.kind === 'npc' && !this.hostile && this.dist < 7
    if (look) m.head.rotation.y = Math.max(-0.7, Math.min(0.7, angDiff(yaw, Math.atan2(X.player.pos.x - this.pos.x, X.player.pos.z - this.pos.z))))
    else m.head.rotation.y *= 0.9
  }
  g.position.y += pose.bob
  if (clip === 'death' || this.downed > 0) g.rotation.x = pose.lean
  else g.rotation.x = pose.lean * 0.6
  // крен корпуса в шаге: без него походка остаётся «на рельсах»
  g.rotation.z = pose.roll * (clip === 'run' ? 1.4 : 1)
}
