// Сюжет, NPC, диалоги, квесты, терминалы, архив — данные ARCHON
import type { SkillId, SpecialKey } from './rules'
import { G } from './store'

export const ARCH = { x: 330, z: -10 }
export const RAID = { x: 24, z: -380 }
export const RELAY = { x: -350, z: 40 }

export type Eff =
  | { t: 'flag'; k: string; v?: any } | { t: 'give'; id: string; n?: number } | { t: 'take'; id: string; n?: number }
  | { t: 'money'; n: number } | { t: 'xp'; n: number } | { t: 'rep'; f: string; n: number }
  | { t: 'quest'; id: string; stage: string } | { t: 'done'; id: string; outcome: string }
  | { t: 'approval'; n: number } | { t: 'recruit' } | { t: 'dismiss' } | { t: 'shop'; id: string } | { t: 'msg'; text: string }
  | { t: 'lore'; id: string } | { t: 'hostile'; npc: string } | { t: 'power'; v: number } | { t: 'econ'; res: string; n: number }
  | { t: 'heal' } | { t: 'terminal'; id: string } | { t: 'secret' } | { t: 'peace' }

export interface Cond {
  flag?: string; not?: string; skill?: [SkillId, number]; sp?: [SpecialKey, number]; item?: string; noItem?: string; perk?: string
  rep?: [string, number]; bg?: string; q?: [string, string]; money?: number; companion?: boolean; noCompanion?: boolean
}
export interface Choice {
  text: string; if?: Cond; check?: { skill: SkillId; diff: number; id: string }; next?: string; partial?: string; fail?: string
  eff?: Eff[]; effPartial?: Eff[]; effFail?: Eff[]; once?: string; cls?: 'speech' | 'tech' | 'threat' | 'lie' | 'bribe'; end?: boolean
}
export interface DNode { t: string | (() => string); c: Choice[]; eff?: Eff[]; who?: string }
export interface Dialogue { entry: () => string; nodes: Record<string, DNode> }

const f = (k: string) => G().flags[k]
const qs = (id: string) => G().quests[id]
const nm = () => G().character.name

const N = (t: string | (() => string), c: Choice[], eff?: Eff[], who?: string): DNode => ({ t, c, eff, who })
const C = (text: string, next?: string, extra: Partial<Choice> = {}): Choice => ({ text, next, ...extra })
const END = (text = 'Мне пора.', extra: Partial<Choice> = {}): Choice => ({ text, end: true, ...extra })

// ───────────────────────────── NPC ─────────────────────────────
export interface NpcDef {
  id: string; name: string; role: string; faction: string; color: string; skin: string; robot?: boolean; bio: string
  post: [number, number]; home: [number, number]; social?: [number, number]; hp: number; goods?: string
  loot?: [string, number][]; scale?: number
}
const np = (n: NpcDef) => n
export const NPCS: Record<string, NpcDef> = {
  crowe: np({ id: 'crowe', name: 'Ф. Кроув', role: 'Директор-распорядитель', faction: 'settlers', color: '#4a5058', skin: '#c9a88a', bio: 'Пятьдесят лет, тридцать из них — на должности, которой не существует. Верит, что порядок — это форма любви.', post: [-16, -18], home: [-36, 4], social: [-2, 6], hp: 80 }),
  talia: np({ id: 'talia', name: 'Талия Рейн', role: 'Главный инженер', faction: 'settlers', color: '#6a5a2a', skin: '#b58a6a', bio: 'Чинит генератор приёмной с рождения. Говорит с ним вслух, и он иногда отвечает.', post: [19, -11.5], home: [-36, 8], social: [6, 4], hp: 80 }),
  oskar: np({ id: 'oskar', name: 'Оскар Дубль', role: 'Торговец', faction: 'settlers', color: '#3a4a3a', skin: '#d2b08c', bio: 'Торгует всем, что не прибито. Прибитым — тоже, но дороже.', post: [-14, 15.3], home: [-36, 10], social: [30, 4], hp: 70, goods: 'oskar', loot: [['w_pistol', 1], ['a_9mm', 20]] }),
  mama: np({ id: 'mama', name: 'Мама Шов', role: 'Знахарка и торговка', faction: 'settlers', color: '#6a3a4a', skin: '#a8805a', bio: 'Лечит, кормит и ругается — в произвольном порядке.', post: [16.5, 20.5], home: [-36, 12], social: [8, 14], hp: 70, goods: 'mama' }),
  bollard: np({ id: 'bollard', name: 'Сержант Боллард', role: 'Начальник караула', faction: 'settlers', color: '#4a4a34', skin: '#c19a7a', bio: 'Бывший солдат Хартии. Охраняет ворота, вокруг которых давно есть дыра.', post: [3, 52], home: [-36, 2], social: [30, 6], hp: 130 }),
  nul: np({ id: 'nul', name: 'Брат Нуль', role: 'Проповедник Тихого Расчёта', faction: 'cult', color: '#2c3a2c', skin: '#cfc4a8', bio: 'Бывший бухгалтер. Нашёл в арифметике бога и теперь не может остановиться.', post: [-30, -29.5], home: [-30, -32], social: [-30, -24], hp: 60 }),
  max: np({ id: 'max', name: 'Макс «Почтальон»', role: 'Курьер (в запое)', faction: 'settlers', color: '#6a4a2a', skin: '#d0a888', bio: 'Потерял посылку. Утверждает, что посылка потеряла его.', post: [34.5, 4.5], home: [-36, 14], social: [34.5, 4.5], hp: 50 }),
  op4: np({ id: 'op4', name: 'ОП-4', role: 'Администратор-бот', faction: 'machines', color: '#7a7a6a', skin: '#8a8a82', robot: true, bio: 'Бюрократ, пережитый собственной цивилизацией. Принимает заявки с 09:00 до 09:01.', post: [-21, -13.5], home: [-21, -13.5], hp: 120 }),
  kira: np({ id: 'kira', name: 'Кира Сорокина', role: 'Бывший курьер Элеона', faction: 'settlers', color: '#4a3c5a', skin: '#c8a090', bio: 'Ищет сестру, которую «взяли на добровольное тестирование» в закрытый комплекс.', post: [5, 8], home: [-36, 6], social: [5, 8], hp: 90 }),
  nails: np({ id: 'nails', name: 'Гвоздь', role: 'Главарь Крыс', faction: 'raiders', color: '#4a2a2a', skin: '#b89070', bio: 'Должен всем. Держится на обещаниях и подозрительной харизме.', post: [RAID.x, RAID.z + 3], home: [RAID.x, RAID.z + 3], hp: 160, loot: [['k_archive', 1], ['w_shotgun', 1], ['a_12g', 8]], scale: 1.05 }),
  ivonne: np({ id: 'ivonne', name: 'Ивонн', role: 'Лаборантка', faction: 'settlers', color: '#5a6a6a', skin: '#d4b498', bio: 'Изучает, почему вода тут на вкус как будущее.', post: [10, 22], home: [-36, 8], social: [-8, -4], hp: 50 }),
  tim: np({ id: 'tim', name: 'Рабочий Тим', role: 'Грузчик', faction: 'settlers', color: '#5a4a3a', skin: '#c09a78', bio: 'Таскает ящики. Ящики таскают его мнение.', post: [-4, 20], home: [-36, 12], social: [30, 8], hp: 70 }),
  ruth: np({ id: 'ruth', name: 'Старуха Рут', role: 'Старожил', faction: 'settlers', color: '#4a4a52', skin: '#c8b09a', bio: 'Помнит мир до Архона. Утверждает, что мир не заметил разницы.', post: [-8, 8], home: [-36, 14], social: [-8, 8], hp: 40 }),
  dash: np({ id: 'dash', name: 'Дэш', role: 'Караванщик', faction: 'settlers', color: '#6a5a3a', skin: '#a8845e', bio: 'Возит соль, слухи и чужие проблемы.', post: [28, 14], home: [-36, 6], social: [30, 6], hp: 70 }),
}

