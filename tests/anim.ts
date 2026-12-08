// Автомат анимации: приоритеты клипов, плавные переходы, фаза шага.
import { AnimStateMachine, pickClip, BLEND_TIME, type AnimInput } from '../src/engine/anim'

let fails = 0
const ok = (c: boolean, name: string, info = '') => { if (c) console.log('ok  ', name, info); else { fails++; console.log('FAIL', name, info) } }
const input = (o: Partial<AnimInput> = {}): AnimInput => ({
  speed: 0, aimed: false, firing: false, reloading: false, sinceHit: 99, dead: false, downed: false, ...o,
})

ok(pickClip(input()) === 'idle', 'стоя без оружия — idle')
ok(pickClip(input({ speed: 1.2 })) === 'walk', 'медленно идёт — walk')
ok(pickClip(input({ speed: 4 })) === 'run', 'бежит — run')
ok(pickClip(input({ aimed: true })) === 'aim', 'на месте с оружием — aim')
ok(pickClip(input({ speed: 1.2, aimed: true })) === 'walk', 'идёт с оружием — walk, а не aim')
ok(pickClip(input({ aimed: true, reloading: true })) === 'reload', 'перезарядка важнее прицела')
ok(pickClip(input({ reloading: true, firing: true })) === 'reload', 'перезарядка важнее выстрела')
ok(pickClip(input({ firing: true, sinceHit: 0 })) === 'hit', 'попадание важнее выстрела')
ok(pickClip(input({ dead: true, downed: true, sinceHit: 0 })) === 'death', 'смерть важнее всего')
ok(pickClip(input({ downed: true })) === 'hit', 'раненый компаньон — hit')

const m = new AnimStateMachine()
m.update(1 / 60, input())
ok(m.clip === 'idle', 'старт с idle')
m.update(1 / 60, input({ speed: 4 }))
ok(m.clip === 'run' && m.blend < 0.5, 'переход в run начинается с нулевого веса', m.blend.toFixed(2))
for (let i = 0; i < 30; i++) m.update(1 / 60, input({ speed: 4 }))
ok(m.blend === 1, 'переход завершается за ~0,16 с', `${(BLEND_TIME * 1000).toFixed(0)} мс`)

const p0 = m.pose()
ok(Math.abs(p0.legSwing) <= 1 && p0.lean > 0, 'в беге есть наклон вперёд и размах ног', `lean ${p0.lean.toFixed(2)}`)
const phase0 = m.phase
m.update(1 / 60, input({ speed: 0 }))
ok(m.phase === phase0, 'в покое фаза шага не растёт')

// фаза шага должна зависеть от реального перемещения, а не от времени
const slow = new AnimStateMachine(), fast = new AnimStateMachine()
for (let i = 0; i < 30; i++) { slow.update(0.1, input({ speed: 1 })); fast.update(0.1, input({ speed: 4 })) }
ok(fast.phase > slow.phase * 2, 'быстрый шаг прокручивает фазу быстрее', `${slow.phase.toFixed(1)} vs ${fast.phase.toFixed(1)}`)

// выстрел — импульс, а не «пока зажато»
const s = new AnimStateMachine()
s.triggerFire()
s.update(1 / 60, input({ aimed: true }))
ok(s.clip === 'fire', 'выстрел перебивает прицел')
for (let i = 0; i < 12; i++) s.update(1 / 60, input({ aimed: true }))
ok(s.clip === 'aim', 'после импульса возвращается в aim')

// перезарядка оружия опускает руки
const r = new AnimStateMachine()
for (let i = 0; i < 40; i++) r.update(1 / 60, input({ aimed: true, reloading: true }))
ok(r.pose().reload > 0.9, 'прогресс перезарядки доходит до 1', r.pose().reload.toFixed(2))

// ── походка: колено и крен ─────────────────────────────────────────────
// Колено должно сгибаться только на «задней» ноге и не уходить в минус (нога не выгибается назад).
const w = new AnimStateMachine()
let kneeMin = 1, kneeMax = -1, rollMax = 0
for (let i = 0; i < 120; i++) {
  w.update(1 / 60, input({ speed: 1.4 }))
  const p = w.pose()
  kneeMin = Math.min(kneeMin, p.knee); kneeMax = Math.max(kneeMax, p.knee)
  rollMax = Math.max(rollMax, Math.abs(p.roll))
}
ok(kneeMin >= 0, 'колено не выгибается в обратную сторону', kneeMin.toFixed(3))
ok(kneeMax > 0.3, 'в шаге колено заметно сгибается', kneeMax.toFixed(2))
ok(rollMax > 0.005, 'есть крен корпуса в шаге', rollMax.toFixed(3))

// в покое колено выпрямлено — персонаж не «сидит на корточках» без причины
const idle = new AnimStateMachine()
for (let i = 0; i < 60; i++) idle.update(1 / 60, input({ speed: 0 }))
ok(idle.pose().knee < 0.05, 'в стойке колено выпрямлено', idle.pose().knee.toFixed(3))

// смерть фиксирует позу: колени подогнуты, корпус у земли
const dead = new AnimStateMachine()
for (let i = 0; i < 30; i++) dead.update(1 / 60, input({ speed: 0, dead: true }))
ok(dead.pose().lean < -1, 'смерть роняет корпус', dead.pose().lean.toFixed(2))
ok(dead.pose().knee > 0.2, 'в смерти колени подогнуты', dead.pose().knee.toFixed(2))

console.log(fails ? `\nANIM FAILS ${fails}` : '\nANIM OK')
process.exit(fails ? 1 : 0)
