// Игровая логика поверх хранилища: инвентарь, диалоги, квесты, торговля, крафт, прогресс
import { useGame, G } from './store'
import { ITEMS, RECIPES, SCRAP_YIELD, type Recipe } from './data'
import {
  PERKS, SKILLS, SPECIAL_INFO, BACKGROUNDS, checkChance, derived, levelFromXp, priceOf, rollCheck, skillValue, xpForLevel, FACTIONS,
  type SkillId, type Perk,
} from './rules'
import { DIALOGUES, NPCS, QUESTS, SHOPS, LORE, type Choice, type Cond, type Eff, type DNode } from './story'

// ───── шина событий движок ↔ логика ─────
type H = (...a: any[]) => void
const handlers: Record<string, H[]> = {}
export const bus = {
  on(e: string, h: H) { (handlers[e] ||= []).push(h); return () => { handlers[e] = handlers[e].filter((x) => x !== h) } },
  emit(e: string, ...a: any[]) { (handlers[e] || []).forEach((h) => h(...a)) },
}

// ───── инвентарь ─────
export const count = (id: string) => G().inventory[id] ?? 0
export const hasItem = (id: string) => count(id) > 0

export function addItem(id: string, n = 1, silent = false) {
  if (n <= 0 || !ITEMS[id]) return
  useGame.setState((s) => ({ inventory: { ...s.inventory, [id]: (s.inventory[id] ?? 0) + n } }))
  if (!silent) G().note(`Получено: ${ITEMS[id].name}${n > 1 ? ' ×' + n : ''}`, 'good')
  autoQuick(id)
}
export function removeItem(id: string, n = 1) {
  const have = count(id)
  const left = have - n
  useGame.setState((s) => {
    const inv = { ...s.inventory }
    if (left <= 0) delete inv[id]; else inv[id] = left
    return { inventory: inv }
  })
}
function autoQuick(id: string) {
  const it = ITEMS[id]
  if (!it) return
  if (!(it.cat === 'weapon' || it.cat === 'medicine')) return
  const q = G().quick
  if (q.includes(id)) return
  const i = q.indexOf(null)
  if (i >= 0) { const nq = [...q]; nq[i] = id; useGame.setState({ quick: nq }) }
}
export function weightOf(): number {
  const s = G()
  let w = 0
  for (const [id, n] of Object.entries(s.inventory)) w += (ITEMS[id]?.weight ?? 0) * n
  return Math.round(w * 10) / 10
}
export const carryMax = () => derived(G().character).carry + (G().companion.active ? 40 : 0)

/** значение навыка с учётом предметов и компаньона */
export function skillNow(id: SkillId): number {
  const s = G()
  let extra = 0
  for (const [item, n] of Object.entries(s.inventory)) {
    if (n <= 0) continue
    for (const t of ITEMS[item]?.tags ?? []) {
      const m = t.match(/^bonus:(\w+):(\d+)$/)
      if (m && m[1] === id) extra += +m[2]
    }
  }
  if (s.companion.active && (id === 'hacking' || id === 'electronics')) extra += 10
  return skillValue(s.character, id, extra)
}
export function extraSkill(id: SkillId) { return skillNow(id) - skillValue(G().character, id) }

// ───── прогресс ─────
export function gainXp(n: number, silent = false) {
  if (n <= 0) return
  const s = G()
  const mult = 1
  const xp = s.character.xp + Math.round(n * mult)
  let ch = { ...s.character, xp }
  if (!silent) s.note(`+${Math.round(n * mult)} опыта`, 'xp')
  const lvl = levelFromXp(xp)
  while (ch.level < lvl) {
    ch = { ...ch, level: ch.level + 1 }
    const d = derived(ch)
    ch.skillPoints += d.skillPointsPerLevel
    if (ch.level % 2 === 0) ch.perkPoints += 1
    s.note(`Уровень ${ch.level}! Доступны очки навыков${ch.level % 2 === 0 ? ' и перк' : ''}`, 'good')
    bus.emit('levelup')
  }
  useGame.setState({ character: ch })
  if (lvl > s.character.level) useGame.setState((st) => ({ hp: Math.min(derived(ch).hpMax, st.hp + 20) }))
}
export function nextLevelXp() { return xpForLevel(G().character.level) }

