// «Песочница баланса»: считается, за сколько секунд и патронов игрок убивает
// каждого врага, и сколько живёт сам под его огнём. Без движка и WebGL —
// только правила, поэтому прогон мгновенный и детерминированный.
import './stubs'
import { ENEMIES, ITEMS, WEAPONS } from '../src/game/data'
import { homeRoomAt } from '../src/game/home'
import { calcDamage, derived, type Character } from '../src/game/rules'

let fails = 0
const ok = (c: boolean, name: string, info = '') => { if (c) console.log('ok  ', name, info); else { fails++; console.log('FAIL', name, info) } }

// «типичный» игрок середины игры: 8 уровень, профильные навыки 55, базовая броня
const player: Character = {
  name: 'Тест', gender: 'x', look: 0, archetype: 'soldier', background: 'courier',
  special: { S: 6, P: 6, E: 6, C: 5, I: 5, A: 6, L: 5 },
  invested: { smallArms: 55, heavy: 30, unarmed: 20 } as any,
  tagged: ['smallArms'], level: 8, xp: 0, skillPoints: 0, perkPoints: 0, perks: [] as any,
}
ok(homeRoomAt(-22.8, 22.6) === 'bathroom', 'ванная выделена отдельной акустической зоной')
ok(homeRoomAt(-19.25, 25.45) === 'bedroom', 'спальня выделена отдельной акустической зоной')
ok(homeRoomAt(-20.9, 28.5) === null, 'общая зона не получает комнатные звуки спальни/ванной')

const hp = derived(player).hpMax
const dr = 4 // разгрузка «Скала»/лёгкая броня

// Попадания с учётом дроби: у дробовиков и залпов считаем все дробины
const pellets = (w: { pellets?: number }) => w.pellets ?? 1

/** Время (с) и патроны, чтобы снять врага из оружия w с дистанции огня. */
function killTime(enemyId: string, weaponId: string) {
  const e = ENEMIES[enemyId]
  const w = WEAPONS[weaponId]
  const perShot = calcDamage(w.dmg, 'torso', e.dr, false) * pellets(w)
  const shots = Math.ceil(e.hp / Math.max(1, perShot))
  const secs = (shots / w.rpm) * 60
  return { shots, secs, perShot }
}

/** Сколько секунд игрок держится под огнём врага (без лечения). */
function survival(enemyId: string) {
  const e = ENEMIES[enemyId]
  const perHit = calcDamage(e.weapon.dmg, 'torso', dr, false) * pellets(e.weapon)
  const hits = Math.ceil(hp / Math.max(1, perHit))
  const secs = (hits / e.weapon.rpm) * 60
  return { hits, secs, perHit }
}

const foes = Object.keys(ENEMIES)
console.log('игрок:', hp, 'hp, DR', dr, '| врагов:', foes.length)

// ───── общее правило: любой враг убиваем, и не «всегда в упор» ─────
for (const id of foes) {
  const e = ENEMIES[id]
  const k = killTime(id, 'w_rifle')
  ok(k.shots < 40, `«${e.name}» убивается винтовкой разумным числом патронов`, `${k.shots} патр. / ${k.secs.toFixed(1)} с`)
  const s = survival(id)
  ok(s.hits > 0, `«${e.name}» может убить игрока`, `${s.hits} попаданий / ${s.secs.toFixed(1)} с`)
}

// ───── бой должен быть опасным, но не мгновенным ─────
for (const id of foes) {
  const s = survival(id)
  ok(s.secs > 2.5, `под огнём «${ENEMIES[id].name}» есть время среагировать`, `${s.secs.toFixed(1)} с`)
  ok(s.secs < 70, `«${ENEMIES[id].name}» не «пустышка»`, `${s.secs.toFixed(1)} с`)
}

// ───── мини-босс: дольше, но не бесконечно ─────
{
  const k = killTime('keeper', 'w_rifle')
  const kRaider = killTime('raider', 'w_rifle')
  ok(k.shots > kRaider.shots * 3, '«Хранитель» требует заметно больше патронов, чем рейдер', `${k.shots} против ${kRaider.shots}`)
  ok(k.shots < 90, 'но патронов на него нужно конечно', `${k.shots}`)
}

// ───── снайпер: очень опасен, если стоять в открытую — награда оправдана ─────
{
  // снайпер опасен не темпом, а одним попаданием на дистанции, куда не достаёт другое оружие
  const s = survival('sniper_cult'), r = survival('raider')
  ok(s.perHit > r.perHit * 2.5, 'попадание снайпера в разы больнее рейдерского', `${s.perHit} против ${r.perHit}`)
  ok(s.hits <= 6, 'снайпер снимает игрока считанными попаданиями', `${s.hits}`)
  const e = ENEMIES.sniper_cult
  ok(e.weapon.range > 100 && e.hp < 80, 'снайпер — «стеклянная пушка»: дальний, но хрупкий', `${e.weapon.range} м, ${e.hp} hp`)
}

