import type { B } from '../builder'

export function buildHubClinic(b: B) {
  // клиника
  b.building(18, 18, 9, 8, 3.8, 'n', 'concrete', { doorW: 2.4 })
  b.device(21.2, 20.8, 'medstation', 3.14)
  b.ceilLamp(18, 18, 3.3, 'hub')
  b.box(15.2, 0.5, 21.4, 0.9, 1.0, 1.8, 'metal')
  b.box(17.2, 0.4, 21.6, 1.8, 0.8, 0.8, 'green')
  // палата: две койки, шкаф с медикаментами, стол
  b.furn('bed', 15.0, 17.4, 0, Math.PI / 2)
  b.furn('bed', 15.0, 20.4, 0, Math.PI / 2)
  b.furn('lockerbank', 18.2, 15.2, 0, 0)
  b.furn('table', 21.2, 17.0, 0, 0)
  b.furn('chair', 21.2, 18.2, 0, Math.PI)
  b.device(11, 17, 'vending', 1.57)
  // доска работ у ворот
  b.device(6, 0.9, 'jobs', 3.14)
}