export function spendSkill(id: SkillId) {
  const s = G(); const ch = s.character
  if (ch.skillPoints < 1 || skillValue(ch, id) >= 100) return
  useGame.setState({ character: { ...ch, skillPoints: ch.skillPoints - 1, invested: { ...ch.invested, [id]: (ch.invested[id] ?? 0) + (ch.tagged.includes(id) ? 2 : 1) } } })
}
export function perkAvailable(p: Perk): string | null {
  const ch = G().character
  if (ch.perks.includes(p.id)) return 'Получен'
  if (ch.level < p.level) return `Уровень ${p.level}`
  if (p.special && ch.special[p.special[0]] < p.special[1]) return `${p.special[0]} ≥ ${p.special[1]}`
  if (p.skill && skillValue(ch, p.skill[0]) < p.skill[1]) return `${SKILLS.find((k) => k.id === p.skill![0])!.name} ≥ ${p.skill[1]}`
  if (ch.perkPoints < 1) return 'Нет очков перков'
  return null
}
export function takePerk(id: string) {
  const p = PERKS.find((x) => x.id === id)!
  if (perkAvailable(p)) return
  const ch = G().character
  useGame.setState({ character: { ...ch, perks: [...ch.perks, id], perkPoints: ch.perkPoints - 1 } })
  G().note(`Перк получен: ${p.name}`, 'good')
}
export const hasPerk = (id: string) => G().character.perks.includes(id)

// ───── условия и эффекты ─────
export function evalCond(c?: Cond): boolean {
  if (!c) return true
  const s = G()
  if (c.flag && !s.flags[c.flag]) return false
  if (c.not && s.flags[c.not]) return false
  if (c.skill && skillNow(c.skill[0]) < c.skill[1]) return false
  if (c.sp && s.character.special[c.sp[0]] < c.sp[1]) return false
  if (c.item && !hasItem(c.item)) return false
  if (c.noItem && hasItem(c.noItem)) return false
  if (c.perk && !hasPerk(c.perk)) return false
  if (c.rep && (s.rep[c.rep[0]] ?? 0) < c.rep[1]) return false
  if (c.bg && s.character.background !== c.bg) return false
  if (c.q) { const q = s.quests[c.q[0]]; if (!q || (q.stage !== c.q[1] && q.status !== c.q[1])) return false }
  if (c.money && s.money < c.money) return false
  if (c.companion && !s.companion.active) return false
  if (c.noCompanion && s.companion.active) return false
  return true
}

export function setFlag(k: string, v: any = true) { useGame.setState((s) => ({ flags: { ...s.flags, [k]: v } })) }
export const flag = (k: string) => G().flags[k]

export function adjustRep(f: string, n: number) {
  const s = G()
  const cur = s.rep[f] ?? 0
  const nv = Math.max(-100, Math.min(100, cur + n))
  useGame.setState({ rep: { ...s.rep, [f]: nv } })
  const name = FACTIONS.find((x) => x.id === f)?.name ?? f
  s.note(`${name}: ${n > 0 ? '+' : ''}${n} (репутация ${nv})`, n > 0 ? 'good' : 'bad')
  bus.emit('rep', f, nv)
}
export function adjustApproval(n: number) {
  const s = G()
  if (!s.companion.active) return
  const a = Math.max(-100, Math.min(100, s.companion.approval + n))
  useGame.setState({ companion: { ...s.companion, approval: a } })
  s.note(`Кира ${n > 0 ? 'одобряет' : 'не одобряет'} (${n > 0 ? '+' : ''}${n})`, n > 0 ? 'good' : 'bad')
  if (a <= -60) {
    useGame.setState({ companion: { ...G().companion, active: false, present: false } })
    G().note('Кира уходит: «С меня хватит».', 'bad')
    bus.emit('companion_leave')
  }
}