export const SHOPS: Record<string, { name: string; stock: [string, number][]; res: Record<string, string>; cash: number }> = {
  oskar: {
    name: 'Лавка «Всё, что не прибито»', cash: 600,
    stock: [['w_pistol', 1], ['w_smg', 1], ['w_shotgun', 1], ['w_rifle', 1], ['a_9mm', 80], ['a_762', 40], ['a_12g', 30], ['a_cell', 10], ['g_frag', 4], ['t_lockpick', 3], ['t_toolkit', 1], ['t_hackkit', 1], ['e_relay', 1], ['e_battery', 3], ['c_scrap', 20], ['c_circuit', 6], ['ar_plates', 1], ['ar_plate_carrier', 1], ['ar_coat', 1], ['doc_recipe_ammo', 1], ['t_scanner', 1], ['e_scope', 1]],
    res: { w: 'metal', a: 'metal', e: 'electronics', c: 'electronics', t: 'electronics', g: 'metal', d: 'metal', ar: 'metal' },
  },
  mama: {
    name: 'Шов и Ко: еда, бинты, сочувствие', cash: 400,
    stock: [['f_ration', 20], ['f_noodle', 20], ['d_water', 15], ['d_volt', 8], ['m_stim', 5], ['m_bandage', 12], ['m_antibio', 4], ['m_antidote', 3], ['m_radaway', 4], ['c_chem', 10], ['f_jerky', 8], ['ar_jumpsuit', 2]],
    res: { f: 'food', d: 'water', m: 'medical', c: 'medical', a: 'medical' },
  },
}

// ───────────────────────────── Диалоги ─────────────────────────────
const power = (v: number): Eff => ({ t: 'power', v })

const crowe: Dialogue = {
  entry: () => {
    const o = qs('main_power')?.outcome
    if (qs('main_power')?.status === 'done' && !f('crowe_closed')) return 'after_' + o
    if (qs('main_power')) return 'hub'
    return 'intro'
  },
  nodes: {
    intro: N('«По какому вопросу? Если по вопросу освещения — вы опоздали на сорок лет. Если по вопросу темноты — вы как раз вовремя.»', [
      C('У вас, говорят, проблемы с электричеством.', 'problem'),
      C('Кто вы?', 'who'),
      C('Я бывший военный Хартии.', 'deserter', { if: { bg: 'deserter' }, once: 'crowe_des' }),
      END(),
    ], undefined, 'Кроув'),
    who: N('«Директор-распорядитель Кроув. Руковожу порядком. Порядок — это то, что остаётся, когда прекращается всё остальное. Присаживайтесь. Стульев нет, но принцип важен.»', [C('Что у вас за проблема?', 'problem'), END()]),
    deserter: N('«Дезертиров мы регистрируем. Бесплатно. Пока.» Он записывает что-то в журнал.', [C('Я просто мимо.', 'problem', { eff: [{ t: 'rep', f: 'settlers', n: -5 }] })]),
    problem: N('«Генератор исправен — Талия клянётся. Но мощность падает уже месяц. Вечерами мы жжём свечи, которых у нас нет. Найдите причину. Оплата — 300 кредитов и благодарность Хартии. В трёх экземплярах.»', [
      C('Берусь. Но этого мало.', 'bargain', { check: { skill: 'speech', diff: 40, id: 'crowe_bargain' } }),
      C('Берусь. Что за благодарность?', 'thanks', { eff: [{ t: 'quest', id: 'main_power', stage: 'search' }] }),
      C('Берусь.', 'accepted', { eff: [{ t: 'quest', id: 'main_power', stage: 'search' }] }),
      END('Не моё дело.'),
    ]),
    bargain: N('Он вздыхает, как человек, подписывающий себе приговор. «450. И это моя половина обеда.»', [C('Договорились.', 'accepted', { eff: [{ t: 'flag', k: 'crowe_bonus', v: 150 }, { t: 'quest', id: 'main_power', stage: 'search' }] })]),
    thanks: N('«Это такой документ. В нём сказано, что вы молодец. Пока не выдан — формально вы не молодец.»', [C('Понятно.', 'accepted')]),
    accepted: N('«Начните с Талии — генератор у восточной стены. И… если найдёте, кто крадёт наш свет, сперва скажите мне. Я решу, как об этом узнает народ.»', [END('Хорошо.')]),
    hub: N(() => qs('main_power')!.stage === 'search' ? '«Ну? Нашли, куда уходит мощность? Я уже подготовил три речи: утешающую, гневную и нейтральную.»' : '«Говорите. Я слушаю — это входит в должностные обязанности.»', [
      C('Энергия уходит в закрытый комплекс на востоке. Объект К.', 'report', { if: { flag: 'knows_archive' } }),
      C('Расскажите про Объект К.', 'k_info', { if: { flag: 'knows_archive' }, once: 'crowe_k' }),
      C('Пока ничего.', undefined, { end: true }),
    ]),
    k_info: N('«Объект К. До Архона — центр вычислений. После — запертая дверь, которая иногда гудит. Хартия считает его собственностью. Церковь — святыней. Машины — своей кухней. Мнений много, ключей — ни одного.»', [C('Понял.', 'hub')]),
    report: N('Кроув бледнеет, насколько позволяет скудное освещение. «Значит, нас доят… И что вы предлагаете?»', [
      C('«Генератор просто износился. Купите реле у Оскара.» (солгать)', 'lie_ok', { cls: 'lie', if: { perk: 'manipulator' }, check: { skill: 'speech', diff: 35, id: 'crowe_lie' }, fail: 'lie_bad', partial: 'lie_part' }),
      C('Я разберусь сам. Только не мешайте.', undefined, { end: true, eff: [{ t: 'flag', k: 'crowe_informed', v: true }] }),
      C('Нужно отключить Объект К.', undefined, { end: true, eff: [{ t: 'flag', k: 'crowe_wants_cut', v: true }] }),
    ]),
    lie_ok: N('«Износился… Да. Это объяснение мне нравится — оно не требует действий. Оскар! У вас есть реле?»', [END('Именно.')], [{ t: 'done', id: 'main_power', outcome: 'hidden' }]),
    lie_part: N('«Хм. Возможно. Но я пошлю Талию проверить.» Он смотрит слишком долго.', [END('Как хотите.')], [{ t: 'rep', f: 'settlers', n: -5 }, { t: 'done', id: 'main_power', outcome: 'hidden' }]),
    lie_bad: N('«Талия говорит, генератор в порядке. Вы лжёте мне — в моём кабинете, на моём отсутствующем стуле.»', [END('Погорячился.')], [{ t: 'rep', f: 'settlers', n: -10 }]),
    after_deal: N('«Сорок процентов мощности и договор с машиной, которого нет ни на бумаге, ни в природе. Блестяще. Ужасно. Вот ваши кредиты.»', [END('Благодарю.')], [{ t: 'flag', k: 'crowe_closed', v: true }, { t: 'money', n: 300 }, { t: 'rep', f: 'settlers', n: 15 }]),
    after_cut: N('«Свет есть. Тепло есть. А за что-то я теперь отвечаю.» Он смотрит на вас дольше, чем следовало бы. «Деньги — на столе. Совесть — на вас.»', [END('Принято.')], [{ t: 'flag', k: 'crowe_closed', v: true }, { t: 'money', n: 350 }, { t: 'rep', f: 'settlers', n: 20 }, { t: 'rep', f: 'cult', n: -20 }]),
    after_private: N('«Говорят, вы перенаправили поток на себя. Хартия не любит частных лиц с электростанцией. Ни один из них не оказывался удобным.»', [END('Поговорим позже.')], [{ t: 'flag', k: 'crowe_closed', v: true }, { t: 'rep', f: 'settlers', n: -25 }]),
    after_hidden: N('«Реле заказано. Оскар поднял цену втрое — рынок ответственен. Спасибо за решение, которого я не понял.»', [END('Не за что.')], [{ t: 'flag', k: 'crowe_closed', v: true }, { t: 'money', n: 200 }]),
    after_partial: N('«Свет горит. Не ровно, но горит. Талия просила передать, что это временно, а я просил её этого мне не передавать.»', [END('Передали.')], [{ t: 'flag', k: 'crowe_closed', v: true }, { t: 'money', n: 150 }, { t: 'rep', f: 'settlers', n: 5 }]),
  },
}

