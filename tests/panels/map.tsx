// Эталон bec24a9: записан до выделения контроллеров и слоёв панелей.
import '../jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { useGame } from '../../src/game/store'
import { MapTab, chunkColor, colCache, kindOf } from '../../src/ui/Menu/tabs/map'

import { button, click, host, record, reset, root } from './harness'
export async function testPanel() {
  for (const type of ['hub', 'hamlet', 'archive', 'raidcamp', 'camp', 'bunker', 'unknown'])
    assert.ok(['hub', 'archive', 'hostile', 'site'].includes(kindOf(type)))
  colCache.clear()
  const color = chunkColor(-2, 3)
  assert.equal(chunkColor(-2, 3), color)
  assert.equal(colCache.get('-2,3'), color)
  await reset()
  await act(async () => {
    useGame.setState({
      pose: { x: 0, y: 0, z: 0, yaw: 0.4 },
      discovered: Array.from({ length: 25 }, (_, i) => Array.from({ length: 25 }, (_, j) => `${i - 12},${j - 12}`)).flat(),
      quests: { main_power: { stage: 'search', status: 'active', log: [] } },
    })
    root.render(<MapTab />)
  })
  record('map:initial')
  await click(button('Опасные'))
  await click(button('◆ Задания'))
  record('map:filters')
  await click(button('+'))
  record('map:zoom')
  const canvas = host.querySelector('canvas')!
  await act(async () => canvas.dispatchEvent(new window.MouseEvent('mousedown', { clientX: 100, clientY: 100, bubbles: true })))
  await act(async () => canvas.dispatchEvent(new window.MouseEvent('mousemove', { clientX: 180, clientY: 120, bubbles: true })))
  await act(async () => canvas.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true })))
  record('map:drag')
  await click(button('◎ Я'))
  record('map:center')
  await act(async () => canvas.dispatchEvent(new window.WheelEvent('wheel', { deltaY: 100, bubbles: true })))
  record('map:wheel')
}
