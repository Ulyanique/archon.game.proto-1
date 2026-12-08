// Эталон bec24a9: записан до выделения контроллеров и слоёв панелей.
import '../jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { newCharacter, useGame } from '../../src/game/store'
import { TERMINALS } from '../../src/game/story'
import { getTerm } from '../../src/ui/Overlays/hacking'
import { TerminalUI } from '../../src/ui/Overlays/terminal'

import { click, host, record, reset, root, state } from './harness'
export async function testPanel() {
  for (const id of Object.keys(TERMINALS)) assert.equal(getTerm(id), TERMINALS[id])
  assert.equal(getTerm('unknown').entries[0].body, 'Пусто. Или так задумано.')
  assert.equal(getTerm('proc:1:2').entries.length, 3)
  await reset()
  await act(async () => {
    useGame.setState({ terminal: { id: 'admin' } })
    root.render(<TerminalUI />)
  })
  record('terminal:initial')
  const entry = () =>
    [...host.querySelectorAll<HTMLElement>('.cursor-pointer')].find((e) => e.textContent?.includes('Журнал энергопотока'))!
  await click(entry())
  const xp = state().character.xp
  assert.equal(state().flags['read:admin:a3'], true)
  record('terminal:read')
  await click(entry())
  assert.equal(state().character.xp, xp)
  record('terminal:read-once')
  await act(async () => useGame.setState({ terminal: { id: 'church' } }))
  assert.ok(host.textContent?.includes('Выберите запись.'))
  record('terminal:changed-id')
  await reset()
  await act(async () => {
    useGame.setState({
      terminal: { id: 'admin' },
      character: { ...newCharacter(), special: { S: 1, P: 1, E: 1, C: 1, I: 1, A: 1, L: 1 }, background: 'wastelander' },
    })
    root.render(<TerminalUI />)
  })
  await click(entry())
  assert.ok(host.textContent?.includes('Требуется Взлом 30'))
  assert.equal(state().flags['read:admin:a3'], undefined)
  record('terminal:locked-entry')
}
