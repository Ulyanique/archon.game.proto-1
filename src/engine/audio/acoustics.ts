/** Скорость звука: далёкий выстрел виден раньше, чем слышен. */
const SOUND_SPEED = 343
/** Воздух съедает верха: за сотню метров треск превращается в глухой удар. */
export function airCutoff(meters: number) { return Math.max(420, 17000 * Math.exp(-Math.max(0, meters) / 62)) }
export function soundDelay(meters: number) { return Math.min(1.1, Math.max(0, meters) / SOUND_SPEED) }
