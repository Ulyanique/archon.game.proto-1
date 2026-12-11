import { mat } from '../materials'
import { label } from './label'
import { Parts } from './parts'
import { enamel, metal } from './resources'

/**
 * Глухая входная дверь квартиры (тип ДСВ 21-10):
 * снаружи (-Z локально) — окрашенный стальной лист с номерной табличкой, глазком и цилиндровым замком;
 * изнутри (+Z локально) — тёплая деревянная филёнчатая обшивка с нажимной ручкой и поворотной задвижкой.
 * Ось петель совпадает с x = -w / 2 (контракт poseDoor).
 */
export function apartmentDoorLeaf(w: number, h: number, aptLabel = 'КВ. 3') {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // Стальная несущая основа полотна (снаружи -Z) и деревянная внутренняя панель (+Z)
  p.box('apt-steel-core', enamel, [w, h, 0.036], [0, h / 2, -0.014])
  p.box('apt-wood-lining', wood, [w - 0.04, h - 0.04, 0.024], [0, h / 2, 0.016])

  // Наружные стальные притворные накладки и нижний отбойник
  p.box('apt-outer-frame-top', metal, [w, 0.05, 0.01], [0, h - 0.025, -0.035])
  p.box('apt-outer-kick', metal, [w - 0.06, 0.16, 0.01], [0, 0.1, -0.035])
  p.box('apt-outer-panel-u', dark, [w - 0.18, h * 0.42, 0.008], [0, h * 0.68, -0.034])
  p.box('apt-outer-panel-l', dark, [w - 0.18, h * 0.3, 0.008], [0, h * 0.24, -0.034])

  // Внутренние классические деревянные филёнки (верхняя и нижняя рамки)
  const pw = w - 0.22
  for (const [cy, ph] of [
    [h * 0.67, h * 0.4],
    [h * 0.24, h * 0.28],
  ] as const) {
    p.box('apt-molding-h', dark, [pw, 0.022, 0.01], [0, cy + ph / 2, 0.03])
    p.box('apt-molding-h', dark, [pw, 0.022, 0.01], [0, cy - ph / 2, 0.03])
    p.box('apt-molding-v', dark, [0.022, ph, 0.01], [-pw / 2, cy, 0.03])
    p.box('apt-molding-v', dark, [0.022, ph, 0.01], [pw / 2, cy, 0.03])
  }

  // Глазок на высоте глаз (1.52 м) и номерная табличка снаружи
  p.cylinder('apt-peephole-rim', metal, 0.022, 0.068, [0, Math.min(h - 0.32, 1.52), 0], [Math.PI / 2, 0, 0])
  p.cylinder('apt-peephole-lens', mat('glass'), 0.014, 0.072, [0, Math.min(h - 0.32, 1.52), 0], [Math.PI / 2, 0, 0])
  if (aptLabel) {
    p.box('apt-number-plate', label(aptLabel), [0.24, 0.085, 0.01], [0, Math.min(h - 0.18, 1.72), -0.04])
  }

  // Замковый узел: броненакладки, нажимные ручки по обе стороны и ночная задвижка изнутри
  const hx = w * 0.36
  const hy = 0.98
  for (const side of [-1, 1]) {
    const zPlate = side * 0.036
    p.box('apt-escutcheon', metal, [0.048, 0.22, 0.012], [hx, hy - 0.02, zPlate])
    p.cylinder('apt-spindle', metal, 0.012, 0.045, [hx, hy + 0.02, side * 0.056], [Math.PI / 2, 0, 0])
    p.box('apt-lever-handle', metal, [0.13, 0.022, 0.018], [hx - 0.052, hy + 0.02, side * 0.074])
  }
  p.cylinder('apt-key-cylinder', dark, 0.016, 0.016, [hx, hy - 0.07, -0.042], [Math.PI / 2, 0, 0])
  p.box('apt-night-latch-base', dark, [0.055, 0.055, 0.014], [hx, hy + 0.16, 0.035])
  p.box('apt-night-latch-knob', mat('orange'), [0.044, 0.016, 0.022], [hx, hy + 0.16, 0.048], [0, 0, 0.35])

  // Три несущие петли строго по оси x = -w / 2
  for (const y of [0.24, h / 2, h - 0.24]) p.cylinder('barrel-hinge', metal, 0.022, 0.1, [-w / 2, y, 0])

  return p.g
}

/**
 * Деревянная межкомнатная филёнчатая дверь санузла:
 * глухие верхняя и нижняя филёнки, вентиляционная переточная решётка внизу и сантехническая ручка.
 */
export function interiorDoorLeaf(w: number, h: number) {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  p.box('int-door-slab', wood, [w, h, 0.044], [0, h / 2, 0])
  const pw = w - 0.18
  for (const side of [-1, 1]) {
    p.box('int-panel-upper', dark, [pw, h * 0.44, 0.008], [0, h * 0.67, side * 0.024])
    p.box('int-panel-lower', dark, [pw, h * 0.2, 0.008], [0, h * 0.3, side * 0.024])
  }

  // Переточная вентиляционная решётка внизу полотна санузла
  p.box('int-vent-frame', metal, [w * 0.56, 0.13, 0.05], [0, 0.14, 0])
  for (let i = 0; i < 4; i++) {
    p.box('int-vent-louver', dark, [w * 0.5, 0.012, 0.054], [0, 0.095 + i * 0.028, 0], [0.35, 0, 0])
  }

  // Нажимные ручки и фиксатор
  const hx = w * 0.35
  for (const side of [-1, 1]) {
    p.cylinder('int-rosette', metal, 0.026, 0.012, [hx, 0.98, side * 0.026], [Math.PI / 2, 0, 0])
    p.box('int-lever', metal, [0.115, 0.02, 0.016], [hx - 0.045, 0.98, side * 0.048])
  }
  p.cylinder('int-privacy-turn', dark, 0.016, 0.016, [hx, 0.9, 0.028], [Math.PI / 2, 0, 0])

  for (const y of [0.24, h - 0.24]) p.cylinder('barrel-hinge', metal, 0.018, 0.085, [-w / 2, y, 0])

  return p.g
}
