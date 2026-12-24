import type { AudioState } from '../levels'
import type { AudioManager } from '../manager'
import { spaceWet, type Space } from '../synth/space'

/** Отклик сменяется на тихом мгновении: подмена посреди хвоста щёлкнула бы. */
const DUCK = 0.22
export const spaceOf = (st: AudioState): Space => st.space ?? (st.indoor ? 'room' : 'open')

export function updateSpace(this: AudioManager, st: AudioState) {
  if (!this.bank) return
  const wanted = spaceOf(st), now = this.ctx.currentTime
  if (wanted === this.space.current && this.space.at === null) return
  if (wanted === this.space.current) { this.space.at = null; this.revSend.gain.setTargetAtTime(spaceWet(wanted), now, 0.06); return }
  const buffer = this.bank.space(wanted)
  if (!buffer) return
  if (this.space.at === null) { this.space.at = now + DUCK; this.revSend.gain.setTargetAtTime(0, now, 0.05); return }
  if (now < this.space.at) return
  this.reverb.normalize = false
  this.reverb.buffer = buffer
  this.space.current = wanted
  this.space.at = null
  this.revSend.gain.setTargetAtTime(spaceWet(wanted), now, 0.08)
}
