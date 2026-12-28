import {
  HOME_APT_DOOR,
  HOME_BATH_DOOR,
  HOME_FLOOR_Y,
  HOME_STAIRWELL_WALL_X,
  RESIDENTIAL_F2_DOOR,
} from '../../../game/home'
import { FLOOR_H } from '../../hub-layout'
import { PARQUET_TILE } from '../../textures/parquet'
import type { BuildingContext } from './context'

/**
 * Внутренняя архитектурная планировка верхних этажей Жилого корпуса №2:
 * - капитальная стена подъезда (отделяет лестничную клетку от квартир 2-го и 3-го этажей);
 * - настоящие дверные проёмы с коробками, наличниками, порогами и распашными дверями;
 * - выгороженный санузел с межкомнатной дверью в Квартире №3;
 * - жилая внутренняя отделка Квартиры №3 (оштукатуренные стены с откосами/подоконниками,
 *   светлый потолок, паркет ёлочкой в жилых зонах, плиточный пол санузла и плинтусы).
 */
export function buildResidentialApartments(ctx: BuildingContext) {
  const { b, box, add } = ctx
  if (b.name !== 'residential' || (b.floors ?? 1) < 3) return

  const zMin = b.z - b.d / 2 + 0.21 // 21.21 — внутренняя грань северной стены
  const zMax = b.z + b.d / 2 - 0.21 // 30.79 — внутренняя грань южной стены
  const xEast = b.x + b.w / 2 - 0.21 // -18.21 — внутренняя грань восточной стены
  const wallX = HOME_STAIRWELL_WALL_X // -24.22 — ось стены между подъездом и квартирами
  const wallT = 0.2
  const xAptMin = wallX + wallT / 2 // -24.12 — внутренняя западная грань квартиры

  // Вспомогательная сборка стены вдоль Z с дверным проёмом и стальной дверной коробкой
  const buildWallZWithDoor = (
    x: number,
    y0: number,
    clearH: number,
    zFrom: number,
    zTo: number,
    doorZ: number,
    openingW: number,
    openingH: number,
    thick: number,
    matName: string,
    frameMat: string,
  ) => {
    const gap0 = doorZ - openingW / 2
    const gap1 = doorZ + openingW / 2
    if (gap0 - zFrom > 0.02) {
      box(x, y0 + clearH / 2, (zFrom + gap0) / 2, thick, clearH, gap0 - zFrom, matName, { tile: 1.5 })
    }
    if (zTo - gap1 > 0.02) {
      box(x, y0 + clearH / 2, (gap1 + zTo) / 2, thick, clearH, zTo - gap1, matName, { tile: 1.5 })
    }
    if (clearH - openingH > 0.02) {
      box(x, y0 + openingH + (clearH - openingH) / 2, doorZ, thick, clearH - openingH, openingW, matName, { tile: 1.5 })
    }
    // Дверная коробка, притолока и наличники (декоративные, чтобы не сужать физический проём)
    const jambT = 0.045
    const frameD = thick + 0.04
    box(x, y0 + openingH / 2, gap0 + jambT / 2, frameD, openingH, jambT, frameMat, { solid: false })
    box(x, y0 + openingH / 2, gap1 - jambT / 2, frameD, openingH, jambT, frameMat, { solid: false })
    box(x, y0 + openingH - jambT / 2, doorZ, frameD, jambT, openingW, frameMat, { solid: false })
    // Металлический порожек в створе двери
    box(x, y0 + 0.01, doorZ, thick + 0.02, 0.02, openingW - 0.04, 'metal', { solid: false })
  }

  // ─── 2-й этаж: стена лестничного холла и вход в жилую секцию соседей ───
  const f2Y = FLOOR_H
  const f2ClearH = FLOOR_H - 0.24 // 2.96 м до плиты 3-го этажа
  buildWallZWithDoor(
    wallX,
    f2Y,
    f2ClearH,
    zMin,
    zMax,
    RESIDENTIAL_F2_DOOR.z,
    RESIDENTIAL_F2_DOOR.w + 0.06,
    RESIDENTIAL_F2_DOOR.h + 0.04,
    wallT,
    'limePlaster',
    'paintedSteel',
  )
  add({
    id: RESIDENTIAL_F2_DOOR.id,
    k: 'door',
    x: RESIDENTIAL_F2_DOOR.x,
    y: RESIDENTIAL_F2_DOOR.y,
    z: RESIDENTIAL_F2_DOOR.z,
    ry: RESIDENTIAL_F2_DOOR.ry,
    w: RESIDENTIAL_F2_DOOR.w,
    h: RESIDENTIAL_F2_DOOR.h,
    mode: 'hinge',
    variant: 'apartment',
    aptLabel: 'СЕКЦИЯ 2',
    swing: RESIDENTIAL_F2_DOOR.swing,
    defaultOpen: true,
    name: RESIDENTIAL_F2_DOOR.name,
  })
  // Деревянный настил пола жилой секции 2-го этажа
  box((xAptMin + xEast) / 2, f2Y + 0.006, (zMin + zMax) / 2, xEast - xAptMin - 0.02, 0.012, zMax - zMin - 0.02, 'wood', {
    solid: false,
    tile: 2,
  })

  // ─── 3-й этаж: капитальная стена подъезда и Входная дверь Квартиры №3 ───
  const f3Y = HOME_FLOOR_Y
  const f3ClearH = FLOOR_H // 3.20 м до нижней грани кровельной плиты (y = 9.60)
  buildWallZWithDoor(
    wallX,
    f3Y,
    f3ClearH,
    zMin,
    zMax,
    HOME_APT_DOOR.z,
    HOME_APT_DOOR.w + 0.06,
    HOME_APT_DOOR.h + 0.04,
    wallT,
    'limePlaster',
    'paintedSteel',
  )
  add({
    id: HOME_APT_DOOR.id,
    k: 'door',
    x: HOME_APT_DOOR.x,
    y: HOME_APT_DOOR.y,
    z: HOME_APT_DOOR.z,
    ry: HOME_APT_DOOR.ry,
    w: HOME_APT_DOOR.w,
    h: HOME_APT_DOOR.h,
    mode: 'hinge',
    variant: 'apartment',
    aptLabel: 'КВ. 3',
    swing: HOME_APT_DOOR.swing,
    defaultOpen: false,
    name: HOME_APT_DOOR.name,
  })

  // ─── Внутриквартирные перегородки Санузла Квартиры №3 (северо-запад у стояка) ───
  const bathEastX = -21.96
  const bathSouthZ = HOME_BATH_DOOR.z // 24.06
  const partT = 0.12
  // Глухая восточная перегородка санузла (от северной стены до южной стенки санузла)
  box(bathEastX, f3Y + f3ClearH / 2, (zMin + bathSouthZ + partT / 2) / 2, partT, f3ClearH, bathSouthZ + partT / 2 - zMin, 'limePlaster', {
    tile: 1.5,
  })
  // Южная перегородка санузла с дверным проёмом и деревянной коробкой
  const bGapW = HOME_BATH_DOOR.w + 0.06
  const bGapH = HOME_BATH_DOOR.h + 0.04
  const bGap0 = HOME_BATH_DOOR.x - bGapW / 2
  const bGap1 = HOME_BATH_DOOR.x + bGapW / 2
  const bWallEnd = bathEastX + partT / 2
  if (bGap0 - xAptMin > 0.02) {
    box((xAptMin + bGap0) / 2, f3Y + f3ClearH / 2, bathSouthZ, bGap0 - xAptMin, f3ClearH, partT, 'limePlaster', { tile: 1.5 })
  }
  if (bWallEnd - bGap1 > 0.02) {
    box((bGap1 + bWallEnd) / 2, f3Y + f3ClearH / 2, bathSouthZ, bWallEnd - bGap1, f3ClearH, partT, 'limePlaster', { tile: 1.5 })
  }
  box(HOME_BATH_DOOR.x, f3Y + bGapH + (f3ClearH - bGapH) / 2, bathSouthZ, bGapW, f3ClearH - bGapH, partT, 'limePlaster', { tile: 1.5 })
  box(bGap0 + 0.02, f3Y + bGapH / 2, bathSouthZ, 0.04, bGapH, partT + 0.035, 'wood', { solid: false })
  box(bGap1 - 0.02, f3Y + bGapH / 2, bathSouthZ, 0.04, bGapH, partT + 0.035, 'wood', { solid: false })
  box(HOME_BATH_DOOR.x, f3Y + bGapH - 0.02, bathSouthZ, bGapW, 0.04, partT + 0.035, 'wood', { solid: false })
  box(HOME_BATH_DOOR.x, f3Y + 0.011, bathSouthZ, bGapW - 0.04, 0.022, partT + 0.02, 'metal', { solid: false })

  add({
    id: HOME_BATH_DOOR.id,
    k: 'door',
    x: HOME_BATH_DOOR.x,
    y: HOME_BATH_DOOR.y,
    z: HOME_BATH_DOOR.z,
    ry: HOME_BATH_DOOR.ry,
    w: HOME_BATH_DOOR.w,
    h: HOME_BATH_DOOR.h,
    mode: 'hinge',
    variant: 'interior',
    swing: HOME_BATH_DOOR.swing,
    defaultOpen: false,
    name: HOME_BATH_DOOR.name,
  })

  // ─── Жилая отделка Квартиры №3: полы, потолок, штукатурка наружных стен, подоконники и плинтусы ───
  // 1) Паркет ёлочкой в жилой комнате, спальне, кухне и прихожей + кафельная стяжка в санузле
  const bathClearX = bathEastX + partT / 2
  const bathClearZ = bathSouthZ + partT / 2
  box((bathClearX + xEast) / 2, f3Y + 0.006, (zMin + zMax) / 2, xEast - bathClearX - 0.02, 0.012, zMax - zMin - 0.02, 'parquet', {
    solid: false,
    tile: PARQUET_TILE,
  })
  box((xAptMin + bathClearX) / 2, f3Y + 0.006, (bathClearZ + zMax) / 2, bathClearX - xAptMin, 0.012, zMax - bathClearZ - 0.01, 'parquet', {
    solid: false,
    tile: PARQUET_TILE,
  })
  box(
    (xAptMin + (bathEastX - partT / 2)) / 2,
    f3Y + 0.007,
    (zMin + (bathSouthZ - partT / 2)) / 2,
    bathEastX - partT / 2 - xAptMin - 0.01,
    0.014,
    bathSouthZ - partT / 2 - zMin - 0.01,
    'bathTile',
    { solid: false, tile: 1.2 },
  )

  // 2) Светлый побелённый потолок квартиры и потолочный карниз (закрывает внутренний выступ фасадного пояса)
  box((xAptMin + xEast) / 2, f3Y + f3ClearH - 0.012, (zMin + zMax) / 2, xEast - xAptMin - 0.02, 0.02, zMax - zMin - 0.02, 'limePlaster', {
    solid: false,
    tile: 2,
  })
  const corniceH = 0.22
  const corniceY = f3Y + f3ClearH - 0.21
  box((bathClearX + xEast) / 2, corniceY, zMin + 0.038, xEast - bathClearX, corniceH, 0.076, 'limePlaster', { solid: false })
  box((xAptMin + xEast) / 2, corniceY, zMax - 0.038, xEast - xAptMin, corniceH, 0.076, 'limePlaster', { solid: false })
  box(xEast - 0.038, corniceY, (zMin + zMax) / 2, 0.076, corniceH, zMax - zMin, 'limePlaster', { solid: false })

  // Кафельный фартук и чистая штукатурка внутри санузла (скрывает фасадный пояс на северной стене)
  const bathInX0 = xAptMin
  const bathInX1 = bathEastX - partT / 2
  const bathInZ0 = zMin + 0.056
  const bathInZ1 = bathSouthZ - partT / 2
  const tileH = 1.92
  // Северная стена санузла: кафель внизу + штукатурка вверху + разделительный бордюр
  box((bathInX0 + bathInX1) / 2, f3Y + tileH / 2, bathInZ0, bathInX1 - bathInX0, tileH, 0.024, 'bathTile', {
    solid: false,
    tile: 0.9,
  })
  box(
    (bathInX0 + bathInX1) / 2,
    f3Y + tileH + (f3ClearH - tileH) / 2,
    bathInZ0,
    bathInX1 - bathInX0,
    f3ClearH - tileH,
    0.024,
    'limePlaster',
    { solid: false, tile: 1.4 },
  )
  box((bathInX0 + bathInX1) / 2, f3Y + tileH + 0.012, bathInZ0 + 0.014, bathInX1 - bathInX0, 0.028, 0.012, 'dark', {
    solid: false,
  })
  // Восточная и западная стены санузла: кафельная панель до 1.92 м с бордюром
  box(bathInX1 - 0.01, f3Y + tileH / 2, (bathInZ0 + bathInZ1) / 2, 0.018, tileH, bathInZ1 - bathInZ0, 'bathTile', {
    solid: false,
    tile: 0.9,
  })
  box(bathInX1 - 0.018, f3Y + tileH + 0.012, (bathInZ0 + bathInZ1) / 2, 0.012, 0.028, bathInZ1 - bathInZ0, 'dark', {
    solid: false,
  })
  box(bathInX0 + 0.01, f3Y + tileH / 2, (bathInZ0 + bathInZ1) / 2, 0.018, tileH, bathInZ1 - bathInZ0, 'bathTile', {
    solid: false,
    tile: 0.9,
  })
  box(bathInX0 + 0.018, f3Y + tileH + 0.012, (bathInZ0 + bathInZ1) / 2, 0.012, 0.028, bathInZ1 - bathInZ0, 'dark', {
    solid: false,
  })

  // Панель лестничной площадки («сапожок») со стороны подъезда на 2-м и 3-м этажах
  const dadoH = 1.12
  const addStairDado = (y0: number, doorZ: number, doorGapW: number) => {
    const g0 = doorZ - doorGapW / 2
    const g1 = doorZ + doorGapW / 2
    const faceX = wallX - wallT / 2 - 0.01
    if (g0 - zMin > 0.04) {
      box(faceX, y0 + dadoH / 2, (zMin + g0) / 2, 0.016, dadoH, g0 - zMin, 'castConcrete', { solid: false, tile: 1.4 })
      box(faceX - 0.006, y0 + dadoH + 0.012, (zMin + g0) / 2, 0.012, 0.024, g0 - zMin, 'dark', { solid: false })
    }
    if (zMax - g1 > 0.04) {
      box(faceX, y0 + dadoH / 2, (g1 + zMax) / 2, 0.016, dadoH, zMax - g1, 'castConcrete', { solid: false, tile: 1.4 })
      box(faceX - 0.006, y0 + dadoH + 0.012, (g1 + zMax) / 2, 0.012, 0.024, zMax - g1, 'dark', { solid: false })
    }
  }
  addStairDado(f2Y, RESIDENTIAL_F2_DOOR.z, RESIDENTIAL_F2_DOOR.w + 0.12)
  addStairDado(f3Y, HOME_APT_DOOR.z, HOME_APT_DOOR.w + 0.12)

  // Отделка жилой секции второго этажа: штукатурка поверх бетона с вырезами под четыре окна.
  const f2WinBottom = 1.05
  const f2WinTop = 2.35
  const f2WinW = 1.5
  const f2WallWithWindows = (alongX: boolean, fixed: number, from: number, to: number, centers: number[], inward: number) => {
    let cursor = from
    for (const wc of [...centers].sort((a, b) => a - b)) {
      const a = wc - f2WinW / 2, c = wc + f2WinW / 2
      const panel = (lo: number, hi: number, y: number, h: number) => {
        if (hi - lo < 0.02) return
        box(alongX ? (lo + hi) / 2 : fixed, f2Y + y, alongX ? fixed : (lo + hi) / 2,
          alongX ? hi - lo : 0.018, h, alongX ? 0.018 : hi - lo, 'limePlaster', { solid: false, tile: 1.6 })
      }
      panel(cursor, a, f2ClearH / 2, f2ClearH)
      panel(a, c, f2WinBottom / 2, f2WinBottom)
      panel(a, c, (f2WinTop + f2ClearH) / 2, f2ClearH - f2WinTop)
      box(alongX ? wc : fixed + inward * 0.06, f2Y + f2WinBottom - 0.018, alongX ? fixed + inward * 0.06 : wc,
        alongX ? f2WinW + 0.14 : 0.14, 0.034, alongX ? 0.14 : f2WinW + 0.14, 'wood', { solid: false })
      cursor = c
    }
    if (to - cursor > 0.02) {
      box(alongX ? (cursor + to) / 2 : fixed, f2Y + f2ClearH / 2, alongX ? fixed : (cursor + to) / 2,
        alongX ? to - cursor : 0.018, f2ClearH, alongX ? 0.018 : to - cursor, 'limePlaster', { solid: false, tile: 1.6 })
    }
  }
  f2WallWithWindows(true, zMin + 0.012, xAptMin, xEast, [-20.88], 1)
  f2WallWithWindows(true, zMax - 0.012, xAptMin, xEast, [-21.4], -1)
  f2WallWithWindows(false, xEast - 0.012, zMin, zMax, [23.4, 28.6], -1)
  box((xAptMin + xEast) / 2, f2Y + f2ClearH - 0.015, (zMin + zMax) / 2, xEast - xAptMin - 0.02, 0.024, zMax - zMin - 0.02, 'limePlaster', { solid: false, tile: 2 })
  const f2BaseY = f2Y + 0.055
  box((xAptMin + xEast) / 2, f2BaseY, zMin + 0.028, xEast - xAptMin, 0.09, 0.024, 'wood', { solid: false })
  box((xAptMin + xEast) / 2, f2BaseY, zMax - 0.028, xEast - xAptMin, 0.09, 0.024, 'wood', { solid: false })
  box(xEast - 0.028, f2BaseY, (zMin + zMax) / 2, 0.024, 0.09, zMax - zMin, 'wood', { solid: false })

  // 3) Внутренняя тёплая штукатурка трёх наружных стен квартиры с вырезами под окна + деревянные подоконники
  const winBottom = 1.05
  const winTop = 2.35
  const winW = 1.5
  const lineWallWithWindows = (alongX: boolean, fixed: number, from: number, to: number, winCenters: number[], sillInward: number) => {
    let cur = from
    for (const wc of [...winCenters].sort((a, c) => a - c)) {
      const w0 = wc - winW / 2
      const w1 = wc + winW / 2
      if (w0 - cur > 0.02) {
        box(
          alongX ? (cur + w0) / 2 : fixed,
          f3Y + f3ClearH / 2,
          alongX ? fixed : (cur + w0) / 2,
          alongX ? w0 - cur : 0.016,
          f3ClearH,
          alongX ? 0.016 : w0 - cur,
          'limePlaster',
          { solid: false, tile: 1.6 },
        )
      }
      box(
        alongX ? wc : fixed,
        f3Y + winBottom / 2,
        alongX ? fixed : wc,
        alongX ? winW : 0.016,
        winBottom,
        alongX ? 0.016 : winW,
        'limePlaster',
        { solid: false, tile: 1.6 },
      )
      box(
        alongX ? wc : fixed,
        f3Y + (winTop + f3ClearH) / 2,
        alongX ? fixed : wc,
        alongX ? winW : 0.016,
        f3ClearH - winTop,
        alongX ? 0.016 : winW,
        'limePlaster',
        { solid: false, tile: 1.6 },
      )
      // Деревянный подоконник
      box(
        alongX ? wc : fixed + sillInward * 0.06,
        f3Y + winBottom - 0.018,
        alongX ? fixed + sillInward * 0.06 : wc,
        alongX ? winW + 0.14 : 0.14,
        0.034,
        alongX ? 0.14 : winW + 0.14,
        'wood',
        { solid: false },
      )
      cur = w1
    }
    if (to - cur > 0.02) {
      box(
        alongX ? (cur + to) / 2 : fixed,
        f3Y + f3ClearH / 2,
        alongX ? fixed : (cur + to) / 2,
        alongX ? to - cur : 0.016,
        f3ClearH,
        alongX ? 0.016 : to - cur,
        'limePlaster',
        { solid: false, tile: 1.6 },
      )
    }
  }

  // Северная наружная стена внутри квартиры (окно на x = -20.88)
  lineWallWithWindows(true, zMin + 0.012, xAptMin, xEast, [-20.88], 1)
  // Южная наружная стена внутри квартиры (окно на x = -21.40)
  lineWallWithWindows(true, zMax - 0.012, xAptMin, xEast, [-21.4], -1)
  // Восточная наружная стена внутри квартиры (окна на z = 23.4 и z = 28.6)
  lineWallWithWindows(false, xEast - 0.012, zMin, zMax, [23.4, 28.6], -1)

  // 4) Деревянные напольные плинтусы по контуру квартиры (с разрывом на входную дверь и дверь санузла)
  const baseH = 0.09
  const baseY = f3Y + baseH / 2 + 0.01
  box((bathClearX + xEast) / 2, baseY, zMin + 0.028, xEast - bathClearX, baseH, 0.022, 'wood', { solid: false })
  box((xAptMin + xEast) / 2, baseY, zMax - 0.028, xEast - xAptMin, baseH, 0.022, 'wood', { solid: false })
  box(xEast - 0.028, baseY, (zMin + zMax) / 2, 0.022, baseH, zMax - zMin, 'wood', { solid: false })
  // Вдоль западной стены квартиры от перегородки санузла до дверного проёма прихожей
  const aptDoorGap0 = HOME_APT_DOOR.z - (HOME_APT_DOOR.w + 0.06) / 2
  box(xAptMin + 0.012, baseY, (bathClearZ + aptDoorGap0) / 2, 0.022, baseH, aptDoorGap0 - bathClearZ, 'wood', { solid: false })
  // Вдоль перегородки санузла со стороны комнаты
  box(bathClearX + 0.01, baseY, (zMin + bathClearZ) / 2, 0.022, baseH, bathClearZ - zMin, 'wood', { solid: false })
}
