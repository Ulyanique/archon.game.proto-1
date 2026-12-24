import type { AudioManager } from '../manager'
import { playAlarm } from './alarm'
import { playBad } from './bad'
import { playClick } from './click'
import { playCoin } from './coin'
import { playCraft } from './craft'
import { playDoor } from './door'
import { playDry } from './dry'
import { playHit } from './hit'
import { playHurt } from './hurt'
import { playLevel } from './level'
import { playMurmur } from './murmur'
import { playOk } from './ok'
import { playPickup } from './pickup'
import { playReload } from './reload'
import { playSplice } from './splice'
import { playStep } from './step'
import { playTerm } from './term'
import { playUse } from './use'
export const sfxRecipes: ReadonlyMap<string, (this: AudioManager, o: GainNode) => void> = new Map([
  ['hurt', playHurt],
  ['step', playStep],
  ['click', playClick],
  ['dry', playDry],
  ['reload', playReload],
  ['use', playUse],
  ['coin', playCoin],
  ['craft', playCraft],
  ['door', playDoor],
  ['pickup', playPickup],
  ['term', playTerm],
  ['ok', playOk],
  ['bad', playBad],
  ['hit', playHit],
  ['level', playLevel],
  ['alarm', playAlarm],
  ['murmur', playMurmur],
  ['splice', playSplice],
])
