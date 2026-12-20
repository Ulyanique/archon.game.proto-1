// Эталон bec24a9: записан до выделения контроллеров и слоёв панелей.
import '../jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { SettingsTab } from '../../src/ui/Menu/tabs/settings'

import { button, click, host, original, record, reset, root, state } from './harness'
export async function testPanel() {
  await reset()
  await act(async () => root.render(<SettingsTab />))
  assert.ok(host.textContent?.includes('Фонарь / фары багги'), 'привязка L объясняет пеший и автомобильный контекст')
  record('settings:initial')
  await click(button('Высокое'))
  assert.equal(state().settings.quality, 'high')
  record('settings:quality')
  const binding = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'W')!
  await click(binding)
  await act(async () =>
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', bubbles: true, cancelable: true })),
  )
  await act(async () => {
    await new Promise((r) => original.setTimeout(r, 20))
  })
  assert.equal(state().settings.bindings.forward, 'KeyZ')
  record('settings:rebind')
  await click(button('Z'))
  await act(async () =>
    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })),
  )
  assert.equal(state().settings.bindings.forward, 'KeyZ')
  record('settings:cancel')
  await click(button('Сбросить'))
  assert.equal(state().settings.bindings.forward, 'KeyW')
  record('settings:reset')
}
