import assert from 'node:assert/strict'
import { registerSpatialOutput, trackOneShot } from '../src/engine/audio/manager-methods/voice-lifecycle'

function node() {
  return { disconnected: 0, disconnect() { this.disconnected++ } } as any
}
function source() {
  return { disconnected: 0, onended: null as null | ((event: Event) => void), disconnect() { this.disconnected++ } } as any
}
function end(s: ReturnType<typeof source>) {
  assert.equal(typeof s.onended, 'function', 'source owns an end cleanup handler')
  s.onended!(new Event('ended'))
}

const spatialOut = node()
const lowpass = node()
const panner = node()
registerSpatialOutput(spatialOut, [lowpass, panner])
const tone = source()
const noise = source()
const toneGain = node()
const noiseFilter = node()
const noiseGain = node()
trackOneShot(spatialOut, tone, [toneGain])
trackOneShot(spatialOut, noise, [noiseFilter, noiseGain])
end(tone)
assert.equal(tone.disconnected, 1)
assert.equal(toneGain.disconnected, 1)
assert.equal(panner.disconnected, 0, 'panner remains while another voice still uses it')
end(noise)
assert.equal(noiseFilter.disconnected, 1)
assert.equal(noiseGain.disconnected, 1)
assert.equal(lowpass.disconnected, 1)
assert.equal(panner.disconnected, 1)

const sharedBus = node()
const sharedSource = source()
const privateGain = node()
trackOneShot(sharedBus, sharedSource, [privateGain])
end(sharedSource)
assert.equal(privateGain.disconnected, 1)
assert.equal(sharedBus.disconnected, 0, 'shared output buses are never disconnected')

console.log('AUDIO VOICE LIFECYCLE OK: one-shot cleanup and shared spatial-chain lifetime')
