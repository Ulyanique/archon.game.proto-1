import assert from 'node:assert/strict'

// Engine-only PCM is captured from the real running AudioContext. Chromium's
// offline HRTF renderer can stall at time=0; this uses the actual realtime DSP,
// not an equal-power replacement or a faked context policy state.
export async function renderEngineAudioCases({ chunk, profile }) {
  const mod = await import('./assets/' + chunk)
  const singleton = Object.values(mod).find((v) => v && typeof v.vehicleEngine === 'function')
  const c = window.__vehicleAudioQA?.ctx
  if (!c || c.state !== 'running') throw new Error('Engine PCM requires a user-unlocked running AudioContext')
  // Capture on the audio render thread: main-thread ScriptProcessor callbacks
  // can drop/reuse blocks under headless load and corrupt a pitch measurement.
  if (!(window.__enginePcmWorklets ??= new WeakSet()).has(c)) {
    const url = URL.createObjectURL(
      new Blob(
        [
          `
      class EnginePcmRecorder extends AudioWorkletProcessor {
        constructor(options) {
          super(); this.skip=options.processorOptions.skipFrames;
          this.remaining=options.processorOptions.captureFrames;
          this.block=new Float32Array(4096);this.used=0;this.zero=new Float32Array(128);
        }
        process(inputs,outputs) {
          for(const channels of outputs)for(const data of channels)data.fill(0);
          const data=inputs[0]?.[0]??this.zero;
          for(let i=0;i<data.length;i++) {
            if(this.skip>0){this.skip--;continue;}
            this.block[this.used++]=data[i];this.remaining--;
            if(this.used===this.block.length||this.remaining===0) {
              const buffer=this.used===this.block.length?this.block.buffer:this.block.slice(0,this.used).buffer;
              this.port.postMessage({buffer,done:this.remaining===0},[buffer]);
              if(this.remaining===0)return false;
              this.block=new Float32Array(4096);this.used=0;
            }
          }
          return true;
        }
      }
      registerProcessor('engine-pcm-recorder',EnginePcmRecorder);
    `,
        ],
        { type: 'text/javascript' },
      ),
    )
    try {
      await c.audioWorklet.addModule(url)
      window.__enginePcmWorklets.add(c)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  const listener = c.listener,
    values = { positionX: 0, positionY: 0, positionZ: 0, forwardX: 0, forwardY: 0, forwardZ: -1, upX: 0, upY: 1, upZ: 0 },
    previous = Object.fromEntries(Object.keys(values).map((k) => [k, listener[k].value]))
  for (const [key, value] of Object.entries(values)) listener[key].value = value
  try {
    const result = {}
    const cases =
      profile === 'outboard'
        ? [
            ['idle', 30, 0.022, 1, 1],
            ['drive', 95, 0.06, 1, 1],
            ['reverse', 95, 0.0435, 1, 1],
            ['ventilated', 125, 0.03, 1, 1],
            ['far', 95, 0.06, 35, 1],
            ['muted', 95, 0.06, 1, 0],
            ['off', 0, 0, 1, 1],
          ]
        : [
            ['idle', 28, 0.025, 1, 1],
            ['drive', 90, 0.06, 1, 1],
            ['reverse', 82, 0.06, 1, 1],
            ['far', 90, 0.06, 35, 1],
            ['muted', 90, 0.06, 1, 0],
            ['off', 0, 0, 1, 1],
          ]
    for (const [name, frequency, gain, distance, sfx] of cases) {
      await window.__qaEnginePcmProgress?.(`${profile ?? 'buggy'}:${name}:start`)
      const a = new singleton.constructor()
      a.ctx = c
      a.ready = true
      a.sfxBus = c.createGain()
      a.sfxBus.gain.value = sfx
      a.vol.sfx = sfx
      // QA-only worklet records the engine bus and emits silence to destination.
      const length = Math.ceil(c.sampleRate * 2),
        pcm = new Float32Array(length),
        recorder = new AudioWorkletNode(c, 'engine-pcm-recorder', {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          outputChannelCount: [2],
          processorOptions: { skipFrames: Math.ceil(c.sampleRate * 0.5), captureFrames: length },
        })
      a.sfxBus.connect(recorder)
      recorder.connect(c.destination)
      let offset = 0,
        timer
      try {
        if (frequency) a.vehicleEngine({ profile, frequency, gain, position: { x: 0, y: 0, z: -distance } })
        await new Promise((resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error(`Realtime engine capture timed out: ${profile ?? 'buggy'}:${name}, state=${c.state}`)),
            10000,
          )
          recorder.port.onmessage = (e) => {
            const data = new Float32Array(e.data.buffer)
            pcm.set(data, offset)
            offset += data.length
            if (e.data.done) resolve()
          }
        })
      } finally {
        clearTimeout(timer)
        recorder.port.onmessage = null
        recorder.port.close()
        recorder.disconnect()
        a.sfxBus.disconnect()
        a.vehicleEngine(null, true)
      }
      await window.__qaEnginePcmProgress?.(`${profile ?? 'buggy'}:${name}:captured`)
      let energy = 0,
        peak = 0,
        crossings = 0
      for (let i = 1; i < pcm.length; i++) {
        if (!Number.isFinite(pcm[i])) throw new Error('Nonfinite engine PCM')
        energy += pcm[i] * pcm[i]
        peak = Math.max(peak, Math.abs(pcm[i]))
        if (pcm[i] >= 0 && pcm[i - 1] < 0) crossings++
      }
      // Find the dominant low-frequency component from the settled PCM.
      // Goertzel + Hann window identifies the dominant low-frequency component
      // without mistaking harmonic zero crossings for the firing frequency.
      let fundamental = 0,
        strongest = 0
      if (peak > 0) {
        const length = Math.floor(c.sampleRate / 2),
          windowed = new Float32Array(length)
        for (let i = 0; i < length; i++)
          windowed[i] = pcm[pcm.length - length * 2 + i * 2] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (length - 1)))
        for (let frequency = 20; frequency <= 140; frequency += 0.5) {
          const coefficient = 2 * Math.cos((2 * Math.PI * frequency) / (c.sampleRate / 2))
          let p = 0,
            q = 0
          for (const sample of windowed) {
            const value = sample + coefficient * p - q
            q = p
            p = value
          }
          const power = p * p + q * q - coefficient * p * q
          if (power > strongest) {
            strongest = power
            fundamental = frequency
          }
        }
      }
      result[name] = { rms: Math.sqrt(energy / (pcm.length - 1)), peak, crossings, fundamental }
    }
    return result
  } finally {
    for (const [key, value] of Object.entries(previous)) listener[key].value = value
  }
}

export function assertEnginePcm(pcm, profile) {
  assert.ok(pcm.idle.rms > 0.001 && pcm.drive.rms > pcm.idle.rms)
  const outboard = profile === 'outboard'
  assert.ok(Math.abs(pcm.idle.fundamental - (outboard ? 30 : 28)) < 1, 'idle PCM fundamental')
  assert.ok(Math.abs(pcm.drive.fundamental - (outboard ? 95 : 90)) < 1, 'drive PCM fundamental')
  assert.ok(Math.abs(pcm.reverse.fundamental - (outboard ? 95 : 82)) < 1, 'reverse PCM fundamental')
  assert.ok(pcm.reverse.rms > 0.001)
  if (outboard) assert.ok(Math.abs(pcm.ventilated.fundamental - 125) < 1 && pcm.ventilated.rms < pcm.drive.rms, 'unloaded outboard PCM')
  assert.ok(pcm.far.rms < pcm.drive.rms * 0.2)
  assert.equal(pcm.muted.peak, 0)
  assert.equal(pcm.off.peak, 0)
  assert.ok(
    Object.values(pcm).every((s) => s.peak < 0.2),
    'bounded engine-only signal; not a full-mix loudness claim',
  )
}
