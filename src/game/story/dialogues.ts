import { bollard } from './dialogues/bollard'
import { crowe } from './dialogues/crowe'
import { gatekeeper } from './dialogues/gatekeeper'
import { kira } from './dialogues/kira'
import { mama } from './dialogues/mama'
import { marta } from './dialogues/marta'
import { max } from './dialogues/max'
import { nails } from './dialogues/nails'
import { nul } from './dialogues/nul'
import { op4 } from './dialogues/op4'
import { oskar } from './dialogues/oskar'
import { talia } from './dialogues/talia'
import { yan } from './dialogues/yan'
import { rumor } from './helpers'
import { type Dialogue } from './types'

export const DIALOGUES: Record<string, Dialogue> = {
  crowe,
  talia,
  oskar,
  mama,
  bollard,
  op4,
  nul,
  max,
  kira,
  nails,
  marta,
  yan,
  gatekeeper,
  ivonne: rumor('Ивонн', [
    '«Вода на вкус как будущее. Сладковатое, металлическое, невозможное. Я пишу отчёт. Читать его некому — зато я пишу красиво.»',
    '«Лаборатория — это громко сказано. У меня есть стол и мнение.»',
  ]),
  tim: rumor('Тим', [
    '«Тяжёлые ящики можно двигать, а можно ставить друг на друга. Один мой знакомый влез через окно на стопке из двух. Правда, не вернулся. Но влез!»',
    '«Ящик не бьёт, ящик учит.»',
  ]),
  ruth: rumor(
    'Рут',
    [
      '«Мир до Архона? Такой же. Только люди думали, что у них есть выбор.»',
      '«У Талии за сараем стена дышит. Говорю вам — панель там. Я видела пыль, которая не падает вниз.»',
    ],
    [{ t: 'flag', k: 'heard_wall', v: true }],
  ),
  dash: rumor('Дэш', [
    '«Соль, слухи, чужие проблемы. Всё по рыночной цене. К востоку — Объект К. Дальше не хожу: там не рынок, там принцип.»',
    '«На западе мачта. Люди слушают, как она молчит.»',
  ]),
}