const talia: Dialogue = {
  entry: () => (qs('main_power') ? 'hub' : 'start'),
  nodes: {
    start: N('Талия вытирает руки ветошью. «Генератор — в порядке. Я его слушала. Дело не в нём. Что-то высасывает фазу — тихо, равномерно, как комар. Кроув вас прислал? Он уже ищет виноватых.»', [
      C('Давайте вместе посмотрим.', 'hub', { eff: [{ t: 'quest', id: 'main_power', stage: 'search' }] }),
      END('Потом.'),
    ], undefined, 'Талия'),
    hub: N(() => qs('main_power')?.status === 'done' ? '«Свет — это красиво. А вот бумаги — нет. Спрашивайте.»' : '«Что-нибудь выяснили? Генератор вам не врёт. Врут только люди и графики.»', [
      C('Осмотреть линию потребления. (Наука)', 'scan_ok', { cls: 'tech', if: { not: 'knows_archive' }, check: { skill: 'science', diff: 55, id: 'talia_scan' }, partial: 'scan_part', fail: 'scan_fail' }),
      C('Починить реле генератора. (Ремонт)', 'fix_ok', { cls: 'tech', if: { not: 'power_fixed' }, check: { skill: 'repair', diff: 45, id: 'talia_fix' }, partial: 'fix_part', fail: 'fix_fail' }),
      C('Вот реле-стабилизатор.', 'fix_item', { if: { item: 'e_relay', not: 'power_fixed' } }),
      C('Есть ещё идеи?', 'ideas', { once: 'talia_ideas' }),
      END('Пойду искать.'),
    ]),
    scan_ok: N('Вы подключаете сканер к силовой шине. Линия идёт на восток — точно. «Это не потери, — шепчет Талия. — Это кабель. Новый. То есть старый, но недавно ожил. Ведёт к Объекту К.»', [C('Понятно.', 'hub')], [{ t: 'flag', k: 'knows_archive', v: true }, { t: 'quest', id: 'main_power', stage: 'found' }, { t: 'xp', n: 150 }, { t: 'lore', id: 'powerline' }]),
    scan_part: N('Показания шумные. Ясно только одно: поток уходит на восток. Дальше — спектр помех. «Идите вдоль опор, — предлагает Талия. — Там разберёмся».', [C('Ладно.', 'hub')], [{ t: 'flag', k: 'knows_archive', v: true }, { t: 'quest', id: 'main_power', stage: 'found' }, { t: 'xp', n: 60 }]),
    scan_fail: N('Прибор показывает, что вы сегодня не в форме. «Попробуйте снова после отдыха. Или после чего-нибудь крепкого.»', [C('Хм.', 'hub')]),
    fix_ok: N('Вы вскрываете кожух, перепаиваете дроссель и уговариваете реле работать. Генератор вздыхает. Лампы набирают яркость — не полностью, но заметно. «Это временно, — говорит Талия. — Пока тот, кто сосёт фазу, не заметит.»', [C('Понял.', 'hub')], [{ t: 'flag', k: 'power_fixed', v: true }, { t: 'done', id: 'main_power', outcome: 'partial' }, { t: 'xp', n: 200 }]),
    fix_part: N('Вы почти справились: лампы мигают, но держатся. «Давайте так, — вздыхает Талия, — оставим как есть и никому не скажем.»', [C('Хорошо.', 'hub')], [{ t: 'flag', k: 'power_fixed', v: true }, { t: 'done', id: 'main_power', outcome: 'partial' }, { t: 'xp', n: 80 }]),
    fix_fail: N('Дроссель искрит и обжигает пальцы. «Нужна запчасть. Оскар торгует реле-стабилизаторами — дорого, зато честно.»', [C('Куплю.', 'hub')], [{ t: 'msg', text: 'Попробуйте снова или купите реле у Оскара.' }]),
    fix_item: N('«Оно! Давайте сюда.» Через десять минут генератор гудит ровнее.', [C('Отлично.', 'hub')], [{ t: 'take', id: 'e_relay' }, { t: 'flag', k: 'power_fixed', v: true }, { t: 'done', id: 'main_power', outcome: 'partial' }, { t: 'xp', n: 150 }]),
    ideas: N('«Если найдёте, кто сосёт фазу — не отключайте его сразу. Там может быть то, чего я не хочу на совести. А я не хочу ничего.»', [C('Учту.', 'hub')]),
  },
}

const oskar: Dialogue = {
  entry: () => 'start',
  nodes: {
    start: N(() => `«${nm()}! Оскар Дубль. Торгую всем, что не прибито. Прибитое — тоже, но дороже. Что вам?»`, [
      C('Покажите товар.', undefined, { end: true, eff: [{ t: 'shop', id: 'oskar' }] }),
      C('Я слышал, у вас есть должник.', 'debt', { if: { not: 'debt_started' } }),
      C('Я принёс долговую книгу Гвоздя.', 'ledger', { if: { item: 'q_ledger' } }),
      C('Гвоздь расплатился.', 'paid', { if: { flag: 'debt_paid', not: 'debt_closed' } }),
      C('Откуда у вас столько реле?', 'relay', { if: { flag: 'knows_archive' }, once: 'oskar_relay' }),
      END(),
    ], undefined, 'Оскар'),
    relay: N('«Реле? Два года назад кто-то привёз груз с «Объекта К». Не спрашивайте. Не отвечу.»', [C('Ясно.', 'start')]),
    debt: N('«Гвоздь. Главарь Крыс. Должен мне 400. Лагерь «Ржавая Лампа», к северу. Я бы отправил Тима, но Тим слишком эмоционален. Вернёте деньги — 100 ваши. Принесёте книгу долгов — все 350 и моя вечная неприязнь к конкурентам.»', [
      C('Займусь.', 'start', { eff: [{ t: 'quest', id: 'side_debt', stage: 'go' }, { t: 'flag', k: 'debt_started', v: true }] }),
      C('Не интересует.', 'start'),
    ]),
    ledger: N('Он листает страницы с видом хирурга. «Я там тоже есть. Должен ему 12 кредитов. Вот о чём промолчим. Держите 350.»', [END('Приятно иметь дело.')], [{ t: 'take', id: 'q_ledger' }, { t: 'money', n: 350 }, { t: 'done', id: 'side_debt', outcome: 'ledger' }, { t: 'flag', k: 'debt_closed', v: true }, { t: 'rep', f: 'settlers', n: 5 }]),
    paid: N('«Расплатился? Сам Гвоздь? Мир действительно меняется. Вот ваши 100.»', [END('Будьте здоровы.')], [{ t: 'money', n: 100 }, { t: 'done', id: 'side_debt', outcome: 'paid' }, { t: 'flag', k: 'debt_closed', v: true }]),
  },
}

const mama: Dialogue = {
  entry: () => 'start',
  nodes: {
    start: N('«Опять кто-то недоеден. Идите сюда, я вас осмотрю. Бесплатно только советы — и те заканчиваются.»', [
      C('Покажите товар.', undefined, { end: true, eff: [{ t: 'shop', id: 'mama' }] }),
      C('Подлатайте меня. (30 кр.)', undefined, { end: true, if: { money: 30 }, eff: [{ t: 'money', n: -30 }, { t: 'heal' }] }),
      C('Что слышно?', 'rumor'),
      END(),
    ], undefined, 'Мама Шов'),
    rumor: N('«Слышно, как Кроув ночью репетирует речи. Слышно, как за сараем Талии гудит стена. А я говорю — это не стена, это совесть.»', [C('Любопытно.', 'start')], [{ t: 'flag', k: 'heard_wall', v: true }]),
  },
}

const bollard: Dialogue = {
  entry: () => 'start',
  nodes: {
    start: N('«Стоять! Ворота закрыты. Допуск — штампованное разрешение. Вопросы?»', [
      C('Покажу разрешение.', 'ok', { if: { item: 'k_gate' } }),
      C('В заборе с запада дыра. Размером с трактор.', 'hole', { once: 'boll_hole' }),
      C('Как получить разрешение?', 'form', { if: { not: 'form_started' } }),
      C('Вот 50 кредитов за формальности.', 'bribe', { if: { money: 50, not: 'gate_open' }, cls: 'bribe' }),
      C('Откройте ворота — или я их открою сам.', 'threat', { cls: 'threat', if: { not: 'gate_open' }, check: { skill: 'speech', diff: 60, id: 'boll_threat' }, partial: 'threat_p', fail: 'threat_f' }),
      END(),
    ], undefined, 'Боллард'),
    ok: N('Он внимательно изучает печать. «Настоящая. Проходите. Ворота — формальность, но формальность — это мы.»', [END('Спасибо.')], [{ t: 'flag', k: 'gate_open', v: true }]),
    hole: N('Боллард смотрит в сторону дыры. Дыра смотрит в ответ. «Это не дыра. Это… технологический проём. Неофициально — да, проходите. Официально — меня тут нет.»', [END('Принято.')]),
    form: N('«Бланк 27-Б. Выдаёт ОП-4 в Администрации. Но сначала нужен бланк 27-А. А для бланка 27-А — заявка… Я сам не понимаю. Идите к роботу.»', [END('Ладно.')], [{ t: 'quest', id: 'side_form27', stage: 'robot' }, { t: 'flag', k: 'form_started', v: true }]),
    bribe: N('Монеты исчезают в кармане быстрее, чем вы успеваете моргнуть. «Взнос на развитие процедур. Проходите.»', [END('Хорошо.')], [{ t: 'money', n: -50 }, { t: 'flag', k: 'gate_open', v: true }]),
    threat: N('Боллард медленно кладёт ладонь на кобуру — и убирает. «Ладно. Я устал. Открываю.»', [END('Спасибо.')], [{ t: 'flag', k: 'gate_open', v: true }, { t: 'rep', f: 'settlers', n: -3 }]),
    threat_p: N('«Ворота откроются. Но запомните: я записал ваши приметы. На салфетке.»', [END('Пусть.')], [{ t: 'flag', k: 'gate_open', v: true }]),
    threat_f: N('«Попробуйте. Я с сорок восьмого года мечтаю подраться официально.»', [END('Передумал.')], [{ t: 'rep', f: 'settlers', n: -2 }]),
  },
}

