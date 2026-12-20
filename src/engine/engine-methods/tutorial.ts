import { flag, setFlag } from '../../game/logic'
import { G } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
export function EngineTutorial(this: Engine): void {
  const s = G()
  if (s.flags.tut_done) return
  const P = X.player
  if (!flag('tut_move') && (Math.abs(P.pos.x - this.startPos.x) > 4 || Math.abs(P.pos.z - this.startPos.z) > 4)) setFlag('tut_move')
  if (!flag('tut_tac') && s.tactical) setFlag('tut_tac')
  if (!flag('tut_quest') && Object.values(s.quests).some((q) => q.status === 'active')) setFlag('tut_quest')
  if (!flag('tut_jobs') && s.jobsOpen) setFlag('tut_jobs')
  if (!flag('tut_map') && s.menu === 'map') setFlag('tut_map')
  // все шаги закрыты — свернуть подсказку и запомнить в сейве
  if (
    !flag('tut_done') &&
    ['tut_move', 'tut_menu', 'tut_talk', 'tut_shot', 'tut_tac', 'tut_grab', 'tut_quest', 'tut_jobs', 'tut_map'].every((k) => flag(k))
  ) {
    setFlag('tut_done')
    s.note('Обучение пройдено — удачи в пустоши', 'good')
  }
}
