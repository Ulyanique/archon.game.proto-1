import { memo, useEffect, useRef, useState, type CSSProperties, type TouchEvent } from 'react'
import { audio } from '../../engine/audio'
import { X } from '../../engine/ctx'
import { engine } from '../../engine/engine'
import { cycleWeapon, releaseHeld, reload, setTactical, throwGrenade, tryGrab } from '../../engine/player'
import { bind, Input, resetTouchInput } from '../../engine/player/input'
import { isBoating, isDriving, toggleMooring, toggleVehicleCamera, toggleVehicleLights } from '../../engine/vehicles'
import { currentBoat } from '../../engine/vehicles/boat/runtime'
import { currentBuggy } from '../../engine/vehicles/buggy/runtime'
import { FISTS, WEAPONS } from '../../game/data'
import { worldPaused } from '../../game/session'
import { G, useGame, type GameState } from '../../game/store'

type AimPart = GameState['aimPart']

let touchDetected = false

export const isTouchDevice = () =>
  touchDetected ||
  (typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0))

const AIM_PARTS: readonly AimPart[] = ['head', 'torso', 'arms', 'legs']
const AIM_PART_LABEL: Record<AimPart, string> = {
  head: 'Голова',
  torso: 'Торс',
  arms: 'Руки',
  legs: 'Ноги',
}

const STICK_RADIUS = 44

const pillBase: CSSProperties = {
  minHeight: 34,
  padding: '5px 10px',
  borderRadius: 8,
  fontSize: 11,
  lineHeight: 1.1,
  letterSpacing: '0.03em',
  touchAction: 'none',
  userSelect: 'none',
}

const activeStyle: CSSProperties = {
  borderColor: 'rgba(251, 191, 36, 0.9)',
  background: 'rgba(180, 83, 9, 0.55)',
  color: '#fef3c7',
}

function cleanPrompt(raw: string | null): string {
  if (!raw) return 'Действие'
  const stripped = raw.replace(/^\[[^\]]+\]\s*/, '').trim()
  return stripped.length > 22 ? stripped.slice(0, 21) + '…' : stripped || 'Действие'
}

let lastTouchTapAt = 0

function tapProps(action: () => void) {
  return {
    onTouchStart: (e: TouchEvent<HTMLButtonElement>) => {
      lastTouchTapAt = Date.now()
      e.stopPropagation()
      action()
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation()
      if (Date.now() - lastTouchTapAt < 500) return
      action()
    },
  }
}

