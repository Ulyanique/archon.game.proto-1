// Эталон bec24a9: записан до выделения контроллеров и слоёв панелей.
import '../jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { ITEMS } from '../../src/game/data'
import { useGame } from '../../src/game/store'
import { ShopUI } from '../../src/ui/Overlays/shop'

import { button, click, host, record, reset, root, state } from './harness'
export async function testPanel() {
  await reset()
  await act(async () => {
    useGame.setState({ shop: { id: 'oskar', npcName: 'Оскар' } })
    root.render(<ShopUI />)
  })
  record('shop:initial')
  assert.ok(!host.textContent?.includes(ITEMS.q_package.name))
  const buy = [...host.querySelectorAll<HTMLElement>('.row')]
    .find((e) => e.textContent?.includes(ITEMS.a_9mm.name))!
    .querySelector('button')!
  const ammo = state().inventory.a_9mm
  await click(buy)
  assert.equal(state().inventory.a_9mm, ammo + 1)
  record('shop:buy')
  await click(button('только мусор'))
  record('shop:junk')
  await click(button('продать мусор'))
  assert.equal(state().inventory.c_scrap, undefined)
  assert.equal(state().inventory.m_stim, 3)
  assert.equal(state().inventory.w_pistol, 1)
  record('shop:sell')
  await act(async () => useGame.setState({ flags: { ...state().flags, 'cash:oskar': 0, 'cash_t:oskar': state().time } }))
  record('shop:empty-cash')
}
