import { isBoating, toggleMooring } from '../vehicles'
import { isDriving, toggleVehicleCamera, toggleVehicleLights } from '../vehicles'
import { equipWeapon } from '../../game/logic'
import { G, useGame, type TabId } from '../../game/store'
import { audio } from '../audio'
import { photo } from '../photo/state'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { Input, quickSlot, reload, setTactical, throwGrenade, tryGrab } from '../player'
export function EngineOnKey(this: Engine, e: KeyboardEvent): void {
  const s = G()
  if (s.screen !== 'game') return
  const B = s.settings.bindings
  const uiOpen = !!(s.menu || s.dialogue || s.terminal || s.shop || s.jobsOpen || s.homeUi)
  // Нативную навигацию кнопок (Tab) и прокрутку (Space/стрелки) забираем себе,
  // только когда мир в фокусе. В меню/диалогах/терминале/паузе/экране смерти
  // она должна работать как обычно.
  const worldFocused = s.locked && !s.paused && !uiOpen && !s.gameOver
  if (!worldFocused && ['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) return
  if (worldFocused && ['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault()
  if (e.repeat) return
  Input.keys.add(e.code)
  if (s.gameOver) return
  if (e.code === 'Escape') {
    if (photo().on) this.photo.stop()
    else if (uiOpen) this.closeUI()
    else if (s.paused) this.resume()
    else {
      useGame.setState({ paused: true })
      this.unlock()
    }
    return
  }
  if (s.paused) return
  // Vehicle-only context: V remains body-part selection on foot. Rebinding the
  // camera to a menu key must still select the camera while seated, not open that menu.
  if (isDriving() && e.code === (B.vehicleCamera ?? 'KeyV') && !uiOpen && s.locked) {
    toggleVehicleCamera()
    return
  }
  if (isDriving() && e.code === B.flash && !uiOpen && s.locked && toggleVehicleLights()) {
    audio.sfx('click')
    return
  }
  const tabKeys: [string, TabId][] = [
    [B.inventory, 'inventory'],
    [B.character, 'character'],
    [B.map, 'map'],
    [B.journal, 'quests'],
    [B.skills, 'skills'],
    [B.factions, 'factions'],
    [B.archive, 'archive'],
  ]
  for (const [k, t] of tabKeys)
    if (e.code === k) {
      this.openTab(t)
      return
    }
  if (e.code === B.menu) {
    if (s.menu) this.closeUI()
    else this.openTab('character')
    return
  }
  if (uiOpen) return
  if (!s.locked) return
  if (isBoating() && e.code === B.jump) {
    toggleMooring()
    return
  }
  if (isDriving()) {
    if (e.code === B.use) this.useAction()
    return
  }
  if (e.code === B.use) this.useAction()
  else if (e.code === B.reload) reload()
  else if (e.code === B.grab) tryGrab()
  else if (e.code === B.grenade) throwGrenade()
  else if (e.code === B.tactical) setTactical(!s.tactical)
  else if (e.code === B.aimpart) {
    const order = ['head', 'torso', 'arms', 'legs'] as const
    useGame.setState({ aimPart: order[(order.indexOf(s.aimPart) + 1) % 4] })
  } else if (e.code === B.holster) equipWeapon('fists')
  else if (e.code === B.flash) {
    X.player.flash = !X.player.flash
    audio.sfx('click')
  } else if (/^Digit[1-8]$/.test(e.code)) quickSlot(+e.code.slice(5) - 1)
}
