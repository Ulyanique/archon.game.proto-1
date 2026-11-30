import assert from 'node:assert/strict'

export async function unlockVehicleAudio(page, chunk) {
  await page.evaluate(async (chunk) => {
    const mod = await import('./assets/' + chunk)
    const audio = Object.values(mod).find((v) => v && typeof v.vehicleEngine === 'function' && typeof v.init === 'function')
    if (!audio) throw new Error('Production AudioManager not found')
    window.__vehicleAudioQA = audio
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
  assert.ok(await page.evaluate(() => window.__vehicleAudioQA.ready && window.__vehicleAudioQA.ctx.state === 'running'))
}

/** Manual QA can advance seconds of physics in one task. The audible parameter
 * envelope must still get actual AudioContext time before sampling its value. */
export async function waitForEngineEnvelope(page) {
  const until = await page.evaluate(() => window.__vehicleAudioQA.ctx.currentTime + 0.3)
  await page.waitForFunction((until) => window.__vehicleAudioQA.ctx.currentTime >= until, { timeout: 10000 }, until)
}
