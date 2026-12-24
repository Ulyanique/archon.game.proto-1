import * as THREE from 'three'
import { reach } from '../../../anim/reach'
import { std, type ActorModel } from '../../../models'
import { FIGURE } from '../../../models/actors/parts/figure'
import type { Actor } from '../../actor'
import { ROUTINE_BOARD, ROUTINE_PAPER, routineCargo } from '../../actor-resources'

const hand = new THREE.Vector3(), POLE = new THREE.Vector3(), rest = new THREE.Quaternion(), held = new THREE.Quaternion()

export function renderRoutinePose(this: Actor, m: ActorModel, armed: boolean, dt: number) {
  const g = this.group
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
  if (blend > 0.001 && !armed) {
    if (m.elbows) m.arms.forEach((arm, i) => {
      // Ладони ложатся на бока ящика, на планшет и карандаш, а при сортировке ходят по прилавку в противоходе.
      const side = i ? 1 : -1, stir = action === 'sort' ? Math.sin((r?.elapsed ?? 0) * 5 + i * Math.PI) * 0.07 : 0, elbow = m.elbows![i]!, fold = elbow.rotation.x
      if (action === 'inspect' && !carry) hand.set(i ? 0.13 : -0.05 + Math.sin((r?.elapsed ?? 0) * 6) * 0.02, i ? 1.05 : 1.11, 0.36)
      else hand.set(side * 0.17 + stir, 1.03 + (action === 'lift' ? -0.12 : 0), 0.38 + stir)
      rest.copy(arm.quaternion)
      reach(arm, elbow, hand, FIGURE.upperArm, FIGURE.foreArm, POLE.set(side * 0.6, -1, -0.2))
      held.copy(arm.quaternion)
      arm.quaternion.slerpQuaternions(rest, held, blend)
      elbow.rotation.x = THREE.MathUtils.lerp(fold, elbow.rotation.x, blend)
    })
    else for (const arm of m.arms) arm.rotation.x = THREE.MathUtils.lerp(arm.rotation.x, this.runtime.routineArm, blend)
  }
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
}