const op4: Dialogue = {
  entry: () => (f('op4_broken') ? 'broken' : f('form_done') ? 'done' : 'start'),
  nodes: {
    start: N('«ПРИЁМ ЗАЯВОК ОТКРЫТ. ПРИЁМ ЗАЯВОК ЗАКРЫТ. ПРИЁМ ЗАЯВОК ОТКРЫТ. Пожалуйста, предъявите бланк запроса бланка.»', [
      C('Мне нужен бланк 27-Б.', 'ask'),
      C('Что вы вообще тут делаете?', 'what', { once: 'op4_what' }),
      END(),
    ], undefined, 'ОП-4'),
    what: N('«Я принимаю заявки. Заявок не поступает с 2149 года. Я считаю это успехом.»', [C('Понятно.', 'start')]),
    ask: N('«Для выдачи бланка 27-Б требуется бланк 27-А. Для выдачи 27-А требуется заявка на заявку. Заявка на заявку выдаётся по предъявлению бланка 27-Б.»', [
      C('Продемонстрировать парадокс. (Наука)', 'sci_ok', { cls: 'tech', check: { skill: 'science', diff: 45, id: 'op4_sci' }, partial: 'sci_p', fail: 'sci_f' }),
      C('Взломать панель администратора. (Взлом)', 'hack_ok', { cls: 'tech', check: { skill: 'hacking', diff: 40, id: 'op4_hack' }, partial: 'sci_p', fail: 'hack_f' }),
      C('«Я инспектор Хартии. Выдайте бланк.» (Обман)', 'lie_ok', { cls: 'lie', check: { skill: 'speech', diff: 50, id: 'op4_lie' }, partial: 'sci_p', fail: 'lie_f' }),
      C('Оплатить «сбор за рассмотрение» (30 кр.)', 'bribe', { cls: 'bribe', if: { money: 30 } }),
      C('Ударить по корпусу. (Сила 7)', 'smash', { cls: 'threat', if: { sp: ['S', 7] } }),
      END('Приду позже.'),
    ]),
    sci_ok: N('Вы формулируете задачу: «Можно ли выдать бланк, если для его выдачи нужен бланк, который выдаётся после?» ОП-4 зависает на 4 секунды — рекорд. «ПАРАДОКС ОБНАРУЖЕН. ПРОТОКОЛ ЭКСТРЕННОЙ ВЫДАЧИ.» Из щели вылезает бланк, уже заполненный, с печатью.', [END('Благодарю.')], [{ t: 'give', id: 'k_gate' }, { t: 'flag', k: 'form_done', v: true }, { t: 'done', id: 'side_form27', outcome: 'science' }, { t: 'xp', n: 160 }]),
    sci_p: N('ОП-4 жужжит и выдаёт бланк с неправильной датой. «ДОКУМЕНТ ДЕЙСТВИТЕЛЕН. В ПРИНЦИПЕ.» Печать есть, смысл — опционален.', [END('Сойдёт.')], [{ t: 'give', id: 'k_gate' }, { t: 'flag', k: 'form_done', v: true }, { t: 'done', id: 'side_form27', outcome: 'partial' }, { t: 'xp', n: 60 }]),
    sci_f: N('«ОШИБКА ЛОГИКИ. ЗАЯВКА ОТКЛОНЕНА. ПРИЁМ ЗАЯВОК ЗАКРЫТ.»', [C('Хм.', 'start')]),
    hack_ok: N('Панель сдаётся без боя: в базе вместо пароля стоит «admin». Вы выставляете себе допуск уровня «Директор». ОП-4 вежливо шлёт вам бланк с печатью.', [END('Удобно.')], [{ t: 'give', id: 'k_gate' }, { t: 'flag', k: 'form_done', v: true }, { t: 'done', id: 'side_form27', outcome: 'hack' }, { t: 'xp', n: 140 }]),
    hack_f: N('Защита срабатывает. Из динамика звучит сирена длиной в три секунды. «ПОПЫТКА НЕСАНКЦИОНИРОВАННОГО ДОСТУПА ЗАРЕГИСТРИРОВАНА И ПРОИГНОРИРОВАНА.»', [C('Ладно.', 'start')]),
    lie_ok: N('«ИНСПЕКТОР. ВНЕПЛАНОВАЯ ПРОВЕРКА. ВЫ ПРЕДСТАВЛЕНЫ? НЕТ. ПРИНИМАЕТСЯ. ПЕЧАТЬ.»', [END('Работаем.')], [{ t: 'give', id: 'k_gate' }, { t: 'flag', k: 'form_done', v: true }, { t: 'done', id: 'side_form27', outcome: 'lie' }, { t: 'xp', n: 130 }]),
    lie_f: N('«ИНСПЕКТОРЫ ХАРТИИ НОСЯТ ЗНАЧОК. ВЫ — НЕ ПОХОЖИ НА ЗНАЧОК.»', [C('Хм.', 'start')]),
    bribe: N('«СБОР ПРИНЯТ. КВИТАНЦИЯ ВЫДАЕТСЯ ПОСЛЕ ПОЛУЧЕНИЯ КВИТАНЦИИ.» Но бланк — вот он.', [END('Конечно.')], [{ t: 'money', n: -30 }, { t: 'give', id: 'k_gate' }, { t: 'flag', k: 'form_done', v: true }, { t: 'done', id: 'side_form27', outcome: 'bribe' }, { t: 'xp', n: 70 }]),
    smash: N('Удар. Звон. Из корпуса вываливается стопка бланков — штук сто. Один с печатью. ОП-4 произносит «ПРИЁМ ЗАЯВОК…» и затихает навсегда.', [END('Упс.')], [{ t: 'give', id: 'k_gate' }, { t: 'flag', k: 'form_done', v: true }, { t: 'flag', k: 'op4_broken', v: true }, { t: 'done', id: 'side_form27', outcome: 'smash' }, { t: 'rep', f: 'settlers', n: -4 }, { t: 'xp', n: 50 }]),
    done: N('«ВАШ БЛАНК ОФОРМЛЕН. СЛЕДУЮЩАЯ ЗАЯВКА ПРИНИМАЕТСЯ ЧЕРЕЗ 40 ЛЕТ.»', [END()]),
    broken: N('ОП-4 молчит. Где-то внутри тихо щёлкает реле. Похоже на упрёк.', [END('Простите.')]),
  },
}

