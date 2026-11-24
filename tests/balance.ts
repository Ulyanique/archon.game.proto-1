// Балансовые тесты правил: цены, XP-кривая, капы навыков, ярусы опасности.
// Чистые функции — без DOM и физики, поэтому идут быстро и стабильно в CI.
import './stubs'
import { priceOf, xpForLevel, levelFromXp, skillValue, SKILL_CAP, MAX_LEVEL, calcDamage, checkChance, rollCheck, derived, ARCHETYPES } from '../src/game/rules'
import { dangerTier } from '../src/engine/actors'
import { TUTORIAL, TUTORIAL_TOTAL, tutorialProgress, tutorialStep } from '../src/game/tutorial'
import { useGame } from '../src/game/store'
import { EVENTS, rollEvent, eventCooldownLeft, EVENT_BY_ID, eventNote } from '../src/game/events'
import { shopCash, shopPrice, sellItem, buyItem, shopStock, equipWeapon } from '../src/game/logic'
import { choiceViews } from '../src/game/logic'
import { DIALOGUES } from '../src/game/story'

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

// ───── динамические события ─────
{
  ok(EVENTS.length === 4, 'заданы 4 типа событий', EVENTS.map((e) => e.id).join(','))
  const near = rollEvent(0, 0, 10, 40)
  ok(near === null, 'рядом с хабом событий нет')
  let found = 0
  for (let i = 0; i < 500; i++) for (const t of [3, 7, 12, 18]) if (rollEvent(i, -i, t, 400)) found++
  ok(found > 50, 'на периферии события случаются регулярно', `${found} из 2000 клетко-часов`)
  ok(found < 1200, 'события не перегружают мир', `${found} из 2000`)
  // типы: у каждого свои условия
  const kinds = new Set<string>()
  for (let i = 0; i < 400; i++) for (const t of [2, 9, 15, 21]) { const k = rollEvent(i * 3, i, t, 900); if (k) kinds.add(k) }
  ok(kinds.size >= 3, 'встречаются разные типы событий', [...kinds].join(','))
  ok(EVENTS.every((e) => e.weight > 0 && e.minDist > 0), 'у событий есть вес и дистанция')
  ok(eventCooldownLeft('ambush', 10, 9) > 0, 'у события есть кулдаун', String(eventCooldownLeft('ambush', 10, 9)))
  ok(eventCooldownLeft('ambush', 30, 9) === 0, 'спустя время кулдаун истекает')
  ok(eventCooldownLeft('trader', 10, undefined) === 0, 'без прошлой записи кулдауна нет')
  const note = eventNote('ambush', 300, 400)
  ok(note.note.includes('500') || /\d+ м/.test(note.note), 'заметка о событии указывает дистанцию', note.note)
  ok(EVENT_BY_ID.caravan.name === 'Караван', 'у события есть читаемое имя')
}

// ───── касса торговца ─────
{
  useGame.setState({ money: 0, time: 9.5, flags: {}, inventory: { c_scrap: 40, w_rifle: 1 }, equipped: { weapon: 'fists', armor: null }, quick: Array(8).fill(null) })
  const cash = shopCash('oskar')
  ok(cash > 0 && cash <= 600, 'касса торговца в пределах заявленной', String(cash))
  const unit = shopPrice('oskar', 'c_scrap', false)
  ok(unit >= 1, 'металлолом можно продать', `${unit} кр./шт.`)
  const before = shopCash('oskar')
  sellItem('oskar', 'c_scrap', 5)
  const after = shopCash('oskar')
  ok(after < before, 'продажа уменьшает кассу', `${before} → ${after}`)
  ok(useGame.getState().money === unit * 5, 'игрок получает полную стоимость', String(useGame.getState().money))
  // касса не даёт продать больше, чем есть денег
  useGame.setState({ money: 0, flags: { ...useGame.getState().flags, 'cash:oskar': 3 } })
  const scrapBefore = useGame.getState().inventory.c_scrap ?? 0
  sellItem('oskar', 'c_scrap', 10)
  ok((useGame.getState().inventory.c_scrap ?? 0) < scrapBefore, 'с кассой 3 кр. продаётся только часть партии')
  ok(useGame.getState().money <= 3, 'торговец не платит больше, чем у него есть', String(useGame.getState().money))
  // покупка пополняет кассу
  useGame.setState({ money: 100000, flags: { ...useGame.getState().flags, 'cash:oskar': 0 } })
  const stBuy = shopStock('oskar')
  if ((stBuy.a_9mm ?? 0) > 0) { buyItem('oskar', 'a_9mm', 1); ok(shopCash('oskar') > 0, 'покупка пополняет кассу торговца') }
  // без лимита кассы
  useGame.setState({ settings: { ...useGame.getState().settings, traderCash: false }, flags: { ...useGame.getState().flags, 'cash:oskar': 0 }, money: 0 })
  ok(shopCash('oskar') === Infinity, 'в настройках кассу можно отключить')
  useGame.setState({ settings: { ...useGame.getState().settings, traderCash: true } })
}

