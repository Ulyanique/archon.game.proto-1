import { PROC_LOGS, TERMINALS, type TermDef } from '../../../game/story'
export function getTerm(id: string, custom?: TermDef): TermDef {
  if (custom) return custom
  if (TERMINALS[id]) return TERMINALS[id]
  if (id.startsWith('proc:')) {
    const [, a, b] = id.split(':').map(Number) as any
    const e = [PROC_LOGS[a % PROC_LOGS.length], PROC_LOGS[b % PROC_LOGS.length]]
    return {
      title: 'СЛУЖЕБНЫЙ ТЕРМИНАЛ',
      header: 'Локальный узел · журнал событий',
      entries: e
        .map((x, i) => ({ id: 'p' + i, title: x[0], body: x[1] }))
        .concat([
          {
            id: 'p9',
            title: 'Координаты соседних объектов',
            body: 'Данные карты синхронизированы. Узлы ближайших сайтов отмечены на карте.',
          },
        ]),
    }
  }
  return { title: 'ТЕРМИНАЛ', header: 'Нет данных', entries: [{ id: 'x', title: 'Журнал', body: 'Пусто. Или так задумано.' }] }
}
