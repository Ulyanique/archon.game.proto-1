import type { B } from './builder'
import { buildHubAdministration } from './hub-parts/administration'
import { buildHubBarracks } from './hub-parts/barracks'
import { buildHubChapel } from './hub-parts/chapel'
import { buildHubClinic } from './hub-parts/clinic'
import { buildHubEntrance } from './hub-parts/entrance'
import { buildHubMarket } from './hub-parts/market'
import { buildHubResidential } from './hub-parts/residential'
import { populateHub } from './hub-parts/population'
import { buildHubStreets } from './hub-parts/streets'
import { buildHubTavern } from './hub-parts/tavern'
import { buildHubTower } from './hub-parts/tower'
import { buildHubWorkshop } from './hub-parts/workshop'

export const hubOK = (id: string) => id

// Порядок зон определяет IDs, RNG и порядок спецификаций.
export function buildHub(b: B) {
  buildHubEntrance(b)
  buildHubAdministration(b)
  buildHubWorkshop(b)
  buildHubMarket(b)
  buildHubClinic(b)
  buildHubBarracks(b)
  buildHubChapel(b)
  buildHubTavern(b)
  buildHubTower(b)
  buildHubStreets(b)
  populateHub(b)
  // Жилблок — последним участком: старые ID спецификаций не сдвигаются.
  buildHubResidential(b)
}
