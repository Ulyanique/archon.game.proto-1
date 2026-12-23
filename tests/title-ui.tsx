import './jsdomsetup'
import assert from 'node:assert/strict'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { Title } from '../src/ui/Title'
import { useGame } from '../src/game/store'
import { engine } from '../src/engine/engine'
import { writeSave } from '../src/engine/saves'

const node = document.getElementById('root')!, root = createRoot(node)
const render = async (ready: boolean) => {
  await act(async () => { root.render(<Title ready={ready} />); await new Promise((r) => setTimeout(r, 20)) })
}
const key = async (key: string, code = '') => {
  await act(async () => { window.dispatchEvent(new window.KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 10)) })
}
const waitFor = async (predicate: () => boolean, message: string) => {
  const deadline = Date.now() + 2_000
  while (!predicate() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 10))
  assert.ok(predicate(), message)
}
const button = (text: string) => [...node.querySelectorAll<HTMLButtonElement>('nav button')].find((b) => b.textContent?.includes(text))!
const calls: string[] = []
const startedCharacters: import('../src/game/rules').Character[] = []
let lockCalls = 0
const oldLoad = engine.loadGame
const oldNewGame = engine.newGame
const oldLock = engine.lock
engine.loadGame = ((slot: string) => { calls.push(slot) }) as typeof engine.loadGame
engine.newGame = ((character: import('../src/game/rules').Character) => { startedCharacters.push(character) }) as typeof engine.newGame
engine.lock = (() => { lockCalls++ }) as typeof engine.lock
try {
  localStorage.clear()
  useGame.setState({ screen: 'title', titleReady: true })
  await render(false)
  assert.ok(button('Новая игра') === undefined) // При запуске кнопка честно пишет «Подготовка мира».
  assert.ok(button('Подготовка мира').disabled)
  assert.ok(button('Продолжить').disabled && button('Загрузить').disabled)
  await key('n', 'KeyN'); assert.equal(node.querySelector('[role="dialog"]'), null)
  await render(true)
  await key('ArrowDown')
  assert.ok(document.activeElement?.textContent?.includes('Настройки'), 'стрелки пропускают недоступные сохранения')
  await key('o', 'KeyO')
  assert.equal(node.querySelector('[role="dialog"]')?.getAttribute('aria-label'), 'Настройки')
  const controls = [...node.querySelectorAll<HTMLElement>('[role="dialog"] button:not(:disabled),[role="dialog"] input:not(:disabled),[role="dialog"] select:not(:disabled)')]
  controls[controls.length - 1].focus()
  await key('Tab')
  assert.equal(document.activeElement, controls[0])
  await key('Escape')
  assert.equal(node.querySelector('[role="dialog"]'), null)
  assert.equal(document.activeElement, button('Настройки'))
  await key('Home'); await key('Enter')
  // Enter на сфокусированной кнопке исполняется браузером, не второй раз общим слушателем.
  assert.equal(node.querySelector('[role="dialog"]'), null)
  await act(async () => { button('Новая игра').click(); await waitFor(() => startedCharacters.length === 1, 'button action after loading transition') })
  assert.equal(startedCharacters.length, 1, 'первая кнопка запускает новую игру после показа loading transition')
  assert.equal(startedCharacters[0].archetype, 'fighter', 'новая игра использует стандартный боевой профиль')
  assert.equal(startedCharacters[0].background, 'courier')
  assert.equal(startedCharacters[0].level, 1)
  assert.equal(lockCalls, 1, 'после создания движок сразу захватывает управление')
  assert.equal(node.querySelector('[role="dialog"]'), null, 'выбор персонажа не показывается перед стартом')
  assert.equal(node.querySelectorAll('nav[aria-label="Главное меню"] button').length, 6)
  await key('n', 'KeyN')
  await act(async () => { await waitFor(() => startedCharacters.length === 2, 'keyboard action after loading transition') })
  assert.equal(startedCharacters.length, 2, 'горячая клавиша новой игры также запускает стандартного персонажа после loading transition')
  await key('h', 'KeyH')
  assert.equal(node.querySelector('[role="dialog"]')?.getAttribute('aria-label'), 'Управление')
  assert.ok(node.querySelector('[role="dialog"]')?.textContent?.includes('WASD'))
  assert.ok(node.querySelector('.title-shell')?.hasAttribute('inert'))
  await key('Escape'); await key('a', 'KeyA')
  assert.equal(node.querySelector('[role="dialog"]')?.getAttribute('aria-label'), 'О проекте')
  await key('Escape')
  const image = node.querySelector<HTMLImageElement>('.title-art')!
  assert.ok(image && image.alt === '' && image.getAttribute('aria-hidden') === 'true')
  await act(async () => { image.dispatchEvent(new window.Event('load')) })
  assert.equal(engine.titleArtVisible, true)
  await act(async () => { image.dispatchEvent(new window.Event('error')) })
  assert.equal(engine.titleArtVisible, false, 'ошибка иллюстрации возвращает WebGL-фон')
  assert.ok(!image.classList.contains('is-ready'))
  for(const b of node.querySelectorAll<HTMLButtonElement>('nav button')){
    assert.ok(b.getAttribute('aria-label') && b.getAttribute('aria-keyshortcuts'))
    assert.ok(node.querySelector('#'+b.getAttribute('aria-describedby')))
  }
  console.log('ok   шесть рабочих пунктов, управление/о проекте, описания/горячие клавиши, загрузка и отказ иллюстрации')
  console.log('ok   запуск, блокировка пустых сохранений, стрелки, фокус, Tab и Esc')

  await act(async () => { useGame.setState({ screen: 'game' }) })
  const now = Date.now
  try {
    Date.now = () => 100
    await writeSave('auto', { character: { level: 1 } }, 'Старый маршрут')
    Date.now = () => 200
    await writeSave('slot1', { character: { level: 2 } }, 'Новый маршрут')
    localStorage.setItem('archon.save.slot2', JSON.stringify({ slot: 'slot2', json: '{}', sum: 'bad', ts: 300, label: 'Повреждено', level: 9 }))
  } finally { Date.now = now }
  await act(async () => { useGame.setState({ screen: 'title' }); await new Promise((r) => setTimeout(r, 20)) })
  await render(false)
  assert.ok(button('Продолжить').disabled)
  await key('c', 'KeyC'); await key('l', 'KeyL')
  assert.equal(calls.length, 0, 'горячие клавиши не обходят готовность движка')
  await render(true)
  assert.ok(button('Продолжить').textContent?.includes('Новый маршрут'))
  await key('с', 'KeyC') // Физическая клавиша работает и при русской раскладке.
  await act(async () => { await waitFor(() => calls.length === 1, 'continue action after loading transition') })
  assert.deepEqual(calls, ['slot1'])
  await key('l', 'KeyL')
  assert.equal(node.querySelector('[role="dialog"]')?.getAttribute('aria-label'), 'Загрузка')
  assert.ok(!node.querySelector('[role="dialog"]')?.textContent?.includes('Повреждено'))
  await key('Escape')
  console.log('ok   самое свежее корректное сохранение, русская раскладка, ready-gate')
} finally {
  engine.loadGame = oldLoad
  engine.newGame = oldNewGame
  engine.lock = oldLock
  await act(async () => root.unmount())
  localStorage.clear()
}
console.log('\nTITLE UI OK')