export function unlockLore(id: string) {
  const s = G()
  if (s.lore.includes(id) || !LORE[id]) return
  useGame.setState({ lore: [...s.lore, id] })
  s.note(`Архив: ${LORE[id].title}`, 'info')
}

export function applyEffects(effs?: Eff[]) {
  if (!effs) return
  for (const e of effs) applyEffect(e)
}
function applyEffect(e: Eff) {
  const s = G()
  switch (e.t) {
    case 'flag': setFlag(e.k, e.v === undefined ? true : e.v); break
    case 'give': addItem(e.id, e.n ?? 1); break
    case 'take': removeItem(e.id, e.n ?? 1); break
    case 'money': useGame.setState({ money: Math.max(0, s.money + e.n) }); if (e.n > 0) s.note(`+${e.n} кр.`, 'good'); break
    case 'xp': gainXp(hasPerk('analyst') && e.n >= 100 ? Math.round(e.n * 1.1) : e.n); break
    case 'rep': adjustRep(e.f, e.n); break
    case 'quest': advanceQuest(e.id, e.stage); break
    case 'done': completeQuest(e.id, e.outcome); break
    case 'approval': adjustApproval(e.n); break
    case 'recruit':
      useGame.setState({ companion: { ...s.companion, active: true, present: true, waiting: false } })
      s.note('Кира присоединилась к вам', 'good'); bus.emit('recruit'); break
    case 'dismiss': useGame.setState({ companion: { ...s.companion, active: false, present: false } }); bus.emit('companion_leave'); break
    case 'shop': bus.emit('openShop', e.id); break
    case 'msg': s.note(e.text); break
    case 'lore': unlockLore(e.id); break
    case 'hostile': bus.emit('hostile', e.npc); break
    case 'power': setFlag('power', e.v); s.note('Освещение «Приёмной-9» изменилось', 'info'); break
    case 'econ': useGame.setState({ economy: { ...s.economy, [e.res]: Math.max(-0.4, (s.economy[e.res] ?? 0) + e.n) } }); break
    case 'heal': useGame.setState({ hp: derived(s.character).hpMax, bleeding: false, infection: false }); s.note('Вы полностью исцелены', 'good'); break
    case 'terminal': if (e.id === '__gk_core') bus.emit('dialogue', 'gatekeeper', 'core'); else useGame.setState({ terminal: { id: e.id } }); break
    case 'secret': useGame.setState({ stats: { ...s.stats, secrets: s.stats.secrets + 1 } }); gainXp(100); break
    case 'peace': setFlag('machines_peace', true); bus.emit('peace'); break
  }
}

// ───── квесты ─────
export function advanceQuest(id: string, stage: string) {
  const def = QUESTS[id]; if (!def) return
  const s = G(); const q = s.quests[id]
  const order = Object.keys(def.stages)
  if (!q) {
    useGame.setState({ quests: { ...s.quests, [id]: { stage, status: 'active', log: [def.stages[stage]] } } })
    s.note(`Новое задание: ${def.title}`, 'good')
    bus.emit('quest')
    return
  }
  if (q.status !== 'active') return
  if (order.indexOf(stage) <= order.indexOf(q.stage)) return
  useGame.setState({ quests: { ...s.quests, [id]: { ...q, stage, log: [...q.log, def.stages[stage]] } } })
  s.note(`Журнал обновлён: ${def.title}`, 'info')
  bus.emit('quest')
}
export function completeQuest(id: string, outcome: string) {
  const def = QUESTS[id]; if (!def) return
  const s = G(); const q = s.quests[id] ?? { stage: Object.keys(def.stages)[0], status: 'active' as const, log: [] }
  if (q.status === 'done' && !(id === 'main_power' && outcome !== q.outcome)) return
  const txt = def.outcomes?.[outcome] ?? ''
  useGame.setState({ quests: { ...s.quests, [id]: { ...q, status: 'done', outcome, log: [...q.log, 'Итог: ' + txt] } } })
  s.note(`Задание выполнено: ${def.title}`, 'good')
  if (id !== 'main_power') gainXp(80)
  else gainXp(outcome === 'partial' ? 100 : 400)
  if (outcome !== 'smash') useGame.setState((st) => ({ stats: { ...st.stats, peaceful: st.stats.peaceful + 1 } }))
  if (id === 'main_power') {
    if (outcome === 'partial') { setFlag('power', 0.7); setFlag('power_relapse', G().time + 30) }
    if (outcome === 'hidden') { applyEffect({ t: 'econ', res: 'electronics', n: 0.6 }); setFlag('power_lie', true) }
    const ap: Record<string, number> = { deal: 8, cut: -25, private: -10, hidden: -15, partial: 0 }
    if (ap[outcome]) adjustApproval(ap[outcome])
  }
  bus.emit('quest')
}