export const TouchControls = memo(function TouchControls() {
  const [touchReady, setTouchReady] = useState(() => isTouchDevice())
  const rawVisible = useGame(
    (s) => s.screen === 'game' && !worldPaused(s) && !s.gameOver && !s.intro,
  )
  const visible = (touchReady || isTouchDevice()) && rawVisible

  useEffect(() => {
    if (touchReady) return
    const onFirstTouch = () => {
      touchDetected = true
      setTouchReady(true)
    }
    window.addEventListener('touchstart', onFirstTouch, { passive: true })
    return () => window.removeEventListener('touchstart', onFirstTouch)
  }, [touchReady])
  const driving = useGame(() => isDriving())
  const boating = useGame(() => isBoating())
  const swimming = useGame(() => X.player?.swimming ?? false)
  const tactical = useGame((s) => s.tactical)
  const aimPart = useGame((s) => s.aimPart)
  const aiming = useGame((s) => s.aiming)
  const interactPrompt = useGame((s) => s.interactPrompt)
  const holdPrompt = useGame((s) => s.holdPrompt)
  const equippedWeapon = useGame((s) => s.equipped.weapon)
  const mag = useGame((s) => {
    const w = WEAPONS[s.equipped.weapon] ?? FISTS
    return s.mags[w.id] ?? w.mag
  })
  const grenades = useGame((s) => s.inventory.g_frag ?? 0)

  const [thumb, setThumb] = useState({ x: 0, y: 0 })
  const [sprintLock, setSprintLock] = useState(false)
  const [crouchLock, setCrouchLock] = useState(false)
  const [aimLock, setAimLock] = useState(false)
  const [, bumpUi] = useState(0)

  const stickRef = useRef<{ id: number; x0: number; y0: number } | null>(null)
  const lookRef = useRef<{ id: number; x0: number; y0: number } | null>(null)
  const fireRef = useRef<{ id: number; x0: number; y0: number } | null>(null)

  // Полный сброс виртуальных осей и зажатых клавиш при открытии любого окна, паузы или смене режима
  useEffect(() => {
    if (!visible) {
      stickRef.current = null
      lookRef.current = null
      fireRef.current = null
      setThumb({ x: 0, y: 0 })
      Input.keys.delete(bind('jump'))
      resetTouchInput()
    }
  }, [visible])

  useEffect(() => {
    stickRef.current = null
    fireRef.current = null
    setThumb({ x: 0, y: 0 })
    setSprintLock(false)
    setCrouchLock(false)
    setAimLock(false)
    Input.keys.delete(bind('jump'))
    resetTouchInput()
  }, [driving, boating])

  useEffect(
    () => () => {
      Input.keys.delete(bind('jump'))
      resetTouchInput()
    },
    [],
  )

  if (!visible) return null

  const weapon = WEAPONS[equippedWeapon] ?? FISTS
  const needsReload = weapon.mag > 0 && (mag <= 0 || !!X.player?.jam)
  const canReload = weapon.mag > 0 && (mag < weapon.mag || !!X.player?.jam)
  const flashOn = !!X.player?.flash
  const crouchActive = crouchLock || !!X.player?.crouch
  const aimActive = aimLock || aiming
  const sprintActive = sprintLock || Input.touch.sprint
  const headlightsOn = !!currentBuggy()?.headlights
  const mooredOn = !!currentBoat()?.moored

  const openPause = () => {
    useGame.setState({ paused: true })
    engine.unlock()
  }

  const updateStick = (dxRaw: number, dyRaw: number, allowAutoSprint: boolean) => {
    const dist = Math.hypot(dxRaw, dyRaw)
    const scale = dist > STICK_RADIUS ? STICK_RADIUS / dist : 1
    const dx = dxRaw * scale
    const dy = dyRaw * scale
    setThumb({ x: dx, y: dy })
    Input.touch.mx = dx / STICK_RADIUS
    Input.touch.mz = dy / STICK_RADIUS
    if (allowAutoSprint) {
      Input.touch.sprint = sprintLock || dy / STICK_RADIUS < -0.82
    }
  }

  const releaseStick = () => {
    stickRef.current = null
    setThumb({ x: 0, y: 0 })
    Input.touch.mx = 0
    Input.touch.mz = 0
    Input.touch.sprint = sprintLock
  }

  const setJumpHeld = (held: boolean) => {
    const jumpCode = bind('jump')
    Input.touch.jump = held
    if (held) Input.keys.add(jumpCode)
    else Input.keys.delete(jumpCode)
  }

  const startFire = () => {
    Input.touch.fire = true
    if (X.player?.held) releaseHeld(true)
    else engine.fireQueued = 0.2
  }

  const stopFire = () => {
    fireRef.current = null
    Input.touch.fire = false
  }

  return (
    <div
      className="touch-controls"
      data-testid="touch-controls"
      data-mode={driving ? (boating ? 'boat' : 'buggy') : 'foot'}
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 20,
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
      }}
    >
      {/* Верхняя центральная панель под компасом: пауза и быстрые вкладки (не перекрывает уведомления слева и миникарту справа) */}
      <div
        data-testid="touch-tabs"
        style={{
          position: 'absolute',
          left: '50%',
          top: 'calc(30px + env(safe-area-inset-top, 0px))',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: 5,
          pointerEvents: 'auto',
          whiteSpace: 'nowrap',
        }}
      >
        <button type="button" className="btn" aria-label="Пауза" style={pillBase} {...tapProps(openPause)}>
          Пауза
        </button>
        {!driving && (
          <>
            <button
              type="button"
              className="btn"
              aria-label="Открыть инвентарь"
              style={pillBase}
              {...tapProps(() => engine.openTab('inventory'))}
            >
              Сумка
            </button>
            <button
              type="button"
              className="btn"
              aria-label="Открыть персонажа"
              style={pillBase}
              {...tapProps(() => engine.openTab('character'))}
            >
              Герой
            </button>
          </>
        )}
        <button
          type="button"
          className="btn"
          aria-label="Открыть карту"
          style={pillBase}
          {...tapProps(() => engine.openTab('map'))}
        >
          Карта
        </button>
        {!driving && (
          <button
            type="button"
            className="btn"
            aria-label="Открыть задания"
            style={pillBase}
            {...tapProps(() => engine.openTab('quests'))}
          >
            Дела
          </button>
        )}
      </div>

      {/* Правая зона свайп-обзора камеры */}
      <div
        data-testid="touch-look"
        style={{
          position: 'absolute',
          right: 0,
          top: 52,
          bottom: 96,
          width: '56%',
          pointerEvents: 'auto',
          touchAction: 'none',
        }}
        onTouchStart={(e) => {
          const t = e.changedTouches[0]
          if (!t) return
          lookRef.current = { id: t.identifier, x0: t.clientX, y0: t.clientY }
        }}
        onTouchMove={(e) => {
          const l = lookRef.current
          if (!l) return
          for (const t of Array.from(e.changedTouches)) {
            if (t.identifier !== l.id) continue
            const dx = t.clientX - l.x0
            const dy = t.clientY - l.y0
            l.x0 = t.clientX
            l.y0 = t.clientY
            Input.dx += dx * 2.1
            Input.dy += dy * 2.1
          }
        }}
        onTouchEnd={(e) => {
          const l = lookRef.current
          if (!l) return
          for (const t of Array.from(e.changedTouches)) {
            if (t.identifier === l.id) lookRef.current = null
          }
        }}
        onTouchCancel={() => {
          lookRef.current = null
        }}
      />

      {!driving ? (
        <>
          {/* Левая нижняя зона: стойка, фонарь и виртуальный стик движения */}
          <div
            data-testid="touch-move"
            style={{
              position: 'absolute',
              left: 'calc(14px + env(safe-area-inset-left, 0px))',
              bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              pointerEvents: 'auto',
            }}
          >
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn"
                aria-label="Бег"
                aria-pressed={sprintActive}
                style={{ ...pillBase, ...(sprintActive ? activeStyle : undefined) }}
                {...tapProps(() => {
                  const next = !sprintLock
                  setSprintLock(next)
                  Input.touch.sprint = next
                })}
              >
                Бег
              </button>
              {!swimming && (
                <button
                  type="button"
                  className="btn"
                  aria-label="Присед"
                  aria-pressed={crouchActive}
                  style={{ ...pillBase, ...(crouchActive ? activeStyle : undefined) }}
                  {...tapProps(() => {
                    const next = !crouchActive
                    setCrouchLock(next)
                    Input.touch.crouch = next
                    if (next) {
                      setSprintLock(false)
                      Input.touch.sprint = false
                    }
                  })}
                >
                  Присед
                </button>
              )}
              <button
                type="button"
                className="btn"
                aria-label="Фонарь"
                aria-pressed={flashOn}
                style={{ ...pillBase, ...(flashOn ? activeStyle : undefined) }}
                {...tapProps(() => {
                  if (!X.player) return
                  X.player.flash = !X.player.flash
                  audio.sfx('click')
                  bumpUi((n) => n + 1)
                })}
              >
                Фонарь
              </button>
            </div>

            <div
              data-testid="touch-stick"
              aria-label="Стик движения"
              style={{
                position: 'relative',
                width: 116,
                height: 116,
                borderRadius: '50%',
                border: '2px solid rgba(255,255,255,0.28)',
                background: 'rgba(15,18,22,0.42)',
                touchAction: 'none',
              }}
              onTouchStart={(e) => {
                e.stopPropagation()
                const t = e.changedTouches[0]
                if (!t) return
                stickRef.current = { id: t.identifier, x0: t.clientX, y0: t.clientY }
                updateStick(0, 0, true)
              }}
              onTouchMove={(e) => {
                e.stopPropagation()
                const s = stickRef.current
                if (!s) return
                for (const t of Array.from(e.changedTouches)) {
                  if (t.identifier !== s.id) continue
                  updateStick(t.clientX - s.x0, t.clientY - s.y0, true)
                }
              }}
              onTouchEnd={(e) => {
                const s = stickRef.current
                if (!s) return
                for (const t of Array.from(e.changedTouches)) {
                  if (t.identifier === s.id) releaseStick()
                }
              }}
              onTouchCancel={releaseStick}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: 42,
                  height: 42,
                  marginLeft: -21,
                  marginTop: -21,
                  borderRadius: '50%',
                  background: sprintActive ? 'rgba(251, 191, 36, 0.55)' : 'rgba(231, 229, 228, 0.35)',
                  border: '1.5px solid rgba(255,255,255,0.55)',
                  transform: `translate(${thumb.x}px, ${thumb.y}px)`,
                  pointerEvents: 'none',
                }}
              />
            </div>
          </div>

          {/* Правая нижняя боевая и контекстная группа */}
          <div
            data-testid="touch-actions"
            style={{
              position: 'absolute',
              right: 'calc(14px + env(safe-area-inset-right, 0px))',
              bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: 6,
              pointerEvents: 'auto',
            }}
          >
            {/* Контекстное взаимодействие и перенос предметов */}
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button
                type="button"
                className="btn"
                aria-label="Схватить или отпустить предмет"
                style={{ ...pillBase, ...(holdPrompt ? activeStyle : undefined) }}
                {...tapProps(() => {
                  tryGrab()
                  bumpUi((n) => n + 1)
                })}
              >
                {X.player?.held ? 'Бросить' : 'Хват'}
              </button>
              <button
                type="button"
                className={interactPrompt ? 'btn good' : 'btn'}
                aria-label="Взаимодействие"
                style={{
                  ...pillBase,
                  ...(interactPrompt ? activeStyle : undefined),
                }}
                {...tapProps(() => {
                  engine.useAction()
                  bumpUi((n) => n + 1)
                })}
              >
                {interactPrompt ? `E · ${cleanPrompt(interactPrompt)}` : 'E'}
              </button>
            </div>

            {/* Тактика, зона прицеливания, граната и смена оружия */}
            {!swimming && (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {tactical && (
                  <button
                    type="button"
                    className="btn"
                    aria-label="Зона прицеливания"
                    style={{ ...pillBase, ...activeStyle }}
                    {...tapProps(() => {
                      const next = AIM_PARTS[(AIM_PARTS.indexOf(G().aimPart) + 1) % AIM_PARTS.length]
                      useGame.setState({ aimPart: next })
                    })}
                  >
                    Цель: {AIM_PART_LABEL[aimPart]}
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  aria-label="Тактический режим"
                  aria-pressed={tactical}
                  style={{ ...pillBase, ...(tactical ? activeStyle : undefined) }}
                  {...tapProps(() => setTactical(!G().tactical))}
                >
                  Тактика
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Бросить гранату"
                  disabled={grenades <= 0}
                  style={{ ...pillBase, opacity: grenades > 0 ? 0.92 : 0.45 }}
                  {...tapProps(() => throwGrenade())}
                >
                  Гран ×{grenades}
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Сменить оружие"
                  style={pillBase}
                  {...tapProps(() => cycleWeapon(1))}
                >
                  Смена
                </button>
              </div>
            )}

            {/* Основной боевой ряд: перезарядка, прицел, прыжок/всплытие и огонь */}
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {!swimming && weapon.mag > 0 && (
                <button
                  type="button"
                  className="btn"
                  aria-label="Перезарядка"
                  disabled={!canReload}
                  style={{
                    ...pillBase,
                    minHeight: 42,
                    borderRadius: 999,
                    padding: '8px 12px',
                    opacity: canReload ? 0.95 : 0.5,
                    ...(needsReload
                      ? {
                          borderColor: 'rgba(248, 113, 113, 0.9)',
                          background: 'rgba(153, 27, 27, 0.55)',
                          color: '#fee2e2',
                        }
                      : undefined),
                  }}
                  {...tapProps(() => reload())}
                >
                  {X.player?.jam ? 'Клин · R' : 'Перезар.'}
                </button>
              )}
              {!swimming && (
                <button
                  type="button"
                  className="btn"
                  aria-label="Прицел"
                  aria-pressed={aimActive}
                  style={{
                    ...pillBase,
                    minHeight: 44,
                    borderRadius: 999,
                    padding: '10px 14px',
                    ...(aimActive ? activeStyle : undefined),
                  }}
                  {...tapProps(() => {
                    const next = !aimLock
                    setAimLock(next)
                    Input.touch.aim = next
                    if (next) {
                      setSprintLock(false)
                      Input.touch.sprint = false
                    }
                  })}
                >
                  Прицел
                </button>
              )}
              <button
                type="button"
                className="btn"
                aria-label={swimming ? 'Всплыть' : 'Прыжок'}
                style={{ ...pillBase, minHeight: 46, borderRadius: 999, padding: '10px 14px' }}
                onTouchStart={(e) => {
                  e.stopPropagation()
                  setJumpHeld(true)
                }}
                onTouchEnd={() => setJumpHeld(false)}
                onTouchCancel={() => setJumpHeld(false)}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') return
                  e.stopPropagation()
                  setJumpHeld(true)
                }}
                onPointerUp={(e) => {
                  if (e.pointerType === 'touch') return
                  setJumpHeld(false)
                }}
                onPointerCancel={() => setJumpHeld(false)}
              >
                {swimming ? 'Вверх' : 'Прыжок'}
              </button>
              {!swimming && (
                <button
                  type="button"
                  className="btn good"
                  aria-label="Огонь"
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: '50%',
                    fontSize: 12,
                    fontWeight: 700,
                    opacity: 0.95,
                    touchAction: 'none',
                    userSelect: 'none',
                  }}
                  onTouchStart={(e) => {
                    e.stopPropagation()
                    const t = e.changedTouches[0]
                    if (t) fireRef.current = { id: t.identifier, x0: t.clientX, y0: t.clientY }
                    startFire()
                  }}
                  onTouchMove={(e) => {
                    const f = fireRef.current
                    if (!f) return
                    for (const t of Array.from(e.changedTouches)) {
                      if (t.identifier !== f.id) continue
                      Input.dx += (t.clientX - f.x0) * 1.8
                      Input.dy += (t.clientY - f.y0) * 1.8
                      f.x0 = t.clientX
                      f.y0 = t.clientY
                    }
                  }}
                  onTouchEnd={stopFire}
                  onTouchCancel={stopFire}
                  onPointerDown={(e) => {
                    if (e.pointerType === 'touch') return
                    e.stopPropagation()
                    startFire()
                  }}
                  onPointerUp={(e) => {
                    if (e.pointerType === 'touch') return
                    stopFire()
                  }}
                  onPointerCancel={stopFire}
                >
                  Огонь
                </button>
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Контекстный режим транспорта (багги / моторный катер): руль слева, педали и тумблеры справа */}
          <div
            data-testid="touch-vehicle-steer"
            style={{
              position: 'absolute',
              left: 'calc(14px + env(safe-area-inset-left, 0px))',
              bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              pointerEvents: 'auto',
            }}
          >
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn"
                aria-label="Руль влево"
                style={{ ...pillBase, minWidth: 58, minHeight: 44, fontSize: 11 }}
                onTouchStart={(e) => {
                  e.stopPropagation()
                  Input.touch.mx = -1
                }}
                onTouchEnd={() => {
                  Input.touch.mx = 0
                }}
                onTouchCancel={() => {
                  Input.touch.mx = 0
                }}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') return
                  Input.touch.mx = -1
                }}
                onPointerUp={(e) => {
                  if (e.pointerType === 'touch') return
                  Input.touch.mx = 0
                }}
              >
                Влево
              </button>
              <button
                type="button"
                className="btn"
                aria-label="Руль вправо"
                style={{ ...pillBase, minWidth: 58, minHeight: 44, fontSize: 11 }}
                onTouchStart={(e) => {
                  e.stopPropagation()
                  Input.touch.mx = 1
                }}
                onTouchEnd={() => {
                  Input.touch.mx = 0
                }}
                onTouchCancel={() => {
                  Input.touch.mx = 0
                }}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') return
                  Input.touch.mx = 1
                }}
                onPointerUp={(e) => {
                  if (e.pointerType === 'touch') return
                  Input.touch.mx = 0
                }}
              >
                Вправо
              </button>
            </div>

            <div
              data-testid="touch-stick"
              aria-label="Штурвал транспорта"
              style={{
                position: 'relative',
                width: 116,
                height: 84,
                borderRadius: 20,
                border: '2px solid rgba(255,255,255,0.28)',
                background: 'rgba(15,18,22,0.42)',
                touchAction: 'none',
              }}
              onTouchStart={(e) => {
                e.stopPropagation()
                const t = e.changedTouches[0]
                if (!t) return
                stickRef.current = { id: t.identifier, x0: t.clientX, y0: t.clientY }
                updateStick(0, 0, false)
              }}
              onTouchMove={(e) => {
                e.stopPropagation()
                const s = stickRef.current
                if (!s) return
                for (const t of Array.from(e.changedTouches)) {
                  if (t.identifier !== s.id) continue
                  updateStick(t.clientX - s.x0, t.clientY - s.y0, false)
                }
              }}
              onTouchEnd={releaseStick}
              onTouchCancel={releaseStick}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: 38,
                  height: 38,
                  marginLeft: -19,
                  marginTop: -19,
                  borderRadius: '50%',
                  background: 'rgba(251, 191, 36, 0.5)',
                  border: '1.5px solid rgba(255,255,255,0.55)',
                  transform: `translate(${thumb.x}px, ${Math.max(-20, Math.min(20, thumb.y))}px)`,
                  pointerEvents: 'none',
                }}
              />
            </div>
          </div>

          <div
            data-testid="touch-vehicle-pedals"
            style={{
              position: 'absolute',
              right: 'calc(14px + env(safe-area-inset-right, 0px))',
              bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: 8,
              pointerEvents: 'auto',
            }}
          >
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn"
                aria-label="Сменить камеру транспорта"
                style={pillBase}
                {...tapProps(() => {
                  toggleVehicleCamera()
                  bumpUi((n) => n + 1)
                })}
              >
                Камера
              </button>
              {!boating ? (
                <button
                  type="button"
                  className="btn"
                  aria-label="Фары багги"
                  aria-pressed={headlightsOn}
                  style={{ ...pillBase, ...(headlightsOn ? activeStyle : undefined) }}
                  {...tapProps(() => {
                    if (toggleVehicleLights()) audio.sfx('click')
                    bumpUi((n) => n + 1)
                  })}
                >
                  Фары
                </button>
              ) : (
                <button
                  type="button"
                  className="btn"
                  aria-label="Швартов катера"
                  aria-pressed={mooredOn}
                  style={{ ...pillBase, ...(mooredOn ? activeStyle : undefined) }}
                  {...tapProps(() => {
                    toggleMooring()
                    bumpUi((n) => n + 1)
                  })}
                >
                  Швартов
                </button>
              )}
              <button
                type="button"
                className="btn"
                aria-label="Выйти из транспорта"
                style={pillBase}
                {...tapProps(() => {
                  engine.useAction()
                  bumpUi((n) => n + 1)
                })}
              >
                Выйти
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
              <button
                type="button"
                className="btn"
                aria-label={boating ? 'Реверс' : 'Задний ход'}
                style={{ ...pillBase, minWidth: 64, minHeight: 50, borderRadius: 12 }}
                onTouchStart={(e) => {
                  e.stopPropagation()
                  Input.touch.mz = 1
                }}
                onTouchEnd={() => {
                  Input.touch.mz = 0
                }}
                onTouchCancel={() => {
                  Input.touch.mz = 0
                }}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') return
                  Input.touch.mz = 1
                }}
                onPointerUp={(e) => {
                  if (e.pointerType === 'touch') return
                  Input.touch.mz = 0
                }}
              >
                {boating ? 'Реверс' : 'Назад'}
              </button>
              {!boating && (
                <button
                  type="button"
                  className="btn"
                  aria-label="Ручной тормоз"
                  style={{ ...pillBase, minWidth: 68, minHeight: 50, borderRadius: 12 }}
                  onTouchStart={(e) => {
                    e.stopPropagation()
                    setJumpHeld(true)
                  }}
                  onTouchEnd={() => setJumpHeld(false)}
                  onTouchCancel={() => setJumpHeld(false)}
                  onPointerDown={(e) => {
                    if (e.pointerType === 'touch') return
                    setJumpHeld(true)
                  }}
                  onPointerUp={(e) => {
                    if (e.pointerType === 'touch') return
                    setJumpHeld(false)
                  }}
                >
                  Тормоз
                </button>
              )}
              <button
                type="button"
                className="btn good"
                aria-label={boating ? 'Полный ход' : 'Газ'}
                style={{
                  minWidth: 74,
                  minHeight: 66,
                  borderRadius: 14,
                  fontSize: 13,
                  fontWeight: 700,
                  touchAction: 'none',
                  userSelect: 'none',
                }}
                onTouchStart={(e) => {
                  e.stopPropagation()
                  Input.touch.mz = -1
                }}
                onTouchEnd={() => {
                  Input.touch.mz = 0
                }}
                onTouchCancel={() => {
                  Input.touch.mz = 0
                }}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') return
                  Input.touch.mz = -1
                }}
                onPointerUp={(e) => {
                  if (e.pointerType === 'touch') return
                  Input.touch.mz = 0
                }}
              >
                {boating ? 'Ход' : 'Газ'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
})
