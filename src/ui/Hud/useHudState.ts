import * as THREE from 'three'
import { useEffect, useRef, useState } from 'react'
import { engine } from '../../engine/engine'
import { X } from '../../engine/ctx'
import { isDriving } from '../../engine/vehicles'
import { siteAt } from '../../engine/terrain'
import { MAX_AIR } from '../../engine/water/config'
import { damageBearing } from './damage-direction'
import { FISTS, WEAPONS } from '../../game/data'
import { bus, carryMax, weightOf } from '../../game/logic'
import { derived } from '../../game/rules'
import { worldPaused } from '../../game/session'
import { useGame } from '../../game/store'

const hurtForward = new THREE.Vector3()

export function useHudState() {
  // Селекторы вместо подписки на всё хранилище: HUD не перерендеривается на каждое обновление pose/radar
  const character = useGame((s) => s.character)
  const equippedWeapon = useGame((s) => s.equipped.weapon)
  const inventory = useGame((s) => s.inventory)
  const mags = useGame((s) => s.mags)
  const condMap = useGame((s) => s.cond)
  const quests = useGame((s) => s.quests)
  const pose = useGame((s) => s.pose)
  const time = useGame((s) => s.time)
  const money = useGame((s) => s.money)
  const notes = useGame((s) => s.notes)
  const settings = useGame((s) => s.settings)
  const fps = useGame((s) => s.fps)
  const threat = useGame((s) => s.threat)
  const hp = useGame((s) => s.hp)
  const rad = useGame((s) => s.rad)
  const tactical = useGame((s) => s.tactical)
  const aiming = useGame((s) => s.aiming)
  const ap = useGame((s) => s.ap)
  const aimPart = useGame((s) => s.aimPart)
  const bleeding = useGame((s) => s.bleeding)
  const infection = useGame((s) => s.infection)
  const hunger = useGame((s) => s.hunger)
  const thirst = useGame((s) => s.thirst)
  const stamina = useGame((s) => s.stamina)
  const quick = useGame((s) => s.quick)
  const intro = useGame((s) => s.intro)
  const uiPaused = useGame(worldPaused)
  const hudMsg = useGame((s) => s.hudMsg)
  const target = useGame((s) => s.target)
  const interactPrompt = useGame((s) => s.interactPrompt)
  const holdPrompt = useGame((s) => s.holdPrompt)
  const flags = useGame((s) => s.flags)
  const [nearEvent, setNearEvent] = useState(engine.events.near)
  useEffect(() => {
    const i = setInterval(() => setNearEvent(engine.events.near), 700)
    return () => clearInterval(i)
  }, [])
  const d = derived(character)
  const w = WEAPONS[equippedWeapon] ?? FISTS
  const reserve = w.ammo ? (inventory[w.ammo] ?? 0) : 0
  const mag = mags[w.id] ?? w.mag
  const cond = condMap[w.id] ?? 100
  const [hurt, setHurt] = useState(0)
  const [hurtDirection, setHurtDirection] = useState<{ angle: number; id: number } | null>(null)
  const [hit, setHit] = useState<{ id: number; kill: boolean; crit: boolean; damage: number } | null>(null)
  const hitSequence = useRef(0)
  useEffect(() => {
    const a = bus.on('hurt', (from?: THREE.Vector3) => {
      setHurt((h) => h + 1)
      if (!from) {
        setHurtDirection(null)
        return
      }
      X.camera.getWorldDirection(hurtForward)
      const angle = damageBearing(from, X.camera.position, hurtForward)
      setHurtDirection((prev) => (angle === null ? null : { angle, id: (prev?.id ?? 0) + 1 }))
    })
    let hitTimer: ReturnType<typeof setTimeout> | undefined
    const b = bus.on('hitmarker', (kill: boolean, crit = false, damage = 0) => {
      const id = ++hitSequence.current
      setHit({ id, kill, crit, damage: Number.isFinite(damage) ? Math.max(0, damage) : 0 })
      if (hitTimer) clearTimeout(hitTimer)
      hitTimer = setTimeout(() => setHit((current) => (current?.id === id ? null : current)), 650)
    })
    return () => {
      a()
      b()
      if (hitTimer) clearTimeout(hitTimer)
    }
  }, [])
  const quest = Object.entries(quests).filter(([, q]) => q.status === 'active')
  // В авторской сцене мест открытого мира нет, даже если координаты совпали.
  const site = engine.sceneRuntime ? null : siteAt(pose.x, pose.z)
  const near = site && Math.hypot(pose.x - site.x, pose.z - site.z) < site.r + 25
  const wr = weightOf() / carryMax()
  const spreadPx = aiming ? 2 : 8
  return {
    driving: isDriving(),
    swimming: X.player?.swimming ?? false,
    air: X.player?.air ?? MAX_AIR,
    character,
    equippedWeapon,
    inventory,
    mags,
    condMap,
    quests,
    pose,
    time,
    money,
    notes,
    settings,
    fps,
    threat,
    hp,
    rad,
    tactical,
    aiming,
    ap,
    aimPart,
    bleeding,
    infection,
    hunger,
    thirst,
    stamina,
    quick,
    intro,
    uiPaused,
    hudMsg,
    target,
    interactPrompt,
    holdPrompt,
    flags,
    nearEvent,
    setNearEvent,
    d,
    w,
    reserve,
    mag,
    cond,
    hurt,
    setHurt,
    hurtDirection,
    hit,
    setHit,
    quest,
    site,
    near,
    wr,
    spreadPx,
  }
}
export type HudViewState = ReturnType<typeof useHudState>

/** Компаратор для memo: сравниваем только те поля ctx, которые реально
 * использует компонент. Остальные (pose/radar/hp…) меняются 10–20 Гц и не
 * должны вызывать перерисовку статичных панелей. */
export const hudPropsEqual =
  (keys: readonly string[]) =>
  (a: { ctx: HudViewState }, b: { ctx: HudViewState }): boolean => {
    for (const k of keys) if (!Object.is((a.ctx as any)[k], (b.ctx as any)[k])) return false
    return true
  }
