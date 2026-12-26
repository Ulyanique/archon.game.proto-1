import { HOME_RESPAWN, SURFACE_ENTRY_SPAWN } from '../../game/home'
import { advanceTime } from '../../game/logic'
import { derived } from '../../game/rules'
import { G, useGame } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'

/** Возрождение после смерти у койки в изолированном стартовом бункере. */
export function EngineRespawnAtHome(this: Engine): void {
  const mods = { ...X.propMods }
  for (const p of X.props) {
    if (p.kind === 'corpse' || p.kind === 'item') continue
    const t = p.body.translation()
    if (Math.hypot(t.x - p.home[0], t.y - p.home[1], t.z - p.home[2]) > 0.4) mods[p.id] = [t.x, t.y, t.z]
  }
  advanceTime(4)
  const s = G()
  const d = derived(s.character)
  useGame.setState({
    hp: Math.max(1, Math.round(d.hpMax * 0.6)),
    stamina: d.staminaMax,
    ap: d.apMax,
    bleeding: false,
    infection: false,
    rad: Math.min(s.rad, 35),
    hunger: Math.min(s.hunger, 75),
    thirst: Math.min(s.thirst, 75),
    gameOver: false,
    tactical: false,
    dialogue: null,
    terminal: null,
    shop: null,
    jobsOpen: false,
    homeUi: null,
    menu: null,
    paused: false,
    intro: false,
    target: null,
  })
  const surfaceExit = G().flags.bunker_surface_exit === true
  this.reset({ ...(surfaceExit ? SURFACE_ENTRY_SPAWN : HOME_RESPAWN) }, mods)
  G().note(surfaceExit ? 'Вы очнулись у южных ворот Приёмной-9' : 'Вы очнулись у себя дома в «Приёмной-9»', 'info')
  this.lock()
  this.warmWorld()
}