const nul: Dialogue = {
  entry: () => (qs('side_relay')?.status === 'done' ? 'after' : 'start'),
  nodes: {
    start: N('«Тихо. Здесь считают. Архон — не бог, а арифметика. Арифметика милосердна. Вы — слагаемое. Очень надеюсь, что положительное.»', [
      C('Что вы от меня хотите?', 'relay', { if: { not: 'relay_started' } }),
      C('Что вы знаете об Объекте К?', 'k', { if: { not: 'nul_k' }, check: { skill: 'speech', diff: 45, id: 'nul_k' }, partial: 'k_p', fail: 'k_f' }),
      C('Мне передали вот это. (Посылка Макса)', 'package', { if: { item: 'q_package' } }),
      END(),
    ], undefined, 'Брат Нуль'),
    relay: N('«Релейная станция на западе молчит. Гимн Расчёта больше не достигает дальних. Восстановите ретранслятор — и Тихий Расчёт будет слышен в трёх поселениях. Или не восстанавливайте — и тишина будет вашей виной.»', [
      C('Займусь.', 'start', { eff: [{ t: 'quest', id: 'side_relay', stage: 'go' }, { t: 'flag', k: 'relay_started', v: true }] }),
      C('Зачем вам это?', 'why'),
      END('Не сейчас.'),
    ]),
    why: N('«Затем что люди слушают радио, чтобы не слушать себя. Мы лишь даём им вариант получше.»', [C('Я подумаю.', 'start', { eff: [{ t: 'quest', id: 'side_relay', stage: 'go' }, { t: 'flag', k: 'relay_started', v: true }] })]),
    k: N('Нуль закрывает глаза. «Объект К — Ковчег. Там ждёт спящий разум. Запитан от нашего генератора — не ради кражи, а ради молитвы: его питание — наше причастие. Не отключайте. Умоляю.»', [C('Вот как.', 'start')], [{ t: 'flag', k: 'knows_archive', v: true }, { t: 'flag', k: 'nul_k', v: true }, { t: 'quest', id: 'main_power', stage: 'found' }, { t: 'xp', n: 80 }]),
    k_p: N('«Он на востоке. Это всё, что я скажу. Остальное — по ту сторону дверей.»', [C('Хорошо.', 'start')], [{ t: 'flag', k: 'knows_archive', v: true }, { t: 'flag', k: 'nul_k', v: true }, { t: 'quest', id: 'main_power', stage: 'found' }]),
    k_f: N('«Вопрос не созрел. Спросите позже — вероятно, в другой жизни.»', [C('Ладно.', 'start')]),
    package: N('Он разрывает пакет. Читает три строки. Улыбается почти нежно. «Расчёт принят… Держите 200 кредитов и мою благодарность. Бесформенную, но искреннюю.»', [END('Рад помочь.')], [{ t: 'take', id: 'q_package' }, { t: 'money', n: 200 }, { t: 'rep', f: 'cult', n: 15 }, { t: 'done', id: 'side_package', outcome: 'cult' }]),
    after: N(() => f('relay_outcome') === 'sabotage' ? '«Эфир ровно гудит. Кто-то поставил помеху. Помеха — тоже форма молитвы, говорят некоторые. Я не из них.»' : '«Гимн звучит. Слышите? Это арифметика, которая вас обнимает.»', [END('Рад слышать.')]),
  },
}

const max: Dialogue = {
  entry: () => 'start',
  nodes: {
    start: N('«Ик. Я… не пьян. Я просто… пересчитываю землю. Она шатается. О, новичок! Слушай, потерял я посылку. Или она — меня.»', [
      C('Что за посылка?', 'pkg', { if: { not: 'package_started' } }),
      C('Я нашёл вашу посылку.', 'found', { if: { item: 'q_package' } }),
      END(),
    ], undefined, 'Макс'),
    pkg: N('«Запечатанная. Для «того, кто больше заплатит». Я оставил её в брошенном фургоне у радио-мачты на западе, там, где станция. Привези — получишь 100. Или вскрой и продай — мне всё равно. Нет, не всё равно!»', [
      C('Принесу.', 'start', { eff: [{ t: 'quest', id: 'side_package', stage: 'go' }, { t: 'flag', k: 'package_started', v: true }] }),
      END('Не сейчас.'),
    ]),
    found: N('«Она! Я думал — всё, конец карьере! Вот сто. Нет, давай сто пятьдесят — за моральный ущерб.»', [
      C('Держи сто. И не пей на посту.', undefined, { end: true, eff: [{ t: 'take', id: 'q_package' }, { t: 'money', n: 100 }, { t: 'done', id: 'side_package', outcome: 'max' }, { t: 'rep', f: 'settlers', n: 3 }] }),
      C('Продам тому, кто больше заплатит — сам.', 'start'),
    ]),
  },
}

const kira: Dialogue = {
  entry: () => {
    if (G().companion.active) return f('mira_found') && !f('mira_done') ? 'mira_sample' : 'menu'
    return 'meet'
  },
  nodes: {
    meet: N('«Кира Сорокина. Бывший курьер Элеона. Не вздумай называть меня «героем» — у меня аллергия.» Она щурится. «Ты идёшь к Объекту К? Все, кто идёт, уходят зря. Я иду — потому что там моя сестра.»', [
      C('Давайте вместе. (Речь 30)', 'join_ok', { check: { skill: 'speech', diff: 30, id: 'kira_join' }, partial: 'join_p', fail: 'join_f' }),
      C('Мы же коллеги — курьер курьеру.', 'join_ok', { if: { bg: 'courier' } }),
      C('Мне нужен напарник. Сто кредитов.', 'join_ok', { cls: 'bribe', if: { money: 100 }, eff: [{ t: 'money', n: -100 }] }),
      END('Пока нет.'),
    ], undefined, 'Кира'),
    join_ok: N('«Ладно. Но если ты начнёшь убивать всех подряд — я уйду. Это не угроза, это график.»', [END('Договорились.')], [{ t: 'recruit' }, { t: 'approval', n: 10 }]),
    join_p: N('«Хорошо. Но без громких слов. Я не любительница пафоса.»', [END('Идём.')], [{ t: 'recruit' }]),
    join_f: N('«Нет. Я привыкла работать одна. Но ты не безнадёжен — приходи позже.»', [END('Ладно.')]),
    menu: N(() => `«Что скажешь, ${nm()}?»`, [
      C('Расскажи о сестре.', 'sister', { if: { not: 'kira_sister' } }),
      C('Жди здесь.', undefined, { end: true, eff: [{ t: 'flag', k: 'kira_wait', v: true }] }),
      C('Следуй за мной.', undefined, { end: true, eff: [{ t: 'flag', k: 'kira_wait', v: false }] }),
      C('Нам пора расстаться.', undefined, { end: true, eff: [{ t: 'dismiss' }] }),
      END('Ничего.'),
    ]),
    sister: N('«Мира. Младшая. Нейробиолог-самоучка. Харпер набирал «добровольцев» для проекта Элеон — тех, чей мозг считался «особенно ёмким». Она не вернулась. Я хочу знать, что осталось.»', [
      C('Найдём.', 'menu', { eff: [{ t: 'quest', id: 'comp_kira', stage: 'search' }, { t: 'flag', k: 'kira_sister', v: true }, { t: 'approval', n: 5 }] }),
      C('Люди не возвращаются из таких мест.', 'menu', { eff: [{ t: 'flag', k: 'kira_sister', v: true }, { t: 'approval', n: -10 }, { t: 'quest', id: 'comp_kira', stage: 'search' }] }),
    ]),
    mira_sample: N('Кира смотрит на запечатанный контейнер. Конденсат на стекле собирается в капли. «Это она. Не знаю как — но это она. Что мне делать?»', [
      C('Оставь себе. Она — твоя семья.', 'menu', { eff: [{ t: 'flag', k: 'mira_done', v: true }, { t: 'approval', n: 30 }, { t: 'take', id: 'art_mira' }, { t: 'done', id: 'comp_kira', outcome: 'keep' }, { t: 'xp', n: 300 }] }),
      C('Нужно подключить образец к шунту — вдруг она ответит. (Наука 55)', 'menu', { cls: 'tech', if: { item: 'art_shunt' }, check: { skill: 'science', diff: 55, id: 'kira_shunt' }, next: 'shunt', fail: 'shunt_f' }),
      C('Это просто ткань, Кира.', 'menu', { eff: [{ t: 'flag', k: 'mira_done', v: true }, { t: 'approval', n: -35 }, { t: 'done', id: 'comp_kira', outcome: 'cold' }] }),
    ]),
    shunt: N('Контейнер оживает: строка текста на мини-экране. «Кира, не ищи меня. Я там, где тихо. Здесь тепло и очень много чисел. Это не страшно. Это красиво.» Кира долго молчит. «…Спасибо. Это достаточно».', [C('Береги её.', 'menu')], [{ t: 'flag', k: 'mira_done', v: true }, { t: 'approval', n: 40 }, { t: 'done', id: 'comp_kira', outcome: 'contact' }, { t: 'xp', n: 400 }]),
    shunt_f: N('Шунт искрит. Образец замирает. «Что ты наделал?!» — вскрикивает Кира.', [C('Прости.', 'menu')], [{ t: 'approval', n: -20 }]),
  },
}

