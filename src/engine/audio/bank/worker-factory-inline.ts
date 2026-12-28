import InlineSoundWorker from './worker?worker&inline'

export function createSoundWorker(): Worker {
  return new InlineSoundWorker()
}
