import type { B } from '../builder'

export function populateHub(b: B) {
  for (const id of ['crowe', 'talia', 'oskar', 'mama', 'bollard', 'nul', 'max', 'op4', 'kira', 'ivonne', 'tim', 'ruth', 'dash']) b.npc(id)
  // курьерская посылка — для заметки: найдите дыру
  b.pickup('c_scrap', 3, -42, -16)
  b.pickup('f_ration', 1, 12, 40)
  b.enemy('hound', 0, 0, { disabled: true })
  b.specs.pop()
}
