import type { AudioManager } from '../manager'
export function playAlarm(this: AudioManager, o: GainNode) {
  for (let i = 0; i < 3; i++) this.synthesis.tone(o, 900, 600, 0.3, 0.2, 'square', i * 0.35)
}