export function questMarkers(): { x: number; z: number; title: string }[] {
  const out: { x: number; z: number; title: string }[] = []
  for (const [id, q] of Object.entries(G().quests)) {
    if (q.status !== 'active') continue
    const m = QUESTS[id].marker?.(q.stage)
    if (m) out.push({ x: m[0], z: m[1], title: QUESTS[id].title })
  }
  return out
}

// ───── диалоги ─────
export function openDialogue(npc: string, node?: string) {
  const d = DIALOGUES[npc]; if (!d) return
  const start = node ?? d.entry()
  useGame.setState({ dialogue: { npc, node: start }, menu: null })
  applyEffects(d.nodes[start]?.eff)
  bus.emit('dialogueOpen', npc)
}
export function closeDialogue() { useGame.setState({ dialogue: null }); bus.emit('dialogueClose') }
export function currentNode(): DNode | null {
  const dlg = G().dialogue; if (!dlg) return null
  return DIALOGUES[dlg.npc]?.nodes[dlg.node] ?? null
}
export function nodeText(n: DNode) { return typeof n.t === 'function' ? n.t() : n.t }

export interface ChoiceView { idx: number; choice: Choice; label: string; disabled: boolean; tag?: string; /** видна, но недоступна: чего не хватает */ req?: string }

/** Прогрессионное условие, которое стоит показать игроку серым вместо скрытия */
function reqLabel(c: Cond): string | null {
  const parts: string[] = []
  if (c.skill) parts.push(`${SKILLS.find((k) => k.id === c.skill![0])?.name} ${c.skill[1]}`)
  if (c.sp) parts.push(`${SPECIAL_INFO.find((x) => x.key === c.sp![0])?.name ?? c.sp[0]} ${c.sp[1]}`)
  if (c.perk) parts.push(`перк «${PERKS.find((p) => p.id === c.perk)?.name}»`)
  if (c.rep) parts.push(`репутация ${FACTIONS.find((f) => f.id === c.rep![0])?.name ?? c.rep[0]} ${c.rep[1]}`)
  if (c.money) parts.push(`${c.money} кр.`)
  if (c.item) parts.push(ITEMS[c.item]?.name ?? c.item)
  if (c.bg) parts.push(`предыстория «${BACKGROUNDS.find((b) => b.id === c.bg)?.name}»`)
  if (c.companion) parts.push('компаньон')
  return parts.length ? parts.join(', ') : null
}
export function choiceViews(): ChoiceView[] {
  const n = currentNode(); if (!n) return []
  const s = G(); const out: ChoiceView[] = []
  n.c.forEach((c, idx) => {
    if (c.once && s.flags[c.once]) return
    if (!evalCond(c.if)) {
      // условия-«спойлеры» (флаги, этапы квестов) скрываем, а требования
      // к прокачке/деньгам/репутации показываем серым — это мотивирует расти
      const req = reqLabel(c.if ?? {})
      if (req) out.push({ idx, choice: c, label: c.text, disabled: true, req })
      return
    }
    let tag: string | undefined; let disabled = false
    if (c.check) {
      const sk = SKILLS.find((k) => k.id === c.check!.skill)!
      const prev = s.flags['chk:' + c.check.id]
      tag = `${sk.name} ${c.check.diff} · ${checkChance(s.character, c.check.skill, c.check.diff, extraSkill(c.check.skill))}%`
      if (prev && prev !== 'success') { disabled = true; tag += ' · попытка использована' }
      else if (prev === 'success') tag += ' · ✔'
    }
    out.push({ idx, choice: c, label: c.text, disabled, tag })
  })
  return out
}

