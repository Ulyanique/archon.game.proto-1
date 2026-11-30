/** Authored survey equipment; section indices refer to the single mine alignment.
 * Battery analogue: Accuwatt AWT.24/10-KX, 24 V / 10 Ah, 165×90×115 mm, 3 kg.
 * https://www.accuwatt-technologies.com/en/products/lifepo4-9-6-ah-batteries-2.5
 * Half-charge and 6 W fixtures are scenario assumptions, not manufacturer claims. */
export const MINE_SURVEY = {
  boardSection: 28,
  powerSection: 678,
  recordSection: 694,
  faceLampSections: [680, 690] as readonly number[],
  volts: 24,
  ampHours: 10,
  capacityWh: 240,
  reserveWh: 120,
  lampWatts: 6,
  controllerWatts: 1,
  circuit: 'mine-face' as const,
}
export const MINE_LOAD_WATTS = MINE_SURVEY.faceLampSections.length * MINE_SURVEY.lampWatts + MINE_SURVEY.controllerWatts
