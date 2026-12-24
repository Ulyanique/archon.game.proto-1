import { G } from '../../game/store'
import type { StormBearing } from '../audio/ambience/storm-roar'
import { X } from '../ctx'
import { DAY_SECONDS } from '../engine-config'
import { noise2, smooth } from '../noise'
import { heightAt } from '../terrain'
import { mineSectionAt } from '../subsurface/layout'
import { StormCaches } from './caches'
import { activeFront, forecast, frontStrength, sideOf, type StormFront, type StormPhase } from './front'
import { findShelter, LEAK } from './shelter'
import { calmWeather, stormCover, useStorm, weather, type Shelter } from './state'
import { clearStormView, stormView } from './view'
import { StormWall } from './wall'

const HOUR_SECONDS = DAY_SECONDS / 24
/** За сколько секунд до прихода предупреждает радио. */
const WARNING = 260

/** Буря открытого мира: считает силу у игрока, предупреждает, рисует стену и оставляет тайники. */
export class StormRuntime {
  front: StormFront | null = null
  private wall: StormWall | null = null
  private readonly caches = new StormCaches()
  private shelter: Shelter = 'open'
  private checkIn = 0
  private warned = -1
  private phase: StormPhase = 'none'
  /** Доля мглы, которую видно: под землёй её нет. Меньше нуля — ещё не считали. */
  private veil = -1

  /** Откуда слышна буря. Внутри неё направление остаётся наветренным. */
  bearing(time: number): StormBearing | null {
    const { front } = this
    if (!front) return null
    const { phase, meters } = forecast(front, time, X.player.pos.x, X.player.pos.z)
    if (phase !== 'coming' && phase !== 'inside') return null
    return { x: -front.dirX, z: -front.dirZ, meters, strength: phase === 'inside' ? weather.storm : front.strength }
  }
  /** До расчёта атмосферы. Возвращает силу ветра для неба, пыли, моря и звука. */
  update(dt: number, time: number, indoor: () => boolean, paused: boolean) {
    const { x, y, z } = X.player.pos
    this.front = activeFront(time)
    const { front } = this
    weather.storm = front ? frontStrength(front, time, x, z) : 0
    if (front) { weather.dirX = front.dirX; weather.dirZ = front.dirZ; weather.hot = front.hot }
    this.checkIn -= dt
    if (!paused && this.checkIn <= 0) {
      this.checkIn = 0.4
      this.shelter = mineSectionAt(x, y, z) ? 'roof' : weather.storm > 0.02 ? findShelter(indoor(), weather.dirX, weather.dirZ) : 'open'
      this.report(time, x, z)
      this.caches.update(time)
    }
    const target = weather.storm * LEAK[this.shelter]
    weather.exposure += (target - weather.exposure) * Math.min(1, dt * 3)
    const seen = heightAt(x, z) > y + 4 ? 0 : 1
    this.veil = this.veil < 0 ? seen : this.veil + (seen - this.veil) * Math.min(1, dt * 2.5)
    // Лёгкий ветер дует всегда, буря перекрывает его.
    return Math.max(smooth(0.2, 0.55, noise2(time * 0.05, 3.3)) * 0.26, weather.storm)
  }
  before() { clearStormView(X.atmo) }
  /** После расчёта атмосферы, до воды и подземелий: они закрывают небо сами. */
  draw(time: number) {
    const force = stormCover() * this.veil
    this.wall ??= new StormWall(X.scene)
    if (!this.wall.belongsTo(X.scene)) { this.wall.dispose(); this.wall = new StormWall(X.scene) }
    this.wall.update(this.veil > 0.02 ? this.front : null, time, X.now, force, X.atmo)
    stormView(X.atmo, force, weather.hot)
  }
  private report(time: number, x: number, z: number) {
    const { front } = this, { phase, meters, hours } = forecast(front, time, x, z), seconds = hours * HOUR_SECONDS
    const note = G().note
    if (front && phase === 'coming' && seconds < WARNING && this.warned !== front.id) {
      this.warned = front.id
      note(`Радио: «С ${sideOf(front.dirX, front.dirZ)} идёт ${front.hot ? 'горячая буря, пыль фонит' : 'пыльная буря'}. Ищите крышу или хотя бы камень за спиной».`, 'warn')
    }
    if (this.phase === 'inside' && phase === 'passed') note('Буря ушла. Ветер вскрыл песок: рядом могли показаться старые тайники', 'good')
    this.phase = phase
    const shown = phase === 'coming' && seconds > WARNING * 1.6 ? 'none' : phase, before = useStorm.getState()
    const next = { phase: shown, meters: Math.round(meters / 20) * 20, seconds: Math.round(seconds / 5) * 5, from: front ? sideOf(front.dirX, front.dirZ) : '', shelter: this.shelter, hot: weather.hot }
    if ((Object.keys(next) as (keyof typeof next)[]).some((key) => next[key] !== before[key])) useStorm.setState(next)
  }
  /** Новая игра, загрузка, выход в меню, авторская сцена. */
  reset() {
    calmWeather()
    this.front = null
    this.shelter = 'open'
    this.phase = 'none'
    this.warned = -1
    this.checkIn = 0
    this.veil = -1
    this.caches.clear()
    this.wall?.hide()
    if (X.atmo) clearStormView(X.atmo)
    useStorm.setState({ phase: 'none', meters: 0, seconds: 0, from: '', shelter: 'open', hot: false })
  }
}
