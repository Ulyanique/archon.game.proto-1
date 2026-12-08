// Доступность (P1 §3): настройки, ErrorBoundary и focus trap панелей.
import './jsdomsetup'
import assert from 'node:assert/strict'
import { act, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from '../src/ui/ErrorBoundary'
import { useFocusTrap } from '../src/ui/hooks/useFocusTrap'
import { loadSettings } from '../src/game/store/settings'

const host = document.getElementById('root')!,
  root = createRoot(host)

// ───────────────────────── Настройки ─────────────────────────
const saved = localStorage.getItem('archon.settings')
localStorage.removeItem('archon.settings')
const def = loadSettings()
assert.equal(def.colorblind, 'none')
assert.equal(def.uiScale, 1)
assert.equal(def.noShake, false)
// Старый сохранённый объект без новых полей дополняется значениями по умолчанию
localStorage.setItem('archon.settings', JSON.stringify({ quality: 'high', fov: 90 }))
const merged = loadSettings()
assert.equal(merged.quality, 'high')
assert.equal(merged.fov, 90)
assert.equal(merged.colorblind, 'none')
assert.equal(merged.uiScale, 1)
assert.equal(merged.noShake, false)
localStorage.setItem('archon.settings', JSON.stringify({ colorblind: 'deuteranopia', uiScale: 1.3, noShake: true }))
const kept = loadSettings()
assert.equal(kept.colorblind, 'deuteranopia')
assert.equal(kept.uiScale, 1.3)
assert.equal(kept.noShake, true)
if (saved === null) localStorage.removeItem('archon.settings')
else localStorage.setItem('archon.settings', saved)
console.log('ok   настройки доступности: значения по умолчанию и слияние со старым сохранением')

// ───────────────────────── ErrorBoundary ─────────────────────────
// Причина сбоя — внешнее состояние: после «Продолжить» дерево должно восстановиться.
let fail = true
function Broken() {
  if (fail) throw new Error('тестовый сбой')
  return <div>цело</div>
}
await act(async () => root.render(<ErrorBoundary><Broken /></ErrorBoundary>))
assert.ok(host.textContent?.includes('Сбой интерфейса'), 'граница показывает понятное сообщение')
assert.ok(!host.textContent?.includes('цело'), 'сбой не пропускается в дерево')
const again = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Продолжить')!
await act(async () => {
  fail = false
  again.click()
})
assert.ok(host.textContent?.includes('цело'), 'кнопка «Продолжить» сбрасывает границу и возвращает дерево')
await act(async () => root.render(null))
console.log('ok   ErrorBoundary ловит сбой UI и позволяет продолжить')

// ───────────────────────── Focus trap ─────────────────────────
function TrapCase() {
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card)
  return (
    <div ref={card}>
      <button>первая</button>
      <button>вторая</button>
    </div>
  )
}
await act(async () => root.render(<TrapCase />))
const buttons = [...host.querySelectorAll<HTMLButtonElement>('button')]
assert.equal(document.activeElement, buttons[0], 'при появлении панели фокус на первом элементе')
const tab = (shift = false) => {
  const e = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true })
  buttons[1].dispatchEvent(e)
  return e
}
await act(async () => buttons[1].focus())
let e = tab()
assert.equal(document.activeElement, buttons[0], 'Tab с последнего элемента возвращается на первый')
assert.equal(e.defaultPrevented, true, 'Tab не уходит из панели')
await act(async () => buttons[0].focus())
e = tab(true)
assert.equal(document.activeElement, buttons[1], 'Shift+Tab с первого элемента уходит на последний')
assert.equal(e.defaultPrevented, true)
// Посторонняя клавиша обрабатывается выше и не перехватывается
let seen = ''
function KeyCase() {
  useEffect(() => {
    const h = (ev: KeyboardEvent) => {
      seen = ev.key
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])
  return <div />
}
await act(async () => root.render(<KeyCase />))
await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: '1', bubbles: true })))
assert.equal(seen, '1', 'фокус-граница не глушит клавиши вне своих')
await act(async () => root.render(null))
console.log('ok   focus trap: цикл Tab, фокус на первом элементе, чужие клавиши пропускаются')
console.log('ACCESSIBILITY OK')