// ───── AP-экономика тактики ─────
{
  const a3 = ARCHETYPES[0]
  useGame.setState({
    tactical: true, ap: 6, inventory: { w_pistol: 1, w_smg: 1 }, equipped: { weapon: 'w_pistol', armor: null },
    character: { name: 'T', gender: 'x', look: 0, archetype: a3.id, background: 'courier', special: a3.special, invested: {}, tagged: a3.tagged, level: 1, xp: 0, skillPoints: 0, perkPoints: 0, perks: [] },
  })
  equipWeapon('w_smg')
  ok(useGame.getState().equipped.weapon === 'w_smg', 'в тактике оружие меняется')
  ok(useGame.getState().ap === 5, 'смена оружия в тактике стоит 1 AP', String(useGame.getState().ap))
  useGame.setState({ ap: 0 })
  equipWeapon('w_pistol')
  ok(useGame.getState().equipped.weapon === 'w_smg', 'без AP оружие не меняется')
  useGame.setState({ tactical: false, ap: 6 })
  equipWeapon('w_pistol')
  ok(useGame.getState().equipped.weapon === 'w_pistol' && useGame.getState().ap === 6, 'в реальном времени смена оружия бесплатна')
}

// ───── обучение ─────
ok(TUTORIAL_TOTAL === 7, 'в обучении 7 шагов', String(TUTORIAL_TOTAL))
ok(tutorialProgress({}) === 0, 'обучение начинается с первого шага')
ok(tutorialProgress({ [TUTORIAL[0].flag]: true }) === 1, 'первый флаг двигает обучение дальше')
const allFlags = Object.fromEntries(TUTORIAL.map((s) => [s.flag, true]))
ok(tutorialProgress(allFlags) === TUTORIAL_TOTAL, 'все флаги закрывают обучение')
ok(tutorialStep(allFlags) === null, 'после обучения подсказки нет')
ok(tutorialStep({ [TUTORIAL[0].flag]: true })?.id === TUTORIAL[1].id, 'текущий шаг последователен')

// ───── диалоги: серые требования и история ─────
{
  const a2 = ARCHETYPES[0]
  useGame.setState({
    screen: 'game', money: 0, rep: { settlers: 0, cult: 0, machines: -10, raiders: 0 }, flags: {},
    character: { name: 'T', gender: 'x', look: 0, archetype: a2.id, background: 'courier', special: a2.special, invested: {}, tagged: a2.tagged, level: 1, xp: 0, skillPoints: 0, perkPoints: 0, perks: [] },
  })
  let lockedSeen = 0; let withReq = 0
  for (const [npc, d] of Object.entries(DIALOGUES)) for (const node of Object.keys(d.nodes)) {
    useGame.setState({ dialogue: { npc, node } })
    const vs = choiceViews()
    for (const v of vs) if (v.disabled) lockedSeen++
    for (const v of vs) if (v.req) withReq++
  }
  ok(withReq > 0, 'недоступные реплики показываются с требованием, а не прячутся', `${withReq} шт.`)
  ok(lockedSeen >= withReq, 'все реплики с требованием действительно заблокированы')
  useGame.setState({ dialogue: null })
}

console.log(fails ? `\nBALANCE FAILS ${fails}` : '\nBALANCE OK')
process.exit(fails ? 1 : 0)