// ───── роевик: быстрый, но награда за него не как за босса ─────
{
  const e = ENEMIES.swarm
  ok(e.speed > ENEMIES.hound.speed * 0.8, 'роевик быстрый', `${e.speed} м/с`)
  const withShotgun = killTime('swarm', 'w_shotgun')
  ok(withShotgun.shots <= 2, 'роевик снимается 1–2 выстрелами дробовика', `${withShotgun.shots}`)
}

// ───── «Эхо»: наказывает стоять в упор, но умирает от винтовки ─────
{
  const s = survival('echo')
  ok(s.secs > 4 && s.secs < 10, '«Эхо» опасен, но у игрока есть 4-10 с на реакцию', `${s.secs.toFixed(1)} с`)
}

// ───── оружие: у каждого своя ниша, нет «абсолютно лучшего» ─────
{
  const rifle = WEAPONS.w_rifle, smg = WEAPONS.w_smg, shot = WEAPONS.w_shotgun
  ok(rifle.range > smg.range && rifle.dmg > smg.dmg, 'винтовка дальше и сильнее ПП')
  ok(smg.rpm > rifle.rpm * 2, 'ПП скорострельнее винтовки', `${smg.rpm} против ${rifle.rpm}`)
  ok(shot.pellets! > 1, 'дробовик стреляет дробью', `${shot.pellets} дробин`)
  const shotDps = calcDamage(shot.dmg, 'torso', 4, false) * shot.pellets! * (shot.rpm / 60)
  const rifleDps = calcDamage(rifle.dmg, 'torso', 4, false) * (rifle.rpm / 60)
  ok(shotDps > rifleDps, 'вблизи дробовик мощнее винтовки', `${shotDps.toFixed(0)} против ${rifleDps.toFixed(0)} DPS`)
}

// ───── экономика лута: с врага не падает больше, чем он стоит по XP ─────
{
  for (const id of foes) {
    const e = ENEMIES[id]
    const value = e.loot.reduce((sum, [item, lo, hi]) => sum + ((ITEMS[item]?.value ?? 0) * (lo + hi)) / 2, 0)
    ok(value < e.xp * 6, `лут «${e.name}» не ломает экономику`, `${Math.round(value)} кр. при ${e.xp} XP`)
  }
}

// ───── все враги различимы по роли: нет двух одинаковых профилей ─────
{
  const sigs = new Set<string>()
  for (const id of foes) {
    const e = ENEMIES[id]
    sigs.add(`${e.kind}/${e.faction}/${Math.round(e.hp / 20)}/${Math.round(e.speed)}/${Math.round(e.weapon.range / 10)}`)
  }
  ok(sigs.size >= foes.length - 2, 'у врагов разные профили, а не клоны', `${sigs.size} профилей на ${foes.length}`)
}


// ───── звук: громкости слоёв окружения ─────
{
  const { ambienceLevels } = await import('../src/engine/audio')
  const base = { threat: 0, combat: false, night: 0, rad: 0, indoor: false, zone: 'wild' as const, hp: 1, moving: false }
  const wild = ambienceLevels(base)
  const set = ambienceLevels({ ...base, zone: 'settlement' })
  ok(set.voices > 0 && wild.voices === 0, 'говор слышен только в поселении', `${set.voices} против ${wild.voices}`)
  ok(set.voices > ambienceLevels({ ...base, zone: 'settlement', night: 1 }).voices, 'ночью поселение стихает')
  ok(ambienceLevels({ ...base, zone: 'settlement', combat: true }).voices < set.voices, 'в бою говор приглушается')
  ok(ambienceLevels({ ...base, indoor: true, zone: 'settlement' }).voices === 0, 'внутри помещений говора нет')
  const combat = ambienceLevels({ ...base, combat: true })
  ok(combat.drone > wild.drone * 3, 'в бою музыкальное давление растёт', `${wild.drone.toFixed(2)} → ${combat.drone}`)
  ok(ambienceLevels({ ...base, hp: 0.2 }).sub > wild.sub, 'на низком здоровье включается «сердце»')
  ok(ambienceLevels({ ...base, rad: 1 }).wind > wild.wind, 'радиация усиливает ветер')
  ok(ambienceLevels({ ...base, zone: 'archon' }).arch > 0 && wild.arch === 0, 'у Архона свой слой')
  ok(set.metal > 0 && ambienceLevels({ ...base, zone: 'settlement', combat: true }).metal === 0, 'кузня звенит только в мирном поселении')
  ok(Object.values(combat).every((v) => v >= 0 && v <= 1), 'все громкости в диапазоне 0..1')
}

console.log(fails ? `\nSANDBOX FAILS ${fails}` : '\nSANDBOX OK')
process.exit(fails ? 1 : 0)
