// Выполняется внутри Chromium через page.evaluate: только браузерные API.
export async function renderAudioCases(chunk) {
  const mod = await import('./assets/' + chunk)
  const singleton = Object.values(mod).find(
    (v) => v && typeof v === 'object' && typeof v.sfx === 'function' && typeof v.init === 'function',
  )
  if (!singleton) throw new Error('Не найден AudioManager в production module')
  const cases = [
    ...[
      'hurt',
      'step',
      'click',
      'dry',
      'reload',
      'use',
      'coin',
      'craft',
      'door',
      'pickup',
      'term',
      'ok',
      'bad',
      'hit',
      'level',
      'alarm',
      'unknown',
    ].map((n) => ['sfx:' + n, (a) => a.sfx(n)]),
    ...['pistol', 'auto', 'shotgun', 'rifle', 'sniper', 'energy', 'melee', 'throw', 'drone'].map((n) => ['shot:' + n, (a) => a.shot(n)]),
    ...['flesh', 'wood', 'metal'].map((n) => ['impact:' + n, (a) => a.impact(null, n)]),
    ...['dust', 'concrete', 'metal', 'wood'].flatMap((s) =>
      ['walk', 'crouch', 'sprint'].map((g) => ['footstep:' + s + ':' + g, (a) => a.footstep(s, g)]),
    ),
    ['explosion', (a) => a.explosion(null)],
    ['title', (a) => a.titleAmbient(true)],
    ...['wild', 'settlement', 'archon'].map((zone) => [
      'ambience:' + zone,
      (a) => {
        a.villageT = 0
        a.update(1, { ...a.state, zone, night: 0, rad: 0.5 })
      },
    ]),
  ]
  const result = {},
    original = { ac: window.AudioContext, random: Math.random, interval: window.setInterval }
  try {
    window.setInterval = () => 1
    for (const [name, play] of cases) {
      let seed = 173
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 4294967296
      }
      const c = new OfflineAudioContext(2, 70560, 22050)
      window.AudioContext = function () {
        return c
      }
      const a = new singleton.constructor()
      a.init()
      play(a)
      const rendered = await c.startRendering(),
        pcm = new Float32Array(rendered.length * 2)
      pcm.set(rendered.getChannelData(0))
      pcm.set(rendered.getChannelData(1), rendered.length)
      let peak = 0,
        energy = 0
      for (const v of pcm) {
        if (!Number.isFinite(v)) throw Error(name + ': нечисловой sample')
        peak = Math.max(peak, Math.abs(v))
        energy += v * v
      }
      const bytes = new Uint8Array(pcm.buffer)
      let binary = ''
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
      await window.__qaAudioPcm(name, btoa(binary))
      const digest = await crypto.subtle.digest('SHA-256', pcm.buffer)
      result[name] = {
        sha256: [...new Uint8Array(digest)].map((v) => v.toString(16).padStart(2, '0')).join(''),
        peak,
        rms: Math.sqrt(energy / pcm.length),
        frames: rendered.length,
        sampleRate: rendered.sampleRate,
      }
    }
  } finally {
    window.AudioContext = original.ac
    Math.random = original.random
    window.setInterval = original.interval
  }
  return result
}
