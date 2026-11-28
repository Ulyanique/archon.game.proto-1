import { flag } from '../../../game/logic'
import { G } from '../../../game/store'
import type { Spec } from '../../sites'

export function doorOpen(s: Spec) {
  return (
    !!(G().flags['door:' + s.id] ?? s.defaultOpen) || !!(s.openFlag && flag(s.openFlag)) || !!(s.lock?.power && flag('archive_breaker_off'))
  )
}
