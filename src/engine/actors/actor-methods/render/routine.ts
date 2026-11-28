import * as THREE from 'three'
import { std, type ActorModel } from '../../../models'
import type { Actor } from '../../actor'
import { ROUTINE_BOARD, ROUTINE_PAPER, routineCargo } from '../../actor-resources'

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
}