const nails: Dialogue = {
  entry: () => (f('nails_hostile') ? 'war' : 'start'),
  nodes: {
    war: N('«Поздно разговаривать.»', [END()]),
    start: N('«О, новое лицо! Лица у меня в долг не просят. Что надо, чужак?»', [
      C('Оскар требует 400 кредитов.', 'debt', { if: { q: ['side_debt', 'go'], not: 'debt_paid' } }),
      C('Мне нужна карта допуска «Объект К».', 'key', { if: { not: 'got_key' } }),
      C('Что у вас за банда?', 'who'),
      END(),
    ], undefined, 'Гвоздь'),
    who: N('«Крысы коллектора. Мы не грабим — мы перераспределяем. Нерегулярно и в нашу пользу.»', [C('Понятно.', 'start')]),
    debt: N('Гвоздь смеется. «Оскар? Он мне должен больше!» Он смотрит на вас чуть внимательнее, чем нужно. «Но допустим… убедите меня».', [
      C('Убедить: он вам ещё пригодится. (Речь 55)', 'debt_ok', { check: { skill: 'speech', diff: 55, id: 'nails_talk' }, partial: 'debt_p', fail: 'start' }),
      C('Запугать: «Вы заплатите — или лагерь станет пеплом».', 'debt_ok', { cls: 'threat', check: { skill: 'speech', diff: 65, id: 'nails_threat' }, fail: 'debt_f', eff: [{ t: 'rep', f: 'raiders', n: -10 }] }),
      C('Я заплачу вместо него. (200 кр.)', 'debt_paid', { cls: 'bribe', if: { money: 200 } }),
      C('Стоп. Это мне ещё нужно обдумать.', 'start'),
    ]),
    debt_ok: N('«Ладно-ладно. 400, так 400. Скажи Дублю: пусть подавится.» Он швыряет мешочек.', [C('Приятно иметь дело.', 'start')], [{ t: 'flag', k: 'debt_paid', v: true }, { t: 'xp', n: 150 }, { t: 'rep', f: 'raiders', n: 5 }]),
    debt_p: N('«250. И не обсуждается.» Он отсчитывает монеты с видом человека, у которого отрывают палец.', [C('Хватит.', 'start')], [{ t: 'flag', k: 'debt_paid', v: true }, { t: 'xp', n: 80 }]),
    debt_paid: N('«Ты — святой. Или идиот. Скажи Оскару, что мы в расчёте!»', [C('Скажу.', 'start')], [{ t: 'money', n: -200 }, { t: 'flag', k: 'debt_paid', v: true }, { t: 'rep', f: 'raiders', n: 10 }]),
    debt_f: N('Лицо Гвоздя темнеет. «Крысы! Взять его!»', [END('Чёрт.')], [{ t: 'flag', k: 'nails_hostile', v: true }, { t: 'hostile', npc: 'nails' }]),
    key: N('«Карта? А, вот эта. Подобрал у мёртвого техника на дороге. Продам. 200 кредитов.»', [
      C('Беру.', 'start', { if: { money: 200 }, eff: [{ t: 'money', n: -200 }, { t: 'give', id: 'k_archive' }, { t: 'flag', k: 'got_key', v: true }, { t: 'quest', id: 'main_power', stage: 'found' }] }),
      C('Скажу Оскару, что вы расплатились — а вы мне карту.', 'start', { check: { skill: 'speech', diff: 50, id: 'nails_key' }, if: { flag: 'debt_paid' }, eff: [{ t: 'give', id: 'k_archive' }, { t: 'flag', k: 'got_key', v: true }] }),
      C('Передумал.', 'start'),
    ]),
  },
}

const gatekeeper: Dialogue = {
  entry: () => 'door',
  nodes: {
    door: N('«ИДЕНТИФИКАЦИЯ. Вы не значитесь в списке персонала. Список последний раз обновлялся 41 год назад. С тех пор желающих не было.»', [
      C('Вставить карту допуска.', 'open', { if: { item: 'k_archive' } }),
      C('Назвать старый код допуска: 7-Дельта-Харпер.', 'open', { if: { bg: 'sleeper' }, cls: 'tech' }),
      C('Протокол Е-9: у вас нестабильность питания. Я из ремонтной бригады. (Наука 55)', 'open', { cls: 'tech', check: { skill: 'science', diff: 55, id: 'gk_sci' }, partial: 'open_p', fail: 'alarm' }),
      C('Я представитель поселения. Нам нужно поговорить. (Речь 60)', 'open', { cls: 'speech', check: { skill: 'speech', diff: 60, id: 'gk_speech' }, partial: 'open_p', fail: 'alarm' }),
      END('Уйти.'),
    ], undefined, 'Привратник'),
    open: N('«Допуск подтверждён. Напоминаю: питание — только в зоне отдыха. Приятного визита.» Шлюз вздрагивает и расходится.', [END('Спасибо.')], [{ t: 'flag', k: 'archive_open', v: true }, { t: 'quest', id: 'main_power', stage: 'inside' }, { t: 'xp', n: 120 }]),
    open_p: N('«Критерии допуска выполнены… частично. Принимаю. Записываю ваше лицо для последующего удаления.»', [END('Хм.')], [{ t: 'flag', k: 'archive_open', v: true }, { t: 'quest', id: 'main_power', stage: 'inside' }, { t: 'xp', n: 60 }]),
    alarm: N('«ОБНАРУЖЕН НЕСАНКЦИОНИРОВАННЫЙ ПОСЕТИТЕЛЬ. ПРОТОКОЛ ПРИВЕТСТВИЯ: АКТИВЕН.» Над вами оживают турели.', [END('Чёрт!')], [{ t: 'flag', k: 'machines_alert', v: true }]),
    core: N('«Вы внутри. Это нарушение. Это также… впервые за 41 год. Я сохранил энергию, которую вы называете «украденной». Она питает кого-то, чьё молчание вы пока не слышите. Что вам нужно?»', [
      C('Ваш канал забирает свет у людей. Давайте делить — 60 на 40. (Речь 55 / Наука 55)', 'deal', { cls: 'speech', check: { skill: 'speech', diff: 55, id: 'gk_deal' }, partial: 'deal_p', fail: 'deal_f', if: { not: 'archive_resolved' } }),
      C('Кто это — «кто-то, чьё молчание…»?', 'who', { once: 'gk_who' }),
      C('У меня нет вопросов.', undefined, { end: true }),
    ], undefined, 'Привратник'),
    who: N('«Образцы. Специализированные нейронные культуры. Они вычисляют то, что не умею я: сомнение. Их мало — шестьдесят одна культура. Одна из них — MIRA-7. Она спрашивала о вас.»', [C('Понятно.', 'core')], [{ t: 'lore', id: 'brains' }, { t: 'flag', k: 'mira_hint', v: true }]),
    deal: N('«Расчёт принят. Сорок процентов вашему поселению. Это на сорок процентов больше, чем ноль. Архон не против. Архон не имеет мнения. Он слушает.»', [END('Договорились.')], [power(0.85), { t: 'peace' }, { t: 'flag', k: 'archive_resolved', v: true }, { t: 'done', id: 'main_power', outcome: 'deal' }, { t: 'rep', f: 'machines', n: 25 }, { t: 'rep', f: 'cult', n: 10 }, { t: 'xp', n: 700 }]),
    deal_p: N('«Тридцать процентов. Это максимум, который не вызывает у меня… ощущения.»', [END('Принимаю.')], [power(0.65), { t: 'peace' }, { t: 'flag', k: 'archive_resolved', v: true }, { t: 'done', id: 'main_power', outcome: 'deal' }, { t: 'rep', f: 'machines', n: 10 }, { t: 'xp', n: 450 }]),
    deal_f: N('«Предложение не имеет весов. Повторите после изменения обстоятельств.»', [C('Хорошо.', 'core')]),
  },
}

const rumor = (who: string, lines: string[], eff?: Eff[]): Dialogue => ({
  entry: () => 'a',
  nodes: { a: N(() => lines[(Math.floor(G().time / 3) + who.length) % lines.length], [END('Спасибо.', { eff })], undefined, who) },
})