export function chooseDialogue(idx: number) {
  const s = G(); const dlg = s.dialogue; if (!dlg) return
  const d = DIALOGUES[dlg.npc]; const node = d.nodes[dlg.node]
  const c = node.c[idx]; if (!c) return
  // история: реплика собеседника + наш ответ (нужно, чтобы перечитать разговор)
  const history = [...(dlg.history ?? []), { name: node.who ?? NPCS[dlg.npc]?.name ?? dlg.npc, text: nodeText(node) }, { name: 'Вы', text: c.text }].slice(-24)
  if (c.once) setFlag(c.once)
  let result: 'success' | 'partial' | 'fail' = 'success'
  let lastCheck: string | undefined
  if (c.check) {
    const prev = s.flags['chk:' + c.check.id]
    if (prev === 'success') result = 'success'
    else if (prev) return
    else {
      const r = rollCheck(s.character, c.check.skill, c.check.diff, extraSkill(c.check.skill))
      result = r.result
      setFlag('chk:' + c.check.id, result)
      const sk = SKILLS.find((k) => k.id === c.check!.skill)!
      lastCheck = `Проверка «${sk.name}» (${c.check.diff}): ${r.total} — ${result === 'success' ? 'УСПЕХ' : result === 'partial' ? 'ЧАСТИЧНЫЙ УСПЕХ' : 'НЕУДАЧА'}`
      if (result === 'success') gainXp(15, true)
    }
  }
  if (result === 'success') applyEffects(c.eff)
  else if (result === 'partial') applyEffects(c.effPartial ?? c.eff)
  else applyEffects(c.effFail)
  // после эффектов диалог мог быть закрыт/переоткрыт
  if (G().dialogue?.npc !== dlg.npc) return
  const target = result === 'success' ? c.next : result === 'partial' ? (c.partial ?? c.next) : c.fail
  if (result === 'fail' && !c.fail) { useGame.setState({ dialogue: { ...dlg, lastCheck, history } }); return }
  if (c.end && !target) { closeDialogue(); return }
  if (!target) { closeDialogue(); return }
  const nn = d.nodes[target]
  if (!nn) { closeDialogue(); return }
  useGame.setState({ dialogue: { npc: dlg.npc, node: target, lastCheck, history } })
  applyEffects(nn.eff)
  if (c.end) closeDialogue()
}
export const npcName = (id: string) => NPCS[id]?.name ?? id

