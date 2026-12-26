import { bus, openDialogue, setFlag } from '../../game/logic'
import { G, useGame } from '../../game/store'
import { removeCompanion, spawnCompanion } from '../actors'
import { audio } from '../audio'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { spawnDrop } from '../interact'
import { Input, camForward, cycleWeapon, releaseHeld } from '../player'
import { writeEmergencyGameCheckpoint } from './game-recovery'
export function EngineBindEvents(this: Engine): void {
  let exitCheckpointWritten = false
  const writeExitCheckpoint = () => {
    if (exitCheckpointWritten) return
    exitCheckpointWritten = true
    writeEmergencyGameCheckpoint.call(this)
  }
  window.addEventListener('resize', this.resize)
  window.addEventListener('beforeunload', writeExitCheckpoint)
  window.addEventListener('pagehide', writeExitCheckpoint)
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === this.canvas
    const s = G()
    useGame.setState({ locked })
    if (
      !locked &&
      s.screen === 'game' &&
      !s.menu &&
      !s.dialogue &&
      !s.terminal &&
      !s.shop &&
      !s.jobsOpen &&
      !s.homeUi &&
      !s.gameOver &&
      !s.paused &&
      this.running
    )
      useGame.setState({ paused: true })
  })
  document.addEventListener('visibilitychange', () => {
    audio.suspend(document.hidden)
  })
  window.addEventListener('keydown', this.onKey)
  window.addEventListener('keyup', (e) => {
    Input.keys.delete(e.code)
  })
  window.addEventListener('blur', () => {
    Input.keys.clear()
    Input.mouse.clear()
  })
  this.canvas.addEventListener('mousedown', (e) => {
    const s = G()
    if (s.screen !== 'game') return
    if (!s.locked && !s.menu && !s.dialogue && !s.terminal && !s.shop && !s.jobsOpen && !s.homeUi && !s.gameOver && !s.paused) {
      this.lock()
      return
    }
    if (!s.locked) return
    Input.mouse.add(e.button)
    if (e.button === 0) {
      if (X.player.held) releaseHeld(true)
      else this.fireQueued = 0.15
    }
  })
  window.addEventListener('mouseup', (e) => {
    Input.mouse.delete(e.button)
  })
  window.addEventListener('mousemove', (e) => {
    if (G().locked) {
      Input.dx += e.movementX
      Input.dy += e.movementY
    }
  })
  window.addEventListener(
    'wheel',
    (e) => {
      if (G().locked && G().screen === 'game') cycleWeapon(e.deltaY > 0 ? 1 : -1)
    },
    { passive: true },
  )
  window.addEventListener('contextmenu', (e) => e.preventDefault())
  bus.on('drop', (id: string, n: number) => {
    camForward(this._f)
    spawnDrop(id, n, X.camera.position.clone().addScaledVector(this._f, 1.0), this._f.clone().multiplyScalar(3))
  })
  bus.on('placeLantern', () => this.lanterns.place())
  bus.on('recruit', () => spawnCompanion())
  bus.on('companion_leave', () => removeCompanion())
  bus.on('openShop', (id: string) => useGame.setState({ shop: { id, npcName: id }, dialogue: null }))
  bus.on('dialogue', (npc: string, node: string) => {
    useGame.setState({ terminal: null })
    openDialogue(npc, node)
  })
  bus.on('usePressed', () => this.useAction())
  bus.on('dialogueOpen', () => {
    // NPC открывают разговор напрямую, не через событие dialogue.
    // Засчитываем любой действительно открытый диалог, в том числе по E.
    setFlag('tut_talk')
    document.exitPointerLock?.()
  })
  bus.on('dialogueClose', () => {
    const s = G()
    if (s.screen === 'game' && !s.gameOver && !s.menu && !s.terminal && !s.shop && !s.homeUi)
      setTimeout(() => {
        if (!G().dialogue && !G().shop && !G().terminal && !G().menu && !G().homeUi) this.lock()
      }, 30)
  })
  useGame.subscribe((s, p) => {
    if ((s.terminal && !p.terminal) || (s.shop && !p.shop) || (s.jobsOpen && !p.jobsOpen) || (s.homeUi && !p.homeUi))
      document.exitPointerLock?.()
  })
  bus.on('homeSleep', () => {
    audio.sfx('ok')
    void this.saveGame('auto')
  })
  bus.on('death', () => {
    document.exitPointerLock?.()
    this.deathT = 0
  })
  bus.on('levelup', () => audio.sfx('level'))
  bus.on('sfx', (n: string) => audio.sfx(n))
  bus.on('quest', () => audio.sfx('ok'))
}
