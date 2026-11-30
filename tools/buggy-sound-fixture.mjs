import assert from 'node:assert/strict'

export async function unlockBuggyAudio(page, chunk) {
  await page.evaluate(async (chunk) => {
    const mod = await import('./assets/' + chunk)
    const audio = Object.values(mod).find((v) => v && typeof v.vehicleEngine === 'function' && typeof v.init === 'function')
    if (!audio) throw new Error('Production AudioManager not found')
    window.__buggyAudioQA = audio
    const button = document.createElement('button')
    button.id = 'qa-unlock-audio'
    button.style.cssText = 'position:fixed;top:0;left:0;z-index:999999'
    button.textContent = 'QA audio gesture'
    button.onclick = () => {
      audio.init()
      audio.setVolumes(window.__archon.G().settings)
      button.remove()
    }
    document.body.append(button)
  }, chunk)
  await page.click('#qa-unlock-audio')
  assert.ok(await page.evaluate(() => window.__buggyAudioQA.ready && window.__buggyAudioQA.ctx.state === 'running'))
}

// Offline engine-only signal tests use native nodes. Only the policy state read
// is adapted: OfflineAudioContext is 'suspended' before rendering by design.
export async function renderEngineAudioCases(chunk) {
  const mod = await import('./assets/' + chunk)
  const singleton = Object.values(mod).find((v) => v && typeof v.vehicleEngine === 'function')
  const result = {}
  for (const [name, frequency, gain, distance, sfx] of [
    ['idle', 28, 0.025, 1, 1],
    ['drive', 90, 0.06, 1, 1],
    ['reverse', 82, 0.06, 1, 1],
    ['far', 90, 0.06, 35, 1],
    ['muted', 90, 0.06, 1, 0],
    ['off', 0, 0, 1, 1],
  ]) {
    const raw = new OfflineAudioContext(2, 44100, 22050)
    const c = new Proxy(raw, {
      get(t, k) {
        if (k === 'state') return 'running'
        const v = Reflect.get(t, k, t)
        return typeof v === 'function' ? v.bind(t) : v
      },
    })
    const a = new singleton.constructor()
    a.ctx = c
    a.ready = true
    a.sfxBus = c.createGain()
    a.sfxBus.gain.value = sfx
    a.sfxBus.connect(c.destination)
    a.vol.sfx = sfx
    if (frequency) a.vehicleEngine({ frequency, gain, position: { x: 0, y: 0, z: -distance } })
    const rendered = await raw.startRendering(),
      pcm = rendered.getChannelData(0)
    let energy = 0,
      peak = 0,
      crossings = 0
    for (let i = 11025; i < pcm.length; i++) {
      if (!Number.isFinite(pcm[i])) throw new Error('Nonfinite engine PCM')
      energy += pcm[i] * pcm[i]
      peak = Math.max(peak, Math.abs(pcm[i]))
      if (pcm[i] >= 0 && pcm[i - 1] < 0) crossings++
    }
    // Zero-crossings alone confuse harmonics with crank/firing rate. Estimate
    // the first highly correlated period of the settled waveform instead.
    const correlations = []
    let fundamental = 0
    if (peak > 0) {
      for (let lag = 156; lag <= 1104; lag++) {
        let ab = 0,
          aa = 0,
          bb = 0
        for (let i = 22050 + lag; i < pcm.length; i++) {
          const x = pcm[i],
            y = pcm[i - lag]
          ab += x * y
          aa += x * x
          bb += y * y
        }
        correlations[lag] = ab / Math.sqrt(aa * bb)
      }
      for (let lag = 157; lag < 1104; lag++) {
        if (correlations[lag] > 0.98 && correlations[lag] > correlations[lag - 1] && correlations[lag] >= correlations[lag + 1]) {
          fundamental = 22050 / lag
          break
        }
      }
    }
    result[name] = { rms: Math.sqrt(energy / (pcm.length - 11025)), peak, crossings, fundamental }
    a.vehicleEngine(null, true)
  }
  return result
}

export async function verifyBuggyAudioLifecycle(page) {
  return page.evaluate(async () => {
    const { engine, G } = window.__archon,
      a = window.__buggyAudioQA
    const render = () => engine.render(1 / 60, 1, false)
    const release = async () => {
      render()
      await new Promise((r) => setTimeout(r, 250))
      render()
    }
    const ensure = (v, m) => {
      if (!v) throw new Error(m)
    }
    render()
    ensure(a.engineVoice, 'occupied moving engine must be audible')
    G().set({ paused: true })
    await release()
    ensure(!a.engineVoice, 'pause cleanup')
    G().set({ paused: false })
    render()
    ensure(a.engineVoice, 'resume')
    const settings = G().settings
    a.setVolumes({ ...settings, volSfx: 0 })
    render()
    ensure(!a.engineVoice, 'muted effects cleanup')
    a.setVolumes(settings)
    render()
    ensure(a.engineVoice, 'volume restore')
    a.suspend(true)
    ensure(!a.engineVoice, 'visibility suspension cleanup')
    await a.ctx.resume()
    render()
    ensure(a.engineVoice, 'context resume')
    for (let i = 0; i < 4; i++) {
      const previous = a.engineVoice
      ensure(await engine.loadGame('slot2'), 'occupied load')
      ensure(!a.engineVoice, 'reset must release previous graph before next render')
      render()
      ensure(a.engineVoice && a.engineVoice !== previous, 'load creates only a fresh graph')
    }
    engine.newGame(G().character)
    ensure(!a.engineVoice, 'new game leaves no engine voice')
    render()
    ensure(!a.engineVoice, 'unoccupied spawn stays silent')
    return { pause: true, mute: true, suspend: true, occupiedLoads: 4, newGame: true }
  })
}

export function assertEnginePcm(pcm) {
  assert.ok(pcm.idle.rms > 0.001 && pcm.drive.rms > pcm.idle.rms)
  assert.ok(Math.abs(pcm.idle.fundamental - 28) < 1, 'idle PCM fundamental')
  assert.ok(Math.abs(pcm.drive.fundamental - 90) < 1, 'drive PCM fundamental')
  assert.ok(Math.abs(pcm.reverse.fundamental - 82) < 1, 'reverse PCM fundamental')
  assert.ok(pcm.reverse.rms > 0.001)
  assert.ok(pcm.far.rms < pcm.drive.rms * 0.2)
  assert.equal(pcm.muted.peak, 0)
  assert.equal(pcm.off.peak, 0)
  assert.ok(
    Object.values(pcm).every((s) => s.peak < 0.2),
    'bounded engine-only signal; not a full-mix loudness claim',
  )
}