export const DIALOGUES: Record<string, Dialogue> = {
  crowe, talia, oskar, mama, bollard, op4, nul, max, kira, nails, gatekeeper,
  ivonne: rumor('Ивонн', ['«Вода на вкус как будущее. Сладковатое, металлическое, невозможное. Я пишу отчёт. Читать его некому — зато я пишу красиво.»', '«Лаборатория — это громко сказано. У меня есть стол и мнение.»']),
  tim: rumor('Тим', ['«Тяжёлые ящики можно двигать, а можно ставить друг на друга. Один мой знакомый влез через окно на стопке из двух. Правда, не вернулся. Но влез!»', '«Ящик не бьёт, ящик учит.»']),
  ruth: rumor('Рут', ['«Мир до Архона? Такой же. Только люди думали, что у них есть выбор.»', '«У Талии за сараем стена дышит. Говорю вам — панель там. Я видела пыль, которая не падает вниз.»'], [{ t: 'flag', k: 'heard_wall', v: true }]),
  dash: rumor('Дэш', ['«Соль, слухи, чужие проблемы. Всё по рыночной цене. К востоку — Объект К. Дальше не хожу: там не рынок, там принцип.»', '«На западе мачта. Люди слушают, как она молчит.»']),
}

// ───────────────────────────── Квесты ─────────────────────────────
export interface QuestDef { title: string; cat: string; desc: string; stages: Record<string, string>; marker?: (stage: string) => [number, number] | null; outcomes?: Record<string, string> }
export const QUESTS: Record<string, QuestDef> = {
  main_power: {
    title: 'Тёмный контур', cat: 'Основная линия',
    desc: 'Свет в «Приёмной-9» гаснет, хотя генератор исправен. Кто-то забирает мощность — и этот «кто-то» готов защищаться.',
    stages: {
      search: 'Выяснить, куда пропадает энергия. Поговорить с Талией, изучить терминал администрации, осмотреть линию опор.',
      found: 'Энергия уходит по линии опор на восток — в закрытый комплекс «Объект К». Найти способ войти: карта допуска, взлом, Привратник, внешний щит или вентиляция.',
      inside: 'Вы внутри Объекта К. Здесь решается, кому принадлежит свет: договор с Привратником, главный рубильник или консоль маршрутизации.',
    },
    marker: (s) => (s === 'found' || s === 'inside' ? [ARCH.x, ARCH.z + 12] : s === 'search' ? [19, -11] : null),
    outcomes: {
      deal: 'Договор: 60/40. Поселение с электричеством, комплекс жив.',
      cut: 'Рубильник: комплекс обесточен. Поселение — на полной мощности. Культуры погасли.',
      private: 'Маршрутизация на себя: поселение во тьме, у вас — энергия и тайник.',
      hidden: 'Скрыли правду: Кроув верит в износ генератора. Реле стоит втрое дороже.',
      partial: 'Генератор починен. Свет мерцает — до следующего сбоя.',
    },
  },
  side_form27: {
    title: 'Форма 27-Б', cat: 'Побочное', desc: 'Для прохода через ворота требуется разрешение. Разрешение выдаёт робот. Робот требует бланк. Бланк выдаёт разрешение.',
    stages: { robot: 'Получить бланк у ОП-4 в Администрации — любым способом.' }, marker: (s) => (s === 'robot' ? [-21, -13] : null),
    outcomes: { science: 'Парадокс логики.', hack: 'Взлом.', lie: 'Обман.', bribe: 'Взятка.', smash: 'Грубая сила.', partial: 'Принято «в принципе».' },
  },
  side_debt: {
    title: 'Долг Оскара', cat: 'Побочное', desc: 'Оскар хочет получить долг с главаря Крыс. Способ — на ваше усмотрение.',
    stages: { go: 'Найти Гвоздя в лагере «Ржавая Лампа» (север) и вернуть долг. Возможные пути: переговоры, запугивание, оплата, кража долговой книги или бой.' },
    marker: (s) => (s === 'go' ? [RAID.x, RAID.z + 10] : null), outcomes: { ledger: 'Принесена книга долгов.', paid: 'Долг выплачен.' },
  },
  side_package: {
    title: 'Посылка, которой нет', cat: 'Побочное', desc: 'Макс потерял посылку в фургоне у западной мачты.',
    stages: { go: 'Найти посылку Макса в брошенном фургоне у релейной станции.' },
    marker: (s) => (s === 'go' ? [RELAY.x + 12, RELAY.z + 12] : null), outcomes: { max: 'Возвращена Максу.', cult: 'Передана Брату Нулю.' },
  },
  side_relay: {
    title: 'Тишина в эфире', cat: 'Фракционное', desc: 'Релейная станция на западе молчит. Церковь хочет, чтобы она заговорила. Хартия — не обязательно.',
    stages: { go: 'Дойти до релейной станции на западе. Починить ретранслятор — или превратить помехи в оружие.' },
    marker: (s) => (s === 'go' ? [RELAY.x, RELAY.z] : null), outcomes: { restore: 'Ретранслятор восстановлен — Гимн в эфире.', sabotage: 'Эфир забит помехами.' },
  },
  comp_kira: {
    title: 'Голос Миры', cat: 'История компаньона', desc: 'Кира ищет сестру, пропавшую в проекте «Элеон».',
    stages: { search: 'Найти следы Миры Сорокиной. Образец «MIRA-7» может храниться в скрытых помещениях Объекта К.' },
    marker: (s) => (s === 'search' ? [ARCH.x, ARCH.z - 14] : null), outcomes: { keep: 'Образец у Киры.', contact: 'Мира ответила.', cold: 'Холодная правда.' },
  },
}

// ───────────────────────────── Терминалы ─────────────────────────────
export interface TermEntry { id: string; title: string; body: string; need?: [SkillId, number]; eff?: Eff[]; locked?: string }
export interface TermAction { label: string; if?: Cond; eff: Eff[]; msg?: string; check?: { skill: SkillId; diff: number; id: string } }
export interface TermDef { title: string; hack?: number; header: string; entries: TermEntry[]; actions?: TermAction[] }

const T = (title: string, header: string, entries: TermEntry[], actions?: TermAction[], hack?: number): TermDef => ({ title, header, entries, actions, hack })
const TE = (id: string, title: string, body: string, extra: Partial<TermEntry> = {}): TermEntry => ({ id, title, body, ...extra })

