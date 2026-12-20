export async function verifyBuggyAudioLifecycle(page) {
  return page.evaluate(async () => {
    const { engine, G } = window.__archon,
      a = window.__vehicleAudioQA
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
