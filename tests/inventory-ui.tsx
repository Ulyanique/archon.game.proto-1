import './jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ITEMS } from '../src/game/data'
import { newCharacter, useGame } from '../src/game/store'
import { InventoryTab } from '../src/ui/Menu/tabs/inventory'
import { inventoryCategories, inventoryIds } from '../src/ui/Menu/inventory/selectors'

const inventory = { w_pistol: 1, w_shotgun: 1, m_stim: 3, c_scrap: 8, c_powder: 5, a_9mm: 24, q_package: 1, doc_recipe_ammo: 1 }
const copy = structuredClone(inventory)
for (const cat of ['all', 'weapon', 'medicine'] as const)
  for (const sort of ['name', 'weight', 'value'] as const) {
    const expected = Object.keys(inventory).filter((id) => cat === 'all' || ITEMS[id].cat === cat)
    expected.sort((a, b) =>
      sort === 'name'
        ? ITEMS[a].name.localeCompare(ITEMS[b].name)
        : sort === 'weight'
          ? ITEMS[b].weight * inventory[b as keyof typeof inventory] - ITEMS[a].weight * inventory[a as keyof typeof inventory]
          : ITEMS[b].value - ITEMS[a].value,
    )
    assert.deepEqual(inventoryIds(inventory, cat, '', sort), expected)
  }
assert.deepEqual(inventoryIds({ ...inventory, unknown: 1 }, 'all', 'СКАРАБЕЙ', 'name'), ['w_pistol'])
assert.deepEqual(inventoryCategories(inventory), ['all', 'weapon', 'medicine', 'component', 'ammo', 'quest', 'document'])
assert.deepEqual(inventory, copy, 'селекторы не меняют store')
console.log('ok   фильтрация, сортировка, регистр поиска, порядок категорий и неизменность входов')

const host = document.getElementById('root')!,
  root = createRoot(host)
const state = () => useGame.getState()
const button = (text: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim().startsWith(text))!
const row = (id: string) =>
  [...host.querySelectorAll<HTMLElement>('[draggable="true"]')].find((e) => e.textContent?.includes(ITEMS[id].name))!
const click = async (el: HTMLElement) => {
  assert.ok(el)
  await act(async () => el.click())
}
const input = async (el: HTMLInputElement, value: string) => {
  assert.ok(el)
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!.call(el, value)
    el.dispatchEvent(new window.Event('input', { bubbles: true }))
  })
}
const errors: unknown[][] = [],
  originalError = console.error
console.error = (...args: unknown[]) => {
  errors.push(args)
}
try {
  await act(async () => {
    useGame.setState({
      screen: 'game',
      inventory: { ...inventory },
      equipped: { weapon: 'w_pistol', armor: null },
      quick: ['w_pistol', null, null, null, null, null, null, null],
      character: { ...newCharacter(), invested: { engineering: 60, repair: 50 }, perks: [] },
      cond: { w_pistol: 40 },
      money: 500,
      flags: {},
      hp: 5,
      notes: [],
    })
    root.render(<InventoryTab />)
  })
  assert.equal(host.querySelectorAll('[draggable="true"]').length, Object.keys(inventory).length)
  const search = host.querySelector<HTMLInputElement>('[placeholder="Поиск…"]')!
  await input(search, 'скарабей')
  assert.equal(host.querySelectorAll('[draggable="true"]').length, 1)
  await click(row('w_pistol'))
  assert.ok(button('Ремонт'))
  await click(button('Ремонт'))
  assert.ok(state().cond.w_pistol > 40)
  assert.equal(state().inventory.c_scrap, 6)
  await click(button('2'))
  assert.equal(state().quick[1], 'w_pistol')
  await input(host.querySelector<HTMLInputElement>('input[type="number"]')!, '3')
  await click(button('▦ Сетка'))
  assert.ok(button('☰ Список'))
  await click(button('Мастерская'))
  assert.equal(
    host.querySelector<HTMLInputElement>('input[type="number"]')!.value,
    '3',
    'детали/количество сохраняются при смене подэкрана',
  )
  const ammoBefore = state().inventory.a_9mm
  const recipe = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Создать' && !b.disabled)!
  await click(recipe)
  assert.equal(state().inventory.a_9mm, ammoBefore + 12)
  assert.equal(state().inventory.c_scrap, 5)
  assert.equal(state().inventory.c_powder, 4)
  await click(button('Предметы'))
  assert.equal(search.value, 'скарабей')
  await input(search, '')
  assert.equal(host.querySelector<HTMLInputElement>('input[type="number"]')!.value, '3')
  const slots = () => host.querySelectorAll<HTMLElement>('[title="Клик — очистить"]')
  await act(async () => {
    const event = new window.Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', { value: { getData: () => 'm_stim' } })
    slots()[2].dispatchEvent(event)
  })
  assert.equal(state().quick[2], 'm_stim')
  await click(slots()[2])
  assert.equal(state().quick[2], null)
  await act(async () => row('m_stim').dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true })))
  assert.equal(state().inventory.m_stim, 2)
  assert.ok(state().hp > 5)
  await click(row('q_package'))
  await click(button('Выбросить'))
  assert.equal(state().inventory.q_package, 1, 'квестовый предмет не теряется')
  await click(row('c_scrap'))
  await input(host.querySelector<HTMLInputElement>('input[type="number"]')!, '999')
  await click(button('Выбросить'))
  assert.equal(state().inventory.c_scrap, undefined, 'размер выброса ограничен реальным стеком')
  assert.ok(host.textContent?.includes('Выберите предмет'))
  assert.deepEqual(errors, [], 'ошибки React после декомпозиции')
  console.log('ok   list/grid, поиск, выбор/количество, ремонт, крафт, DnD, быстрые слоты, использование и выброс')
} finally {
  await act(async () => root.unmount())
  console.error = originalError
}
console.log('INVENTORY UI OK')