// ───── использование предметов ─────
export function useItem(id: string) {
  const s = G(); const it = ITEMS[id]; if (!it || count(id) < 1) return
  if (it.cat === 'weapon') { equipWeapon(id); return }
  if (it.cat === 'armor' || it.cat === 'clothes') { useGame.setState({ equipped: { ...s.equipped, armor: id } }); s.note(`Надето: ${it.name}`); bus.emit('equip'); return }
  if (it.cat === 'document' && id === 'doc_harper') { unlockLore('harper'); return }
  if (it.cat === 'document' && id === 'doc_recipe_ammo') { s.note('Рецепты боеприпасов изучены (чертежи остаются в инвентаре)'); return }
  const u = it.use; if (!u) { s.note('Этим нельзя воспользоваться напрямую'); return }
  const d = derived(s.character)
  const med = 1 + (hasPerk('fieldmedic') && it.cat === 'medicine' ? 0.5 : 0) + skillNow('medicine') / 400
  const patch: any = {}
  if (u.heal) patch.hp = Math.min(d.hpMax, s.hp + Math.round(u.heal * med))
  if (u.food) patch.hunger = Math.max(0, s.hunger - u.food)
  if (u.water) patch.thirst = Math.max(0, Math.min(100, s.thirst - u.water))
  if (u.rad) patch.rad = Math.max(0, Math.min(100, s.rad + u.rad))
  if (u.bleed) patch.bleeding = false
  if (u.infection) patch.infection = false
  if (u.stamina) patch.stamina = Math.min(d.staminaMax, s.stamina + u.stamina)
  useGame.setState(patch)
  removeItem(id, 1)
  s.note(`Использовано: ${it.name}`)
  if (hasPerk('fieldmedic') && it.cat === 'medicine') bus.emit('companionHeal')
  bus.emit('sfx', 'use')
}
export function equipWeapon(id: string) {
  const s = G()
  if (id !== 'fists' && !hasItem(id)) return
  if (id === s.equipped.weapon) return
  // в тактическом режиме смена оружия стоит 1 AP (кроме выхода в тактику без оружия)
  if (s.tactical && s.equipped.weapon !== 'fists') {
    if (s.ap < 1) { s.note('Недостаточно AP на смену оружия', 'warn'); return }
    useGame.setState({ ap: s.ap - 1 })
  }
  useGame.setState({ equipped: { ...s.equipped, weapon: id } })
  bus.emit('equip')
}
export function dropItem(id: string, n = 1) {
  const have = count(id); if (have < 1) return
  n = Math.min(n, have)
  if (ITEMS[id].quest) { G().note('Квестовый предмет нельзя выбросить', 'warn'); return }
  removeItem(id, n)
  const s = G()
  if (s.equipped.weapon === id && !hasItem(id)) useGame.setState({ equipped: { ...s.equipped, weapon: 'fists' } })
  if (s.equipped.armor === id && !hasItem(id)) useGame.setState({ equipped: { ...s.equipped, armor: null } })
  bus.emit('drop', id, n)
}
export function assignQuick(slot: number, id: string | null) {
  const q = [...G().quick]; q[slot] = id; useGame.setState({ quick: q })
}

// ───── торговля ─────
export function shopStock(shopId: string): Record<string, number> {
  const s = G(); const saved = s.flags['shop:' + shopId]
  if (saved) return saved
  const o: Record<string, number> = {}
  for (const [id, n] of SHOPS[shopId].stock) o[id] = n
  return o
}
function scarcityFor(shopId: string, itemId: string): number {
  const res = SHOPS[shopId].res
  const key = Object.keys(res).sort((a, b) => b.length - a.length).find((k) => itemId.startsWith(k + '_'))
  const r = key ? res[key] : undefined
  return r ? (G().economy[r] ?? 0) : 0
}
/** Фракция владельца лавки — её репутация влияет на цены */
const SHOP_FACTION: Record<string, string> = { oskar: 'settlers', mama: 'settlers' }

export function shopPrice(shopId: string, itemId: string, buying: boolean) {
  const s = G()
  const fac = SHOP_FACTION[shopId] ?? 'settlers'
  return priceOf(ITEMS[itemId].value, buying, skillNow('barter'), scarcityFor(shopId, itemId), s.rep[fac] ?? 0, hasPerk('manipulator'))
}
export function buyItem(shopId: string, itemId: string, n = 1) {
  const st = shopStock(shopId); const have = st[itemId] ?? 0
  n = Math.min(n, have); if (n < 1) return
  const price = shopPrice(shopId, itemId, true) * n
  const s = G()
  if (s.money < price) { s.note('Не хватает кредитов', 'bad'); return }
  if (weightOf() + ITEMS[itemId].weight * n > carryMax() + 20) { s.note('Слишком тяжело', 'bad'); return }
  useGame.setState({ money: s.money - price, flags: { ...s.flags, ['shop:' + shopId]: { ...st, [itemId]: have - n } } })
  if (s.settings.traderCash) setShopCash(shopId, shopCash(shopId) + price)
  addItem(itemId, n)
  bus.emit('sfx', 'coin')
}
/** Касса торговца: сколько кредитов у него есть на выкуп. Тратится при продаже,
    пополняется долей от покупок игрока и медленно восстанавливается со временем. */
