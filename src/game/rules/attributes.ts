// ARCHON — чистые игровые правила (без побочных эффектов, пригодны для unit-тестов)

export type SpecialKey = 'S' | 'P' | 'E' | 'C' | 'I' | 'A' | 'L'

export type Special = Record<SpecialKey, number>

export const SPECIAL_INFO: { key: SpecialKey; name: string; short: string; desc: string }[] = [
  { key: 'S', name: 'Сила', short: 'STR', desc: 'Переносимый вес, ближний бой, перемещение тяжёлых объектов (удержание физических тел).' },
  { key: 'P', name: 'Восприятие', short: 'PER', desc: 'Обнаружение, точность, дальность радара угроз, поиск скрытых панелей.' },
  { key: 'E', name: 'Выносливость', short: 'END', desc: 'Здоровье, запас выносливости, сопротивление радиации и болезням.' },
  { key: 'C', name: 'Харизма', short: 'CHA', desc: 'Переговоры, торговля, отношение NPC, лояльность компаньонов.' },
  { key: 'I', name: 'Интеллект', short: 'INT', desc: 'Очки навыков, наука, взлом, понимание найденных технологий.' },
  { key: 'A', name: 'Ловкость', short: 'AGI', desc: 'Скорость, скрытность, очки действий (AP), скорость перезарядки.' },
  { key: 'L', name: 'Удача', short: 'LCK', desc: 'Критические попадания, исход проверок, находки в контейнерах.' },
]

export const ZERO_SPECIAL: Special = { S: 5, P: 5, E: 5, C: 5, I: 5, A: 5, L: 5 }
