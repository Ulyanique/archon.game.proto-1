// Совместимая точка входа. Реализация разнесена по профильным модулям.
import { radAt } from './terrain'
export { Atmosphere } from './world/atmosphere'
export { Chunk } from './world/chunk'
export { indoorHubMat, lampColor, lampEnabled, lampIntensity, lampMats, lampPriority, type LampInfo, type LampKind } from './world/lighting'
export { MegaManager } from './world/mega-manager'
export { World } from './world/streaming'
export { radAt }