export function shopCash(shopId: string): number {
  const s = G()
  if (!s.settings.traderCash) return Infinity
  const saved = s.flags['cash:' + shopId]
  if (typeof saved === 'number') return saved
  const base = SHOPS[shopId]?.cash ?? 400
  // со временем касса растёт: +1 кредит за каждый игровой час с последнего визита
  const stamp = (s.flags['cash_t:' + shopId] as number) ?? 0
  const hours = Math.max(0, s.time - stamp)
  return Math.min(base, Math.round(base * 0.6 + hours * 12))
}
function setShopCash(shopId: string, v: number) {
  useGame.setState((s) => ({ flags: { ...s.flags, ['cash:' + shopId]: Math.max(0, Math.round(v)), ['cash_t:' + shopId]: s.time } }))
}

export function sellItem(shopId: string, itemId: string, n = 1) {
  n = Math.min(n, count(itemId)); if (n < 1) return
  if (ITEMS[itemId].quest || ITEMS[itemId].value <= 0) { G().note('Торговцу это не интересно', 'warn'); return }
  const s = G()
  const unit = shopPrice(shopId, itemId, false)
  const cash = shopCash(shopId)
  if (cash <= 0) { s.note(`${SHOPS[shopId].name}: «Кредитов нет, приходите позже»`, 'warn'); return }
  // если в кассе меньше, чем стоит партия — продаём столько, сколько он может оплатить
  const afford = Math.min(n, Math.floor(cash / unit))
  if (afford < 1) { s.note(`В кассе торговца только ${cash} кр. — столько не хватит`, 'warn'); return }
  const price = unit * afford
  const st = shopStock(shopId)
  removeItem(itemId, afford)
  setShopCash(shopId, cash - price)
  if (s.equipped.weapon === itemId && !hasItem(itemId)) useGame.setState({ equipped: { ...s.equipped, weapon: 'fists' } })
  useGame.setState({ money: G().money + price, flags: { ...G().flags, ['shop:' + shopId]: { ...st, [itemId]: (st[itemId] ?? 0) + afford } } })
  if (afford < n) s.note(`Продано ${afford} из ${n}: в кассе не хватило кредитов`, 'warn')
  bus.emit('sfx', 'coin')
}

// ───── крафт ─────
export function recipeStatus(r: Recipe): string | null {
  if (r.req && !hasItem(r.req)) return 'Нужны чертежи'
  if (r.perk && !hasPerk(r.perk)) return 'Нужен перк: ' + PERKS.find((p) => p.id === r.perk)?.name
  if (r.skill && skillNow(r.skill[0]) < r.skill[1]) return `${SKILLS.find((k) => k.id === r.skill![0])!.name} ${r.skill[1]}`
  for (const [id, n] of Object.entries(r.needs)) if (count(id) < n) return 'Не хватает: ' + ITEMS[id].name
  return null
}
export function craft(id: string) {
  const r = RECIPES.find((x) => x.id === id)!
  if (recipeStatus(r)) return
  const half = hasPerk('engineer') && r.gives[0].startsWith('a_') ? 0.5 : 1
  for (const [i, n] of Object.entries(r.needs)) removeItem(i, Math.max(1, Math.ceil(n * half)))
  addItem(r.gives[0], r.gives[1])
  gainXp(10, true)
  bus.emit('sfx', 'craft')
}
export function scrapItem(id: string) {
  const y = SCRAP_YIELD[id]; if (!y || count(id) < 1) return
  removeItem(id, 1)
  const s = G()
  if (s.equipped.weapon === id && !hasItem(id)) useGame.setState({ equipped: { ...s.equipped, weapon: 'fists' } })
  for (const [i, n] of y) addItem(i, n)
}

