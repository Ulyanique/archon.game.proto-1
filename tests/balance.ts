// Балансовые тесты правил: цены, XP-кривая, капы навыков, ярусы опасности.
// Чистые функции — без DOM и физики, поэтому идут быстро и стабильно в CI.
import './stubs'
import { priceOf, xpForLevel, levelFromXp, skillValue, SKILL_CAP, MAX_LEVEL, calcDamage, checkChance, rollCheck, derived, ARCHETYPES } from '../src/game/rules'
import { dangerTier } from '../src/engine/actors'

let fails = 0
const ok = (cond: boolean, name: string, info = '') => {
  if (cond) console.log('ok  ', name, info)
  else { fails++; console.log('FAIL', name, info) }
}
const near = (a: number, b: number, eps = 0.02) => Math.abs(a - b) <= eps

// ───── экономика ─────
const buy0 = priceOf(100, true, 0, 0, 0, false)
const sell0 = priceOf(100, false, 0, 0, 0, false)
ok(near(buy0, 125, 1), 'цена покупки ×1,25 при бартере 0', `= ${buy0}`)
ok(near(sell0, 45, 1), 'цена продажи ×0,45 при бартере 0', `= ${sell0}`)
ok(sell0 / buy0 < 0.45, 'спред покупка/продажа гуманнее прежних 78% потерь', `спред ${(100 - (sell0 / buy0) * 100).toFixed(0)}%`)

const buyMax = priceOf(100, true, 100, 0, 0, false)
const sellMax = priceOf(100, false, 100, 0, 0, false)
ok(buyMax < buy0, 'бартер снижает цену покупки', `${buy0} → ${buyMax}`)
ok(sellMax > sell0, 'бартер повышает цену продажи', `${sell0} → ${sellMax}`)
ok(goodRepCheaper(), 'положительная репутация даёт скидку')

function goodRepCheaper() {
  return priceOf(100, true, 0, 0, 100) < priceOf(100, true, 0, 0, 0) && priceOf(100, false, 0, 0, 100) > priceOf(100, false, 0, 0, 0)
}
ok(priceOf(100, true, 0, 0.5) > buy0, 'дефицит поднимает цену')
ok(priceOf(1, true, 100, 0, 200) >= 1, 'цена не бывает нулевой')

// ───── XP-кривая ─────
const total20 = xpForLevel(MAX_LEVEL - 1)
ok(total20 <= 14000, 'до 20 уровня нужно ≤ 14 000 XP', `= ${total20}`)
ok(levelFromXp(total20) === MAX_LEVEL, 'порог 20 уровня действительно даёт 20 lvl')
ok(levelFromXp(total20 - 1) === MAX_LEVEL - 1, 'за порогом 20 уровня ещё 19 lvl')
ok(xpForLevel(1) < xpForLevel(5) && xpForLevel(5) < xpForLevel(10), 'кривая монотонна')
ok(levelFromXp(0) === 1, 'с нулём XP — первый уровень')
// ~40 XP за обычного врага + 2–3 тыс. XP за контент → 20 уровень достижим
ok(total20 / 40 <= 320, 'до капа хватает ≤ 320 обычных врагов', `= ${(total20 / 40).toFixed(0)}`)

// ───── навыки ─────
const a = ARCHETYPES[0]
const ch = { name: 'T', gender: 'x', look: 0, archetype: a.id, background: 'courier', special: a.special, invested: { smallArms: 60 } as any, tagged: ['smallArms'], level: 5, xp: 0, skillPoints: 0, perkPoints: 0, perks: [] as any }
ok(skillValue(ch, 'smallArms') <= SKILL_CAP, 'навык не превышает кап', `= ${skillValue(ch, 'smallArms')} / ${SKILL_CAP}`)
ch.invested = { smallArms: 400 } as any
ok(skillValue(ch, 'smallArms') === SKILL_CAP, 'перекачанный навык упирается в кап')

// ───── проверки и урон ─────
const c50 = checkChance(ch, 'smallArms', 25)
ok(c50 >= 0 && c50 <= 100, 'шанс проверки в диапазоне 0–100', `= ${c50}`)
ok(checkChance(ch, 'smallArms', 100) < checkChance(ch, 'smallArms', 10), 'сложная проверка труднее')
const dmgHead = calcDamage(20, 'head', 0, false)
const dmgBody = calcDamage(20, 'torso', 0, false)
ok(dmgHead > dmgBody, 'голова получает больше урона', `${dmgHead} vs ${dmgBody}`)
ok(calcDamage(20, 'torso', 10, false) < dmgBody, 'DR снижает урон')

// ───── ярусы опасности ─────
const t0 = dangerTier(0, 0).tier
const tNear = dangerTier(100, 0).tier
const tFar = dangerTier(1500, 500).tier
ok(t0 === 1 && tNear === 1, 'у хаба ярус 1', `${t0} / ${tNear}`)
ok(tFar > 1.5, 'вдали ярус заметно выше базового', `= ${tFar}`)
ok(dangerTier(1500, 500).mul > dangerTier(600, 0).mul, 'урон врагов растёт с дистанцией')
const d = derived(ch)
ok(d.hpMax > 0 && d.apMax >= 7, 'производные характеристики валидны', `hp ${d.hpMax} ap ${d.apMax}`)

// ───── проверка броска ─────
let succ = 0
for (let i = 0; i < 2000; i++) if (rollCheck(ch, 'smallArms', 40).result !== 'fail') succ++;
ok(succ > 1200, 'навык ~90 против сложности 40 проходит заметно чаще половины', `${(succ / 20).toFixed(0)}%`)

console.log(fails ? `\nBALANCE FAILS ${fails}` : '\nBALANCE OK')
process.exit(fails ? 1 : 0)
