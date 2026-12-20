// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { groundColor } from './terrain/color'
export { CHUNK, SEED, SITE_CELL } from './terrain/config'
export { heightAt } from './terrain/height'
export { MEGA_CELL, megaForCell } from './terrain/mega'
export { radAt } from './terrain/radiation'
export { cellOf, siteAt, siteForCell } from './terrain/sites'
export { type Mega, type Site } from './terrain/types'