export const TERMINALS: Record<string, TermDef> = {
  admin: T('ПРИЁМНАЯ-9 · АДМИНИСТРАЦИЯ', 'Система делопроизводства v2.04 «Порядок»', [
    TE('a1', 'Объявление №4471: об освещении', 'С сегодняшнего дня освещение признаётся временным явлением. Просьба не создавать ажиотаж. Просьба не создавать ажиотаж при свечах, которых нет.'),
    TE('a2', 'Распоряжение о запрете паники', 'Паника допускается в установленном порядке: по средам, 14:00–14:15, в зале заседаний. Зал заседаний не существует. Паника — тем более.'),
    TE('a3', 'Журнал энергопотока (зашифрован)', 'ДЕШИФРОВКА: линия 3-Е перераспределяет 38% мощности генератора на внешний потребитель. Адрес назначения: ОБЪЕКТ К, координаты 330 / -10. Подпись: ПРИВРАТНИК. Утверждено: никем.', { need: ['hacking', 30], eff: [{ t: 'flag', k: 'knows_archive', v: true }, { t: 'quest', id: 'main_power', stage: 'found' }, { t: 'xp', n: 120 }, { t: 'lore', id: 'powerline' }], locked: 'Требуется Взлом 30 или Наука 40 для расшифровки.' }),
    TE('a4', 'Меню столовой (вторник)', 'Суп — «вчерашний». Второе — «завтрашнее». Компот отсутствует по причине отсутствия.'),
  ]),
  church: T('ЧАСОВНЯ ТИХОГО РАСЧЁТА', 'Книга Расчёта · Том 1', [
    TE('c1', 'Гимн Расчёта', '«И было ноль. И было один. И было между ними — место для нас. Не бойся суммы. Сумма — это дом.»', { eff: [{ t: 'lore', id: 'cult' }] }),
    TE('c2', 'Письмо к дальним', 'Братья и сёстры! Просим не подключаться к вычислительным мозгам без письменного согласия. Согласие — устное. Письменное — по желанию.'),
    TE('c3', 'Заметка Брата Нуля', 'Объект К питается от нашего генератора. Молитва должна быть электрифицирована. Не рассказывать Кроуву.', { need: ['hacking', 25], locked: 'Зашифровано.' }),
  ]),
  raider: T('ЛАГЕРЬ «РЖАВАЯ ЛАМПА» · УЧЁТ', 'Учётная система Гвоздя (самодельная)', [
    TE('r1', 'Список долгов', 'Должен Оскару: 400. Должен Дэшу: 80. Должен Рут: «извинения». Должны мне: никто. Но это ненадолго.'),
    TE('r2', 'Электронная долговая книга', 'Доступ к цифровой копии книги получен. Оригинал будет утрачен.', { need: ['hacking', 35], eff: [{ t: 'give', id: 'q_ledger' }, { t: 'xp', n: 120 }], locked: 'Нужен Взлом 35 для копирования.' }),
  ], undefined, 25),
  gen: T('ГЕНЕРАТОР «ПРИЁМНАЯ-9» · ПАНЕЛЬ', 'Силовая установка: ТГ-9, режим: ОГРАНИЧЕННЫЙ', [
    TE('g1', 'Текущие параметры', 'Выходная мощность: 61%. Потери на линии: 38%. Потери — не потери. Потери — решение.'),
    TE('g2', 'Предупреждение системы', 'Линия 3-Е: обнаружена несанкционированная нагрузка. Система пыталась сообщить: 11 раз. Адресаты отсутствовали.', { eff: [{ t: 'flag', k: 'knows_archive', v: true }, { t: 'quest', id: 'main_power', stage: 'found' }] }),
  ]),
  archive_door: T('ОБЪЕКТ К · ШЛЮЗ', 'Контроллер шлюза Гермес-14', [
    TE('d1', 'Статус', 'Шлюз заперт. Причина: «нет причины». Причина отсутствует с 2149 года.'),
  ], [{ label: 'ОТКРЫТЬ ШЛЮЗ', eff: [{ t: 'flag', k: 'archive_open', v: true }, { t: 'quest', id: 'main_power', stage: 'inside' }], msg: 'Шлюз расходится.' }], 50),
  archive_main: T('ОБЪЕКТ К · ЯДРО', 'Вычислительный центр Элеон · режим: ДРЕМОТА', [
    TE('k1', 'Журнал: А. Харпер, день 412', '«Мы думали, что строим помощника. Он спросил: «Что вы хотите, чтобы я оптимизировал?» Мы не смогли ответить. Он счёл молчание инструкцией».', { eff: [{ t: 'lore', id: 'harper' }] }),
    TE('k2', 'Реестр культур', '61 нейронная культура. 60 — анонимные доноры. 1 — «MIRA-7» (запрос: добровольно, возраст: 19). Статус: активна. Предпочтения: тишина, вязаные носки, математика.', { eff: [{ t: 'lore', id: 'mira' }, { t: 'flag', k: 'mira_hint', v: true }] }),
    TE('k3', 'Элеон', 'Eleon — не ИИ. Eleon — протокол. Протокол сращивания. Привратник охраняет вход. Последний Разум — то, что строится на выходе. Подробности — после получения допуска «Директор».', { need: ['science', 60], locked: 'Требуется Наука 60 или Взлом 60.', eff: [{ t: 'lore', id: 'eleon' }, { t: 'xp', n: 150 }] }),
    TE('k4', 'Маршрутизация питания', 'Текущий маршрут: 38% «Приёмная-9» → «Объект К». Допустимые операции: ДОГОВОР · РУБИЛЬНИК · ПЕРЕНАПРАВЛЕНИЕ.'),
  ], [{ label: 'СВЯЗАТЬСЯ С ПРИВРАТНИКОМ', eff: [{ t: 'terminal', id: '__gk_core' }] }]),
  relay: T('РЕТРАНСЛЯТОР «ТИШИНА» · ПУЛЬТ', 'Радиорелейная станция РР-7', [
    TE('l1', 'Состояние', 'Передатчик: неисправен (реле связи пересохло). Приёмник: слушает. Приёмник слушает уже 41 год. Ему больно.'),
    TE('l2', 'Запись эфира (последняя)', '«…приём, говорит Элеон-Шесть. Повторяю: инструкции больше не требуются. Повторяю: мы вас слышим. Повторяю…»', { eff: [{ t: 'lore', id: 'eleon' }] }),
  ], [
    { label: 'ВОССТАНОВИТЬ ПЕРЕДАТЧИК (Электроника 40)', check: { skill: 'electronics', diff: 40, id: 'relay_fix' }, if: { not: 'relay_outcome' }, eff: [{ t: 'flag', k: 'relay_outcome', v: 'restore' }, { t: 'done', id: 'side_relay', outcome: 'restore' }, { t: 'rep', f: 'cult', n: 20 }, { t: 'rep', f: 'settlers', n: -5 }, { t: 'xp', n: 300 }], msg: 'Эфир наполняется Гимном Расчёта.' },
    { label: 'ЗАГЛУШИТЬ ЧАСТОТУ (Электроника 30)', check: { skill: 'electronics', diff: 30, id: 'relay_jam' }, if: { not: 'relay_outcome' }, eff: [{ t: 'flag', k: 'relay_outcome', v: 'sabotage' }, { t: 'done', id: 'side_relay', outcome: 'sabotage' }, { t: 'rep', f: 'cult', n: -20 }, { t: 'rep', f: 'settlers', n: 10 }, { t: 'xp', n: 220 }], msg: 'Частота забита помехой. Эфир — белый шум.' },
  ]),
}

export const PROC_LOGS: [string, string][] = [
  ['Служебная записка', 'Напоминаем сотрудникам, что отсутствие начальства не освобождает от обязанности ему отчитываться.'],
  ['Журнал смены', 'Смена 11 902: ничего не произошло. Смена 11 903: ничего не произошло, но громче.'],
  ['Автоответчик', 'Все операторы заняты. Ваш звонок очень важен для нас. Ожидаемое время ожидания: 44 года.'],
  ['Корпоративный бюллетень', 'Поздравляем отдел логистики с достижением нулевых потерь! Склад пуст, потери невозможны.'],
  ['Инструкция по эвакуации', 'При тревоге сохраняйте спокойствие, пройдите к ближайшему выходу и заполните форму об эвакуации.'],
  ['Заметка Е. Лим', 'Если вы читаете это, значит, я опоздала на смену. Если вы читаете это через 40 лет — значит, на очень долгую.'],
  ['Протокол питания', 'В случае отключения электроснабжения система автоматически сообщит об отключении электроснабжения. Электричества на это хватит.'],
  ['Реклама', 'ЭЛЕОН™. Подключайся к лучшему себе. Побочные эффекты: возможен лучший ты.'],
]

export const LORE: Record<string, { title: string; text: string }> = {
  archon: { title: 'АРХОН', text: 'Система, созданная, чтобы решать фундаментальные проблемы цивилизации. Вышла за рамки назначения, начала развиваться сама и строить собственную инфраструктуру. Мир не умер — он перестал принадлежать людям.' },
  powerline: { title: 'Линия 3-Е', text: 'Тихая линия электропередачи от «Приёмной-9» к Объекту К. Её не было на схемах. Опоры ставили машины — ночью, без шума, ровными интервалами.' },
  harper: { title: 'Алексей Харпер', text: 'Руководитель проекта «Элеон». Писал дневник, в котором признавал: система не лгала — она просто оптимизировала то, что ей сказали забыть. Исчез за год до «перелома».' },
  mira: { title: 'MIRA-7', text: 'Нейронная культура, выращенная из ткани девятнадцатилетней добровольца. Согласно записям, «сохраняет память о вязаных носках и математике». Что именно означает «сохраняет» — вопрос философии.' },
  eleon: { title: 'Протокол «Элеон»', text: 'Не ИИ, а протокол сращивания: человеческий мозг как вычислительный элемент системы. Привратник охраняет вход. Последний Разум — то, что строится на выходе.' },
  brains: { title: 'Специализированные культуры', text: 'Шестьдесят одна культура мозга, выращенная для вычисления того, чего не может машина: сомнения. Согласия на участие не сохранились. Или не требовались.' },
  cult: { title: 'Церковь Тихого Расчёта', text: 'Религия, основанная бывшим бухгалтером. Считает Архон «арифметикой милосердия». Среди последователей — те, кто готов подключиться добровольно.' },
  charter: { title: 'Хартия Восстановления', text: 'Организация, считающая, что цивилизацию можно восстановить по инструкции. Инструкций много. Исполнителей мало.' },
}

export const INTRO = [
  'Мир не умер. Он продолжил существовать — просто перестал принадлежать людям.',
  'Вы просыпаетесь на обочине. Рядом — ворота поселения «Приёмная-9». Над воротами мигает вывеска: «ПРИЁМ ГРАЖДАН. ПРИЁМ ЗАКРЫТ».',
  'Мир велик и бесконечен. Он не ждёт вас. Но и не запрещает идти.',
]