// ───── мир: время и симуляция ─────
export function advanceTime(dtHours: number) {
  const s = G()
  const t0 = s.time; const t1 = t0 + dtHours
  const patch: any = { time: t1 }
  const k = s.settings.survival === 0 ? 0 : s.settings.survival === 1 ? 1 : 2
  const surv = hasPerk('survivor') ? 0.7 : 1
  patch.hunger = Math.min(100, s.hunger + dtHours * 1.6 * k * surv)
  patch.thirst = Math.min(100, s.thirst + dtHours * 2.2 * k * surv)
  // экономика медленно возвращается к норме
  const eco = { ...s.economy }
  for (const r of Object.keys(eco)) eco[r] += (r === 'energy' ? (s.flags.power > 0.6 ? -0.02 : 0.0) : -eco[r] * 0.01) * dtHours
  patch.economy = eco
  useGame.setState(patch)
  worldEvents(Math.floor(t0 / 6), Math.floor(t1 / 6))
  const rel = G().flags.power_relapse
  if (rel && t1 > rel) {
    setFlag('power_relapse', 0); setFlag('power', 0.3); setFlag('power_fixed', false)
    const q = G().quests.main_power
    if (q && q.outcome === 'partial') {
      useGame.setState({ quests: { ...G().quests, main_power: { ...q, status: 'active', stage: G().flags.knows_archive ? 'found' : 'search', outcome: undefined, log: [...q.log, 'Свет снова погас: временный ремонт не выдержал. Причину нужно устранить.'] } } })
    }
    G().note('«Приёмная-9» снова погружается во тьму — ремонт не выдержал.', 'bad')
  }
}
const NEWS = [
  'Радио: «Бесплатный совет: если вам кажется, что за вами следят — это вряд ли машины. Машины не следят, они ведут учёт».',
  'Радио: «Караван Дэша прибыл в Приёмную-9. Соль подорожала, слухи — подешевели».',
  'Радио: «Хартия напоминает: дыры в заборе — это технологические проёмы. Не называйте их дырами».',
  'Радио: «Брат Нуль приглашает на вечерний расчёт. Явка не обязательна, но учитывается».',
  'Радио: «Температура за бортом: ну да, ну да».',
]
function worldEvents(b0: number, b1: number) {
  for (let b = b0 + 1; b <= b1; b++) {
    const r = (Math.sin(b * 12.9898) * 43758.5453) % 1
    const x = Math.abs(r)
    const s = G()
    if (x < 0.25) G().note(NEWS[Math.floor(x * 20) % NEWS.length], 'info')
    else if (x < 0.4) { applyEffect({ t: 'econ', res: 'food', n: 0.15 }); s.note('Караванные пути перерезаны — еда дорожает.', 'warn') }
    else if (x < 0.5) { applyEffect({ t: 'econ', res: 'metal', n: -0.1 }); s.note('Торговцы получили партию металла — цены падают.') }
    else if (x < 0.58 && s.flags.power_lie) { applyEffect({ t: 'econ', res: 'electronics', n: 0.1 }) }
    // перетасовка запасов
    if (x > 0.85) { useGame.setState({ flags: { ...G().flags, 'shop:oskar': undefined, 'shop:mama': undefined } }); }
  }
}

export function repairWeapon(id: string) {
  const s = G(); const cond = s.cond[id] ?? 100
  if (cond >= 99) { s.note('Оружие в порядке'); return }
  const need = hasPerk('engineer') ? 1 : 2
  if (count('c_scrap') < need) { s.note(`Нужно: Металлолом ×${need}`, 'warn'); return }
  removeItem('c_scrap', need)
  const gain = 25 + skillNow('repair') * 0.4
  useGame.setState({ cond: { ...s.cond, [id]: Math.min(100, cond + gain) } })
  s.note(`Оружие отремонтировано (+${Math.round(gain)}%)`, 'good'); bus.emit('sfx', 'craft')
}
