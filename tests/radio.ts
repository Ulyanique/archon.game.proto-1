import './stubs'
import assert from 'node:assert/strict'
import { frontOfSlot } from '../src/engine/weather/front'
import { EVENTS, rollEvent } from '../src/game/events'
import { ITEMS } from '../src/game/data'
import { airLine, callsOfNight, CALLS, canGoOnAir, CUTS_PER_SHIFT, cutLine, lineSeconds, nightOf, omenKey, omenWeights, onAirHours, openShift, pendingLine, results, settleCalls, startShift, stormOutlook, stormReport, type Shift } from '../src/game/radio'
import { FACTIONS } from '../src/game/rules'
import { G, useGame } from '../src/game/store'

// ── данные ──
assert.equal(new Set(CALLS.map((call) => call.id)).size, CALLS.length)
const factions = new Set(FACTIONS.map((faction) => faction.id as string))
for (const call of CALLS) {
  const marks = call.lines.filter((line) => line.mark).length
  assert.equal(marks, call.cut ? 1 : 0, `${call.id}: вырезать можно ровно одну важную реплику`)
  assert.ok(call.lines.length >= 3 && call.brief && call.aired.news, call.id)
  for (const outcome of [call.aired, call.cut]) for (const eff of outcome?.eff ?? []) {
    if (eff.t === 'rep') assert.ok(factions.has(eff.f), eff.f)
    if (eff.t === 'give') assert.ok(ITEMS[eff.id], eff.id)
  }
}

// ── расписание ──
assert.ok(onAirHours(20) && onAirHours(47) && onAirHours(48 + 4.9) && !onAirHours(5) && !onAirHours(12))
assert.equal(nightOf(23), nightOf(28), 'полночь не начинает новую смену')
assert.notEqual(nightOf(23), nightOf(47))
const first = callsOfNight(22, 40, [])
assert.equal(first.length, 3)
assert.deepEqual(callsOfNight(23.5, 40, []).map((call) => call.id), first.map((call) => call.id), 'одна ночь — одни звонки')
assert.equal(callsOfNight(22, 80, []).length, 4, 'станцию, которой верят, вызывают чаще')
let heard: string[] = []
for (let night = 0; night < 5; night++) heard = [...heard, ...callsOfNight(22 + night * 24, 40, heard).map((call) => call.id).filter((id) => CALLS.some((call) => call.id === id))]
assert.equal(new Set(heard).size, heard.length, 'звонки не повторяются, пока есть новые')

// ── смена ──
const run = (shift: Shift, cut: (shift: Shift) => boolean) => { while (!shift.done) shift = cut(shift) ? cutLine(shift) : airLine(shift); return shift }
const calls = [CALLS.find((call) => call.id === 'route')!, CALLS.find((call) => call.id === 'spoons')!]
const start = startShift(1, calls, 50)
const open = run(start, () => false), safe = run(start, (shift) => !!pendingLine(shift)?.mark)
assert.equal(results(open)[0].outcome, calls[0].aired)
assert.equal(results(safe)[0].outcome, calls[0].cut)
assert.equal(results(safe)[1].cut, false)
assert.equal(safe.cuts, CUTS_PER_SHIFT - 1)
assert.ok(open.trust > 50 && start.trust === 50, 'состояние не меняется на месте')
let mute = start
for (let i = 0; i < 8; i++) mute = cutLine(mute)
assert.equal(mute.cuts, 0)
assert.equal(cutLine(mute), mute, 'плёнка для склеек кончается')
assert.ok(mute.trust < start.trust, 'тишина посреди безобидной фразы стоит доверия')
assert.equal(results(airLine(start)).length, 0, 'оборванный звонок последствий не имеет')
assert.ok(calls.flatMap((call) => call.lines).every((line) => lineSeconds(line) >= 6 && lineSeconds(line) <= 14))

// ── погода в эфире правдива ──
let checked = 0
for (let time = 20; time < 2400; time += 24) {
  const next = stormOutlook(time), report = stormReport(time)
  assert.equal(report.includes('бури на посёлок не идут'), !next)
  if (next) { assert.ok(next.hours >= 0 && next.hours <= 24 && frontOfSlot(next.front.id) === next.front); checked++ }
  const storm = callsOfNight(time, 40, []).find((call) => /^(storm|calm):/.test(call.id))!
  if (storm.id.startsWith('storm:')) assert.equal(storm.id, `storm:${next!.front.id}`, 'правдивый звонок опирается на настоящую бурю')
}
assert.ok(checked > 20)

// ── последствия ──
useGame.setState({ screen: 'game', time: 12, flags: {}, money: 100, rep: { settlers: 0, cult: 0, machines: 0, raiders: 0 } })
assert.equal(canGoOnAir(), false, 'днём эфира нет')
useGame.setState({ time: 22 })
assert.equal(canGoOnAir(), true)
assert.deepEqual(openShift().calls.map((call) => call.id), first.map((call) => call.id))
let shift = startShift(nightOf(22), calls, 40)
for (let i = 0; i < 2; i++) { shift = airLine(shift); assert.equal(settleCalls(shift).length, 0) }
shift = airLine(shift)
assert.equal(settleCalls(shift).length, 1, 'исход применяется сразу после звонка')
const after = G().rep.settlers
assert.equal(after, -4)
assert.equal(settleCalls(shift).length, 0, 'повторный вызов ничего не удваивает')
assert.equal(G().rep.settlers, after)
assert.equal(canGoOnAir(), false, 'вторая смена за ночь не начинается')
shift = run(shift, () => false)
assert.equal(settleCalls(shift).length, 1)
assert.ok(Math.abs(G().time - 24) < 1e-6, 'смена занимает два часа')
assert.equal(omenWeights(G().flags, G().time).ambush, 1.9)
assert.equal(omenWeights(G().flags, G().time + 40).ambush, undefined, 'слухи забываются')
assert.deepEqual(omenWeights({ [omenKey('ambush')]: 'мусор', [omenKey('trader')]: { mul: NaN, until: 9e9 } }, 1), {}, 'чужие данные в сохранении не ломают события')

// ── слухи меняют частоту событий ──
const share = (bias: Parameters<typeof rollEvent>[4]) => { let hits = 0, all = 0; for (let i = 0; i < 6000; i++) { const kind = rollEvent(i, i * 7, 10, 900, bias); if (kind) { all++; if (kind === 'ambush') hits++ } } return hits / all }
assert.ok(share({ ambush: 1.9 }) > share({}) + 0.08 && share({ ambush: 0.4 }) < share({}) - 0.08)
for (let i = 0; i < 400; i++) assert.equal(rollEvent(i, -i, 10, 900), rollEvent(i, -i, 10, 900, {}), 'без слухов события прежние')
assert.equal(EVENTS.length, 4)
console.log(`RADIO OK: ${CALLS.length} звонков, смена, склейки, погода (${checked} бурь), слухи`)
