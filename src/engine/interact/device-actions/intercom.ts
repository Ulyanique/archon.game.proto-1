import { flag, openDialogue } from '../../../game/logic'
import type { Spec } from '../../sites'

export function intercomAction(s: Spec) {
  return {
    prompt: () => (flag('archive_open') ? null : 'Переговорное устройство'),
    act: () => openDialogue('gatekeeper', s.node ?? 'door'),
  }
}
