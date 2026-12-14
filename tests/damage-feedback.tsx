import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { HudViewState } from '../src/ui/Hud/useHudState'
import { Crosshair } from '../src/ui/Hud/crosshair'

const render = (hit: HudViewState['hit']) =>
  renderToStaticMarkup(
    <Crosshair
      ctx={
        {
          aiming: false,
          spreadPx: 4,
          hit,
          interactPrompt: null,
          holdPrompt: null,
          driving: false,
          swimming: false,
        } as unknown as HudViewState
      }
    />,
  )

const crit = render({ id: 1, kill: true, crit: true, damage: 36 })
assert.match(crit, />36\s+CRIT</, 'hit feedback shows the damage and critical marker')
assert.match(crit, /text-red-500/, 'kill marker remains distinct')
assert.match(crit, /hit-damage/, 'damage feedback animates')

const zero = render({ id: 2, kill: false, crit: false, damage: 0 })
assert.doesNotMatch(zero, /hit-damage/, 'zero or unspecified damage does not create a floating number')

console.log('damage feedback ok')
