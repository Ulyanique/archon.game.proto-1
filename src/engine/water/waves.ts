/**
 * Одна таблица волн для видеокарты и физики. Лодка, пловец и камера спрашивают ту же высоту,
 * что рисует шейдер: значения не дублируются, GLSL собирается из этих же чисел.
 */
export const WAVE_COUNT = 8
/** Заострённость гребня: 0 — синусоида, больше — острее гребень и шире впадина. */
const SHARP = 1.25
/** Среднее значение exp(SHARP·(sin−1)); вычитается, чтобы средний уровень воды не менялся. */
const MEAN = (() => {
  let sum = 0
  for (let i = 0; i < 720; i++) sum += Math.exp(SHARP * (Math.sin((i / 720) * Math.PI * 2) - 1))
  return sum / 720
})()
const GRAVITY = 9.81
/** Расстояние от берега, на котором море набирает силу. У причала остаётся лёгкая зыбь. */
const FETCH = 450

/** Длина, направление относительно ветра и высота в штиль и в шторм (метры). */
const WAVES: readonly { length: number; turn: number; calm: number; storm: number }[] = [
  { length: 97, turn: 0.12, calm: 0.05, storm: 1.05 },
  { length: 61, turn: -0.34, calm: 0.06, storm: 0.78 },
  { length: 41, turn: 0.52, calm: 0.055, storm: 0.52 },
  { length: 28, turn: -0.18, calm: 0.05, storm: 0.36 },
  { length: 18.5, turn: 0.86, calm: 0.04, storm: 0.23 },
  { length: 12.4, turn: -0.71, calm: 0.032, storm: 0.14 },
  { length: 8.3, turn: 0.33, calm: 0.024, storm: 0.085 },
  { length: 5.6, turn: -1.02, calm: 0.016, storm: 0.05 },
]

export interface WaveField {
  /** kx, kz, фаза, высота — раскладка совпадает с uniform-массивом шейдера. */
  readonly data: Float32Array
  /** 0 — штиль, 1 — шторм. */
  state: number
}

export function createWaveField(): WaveField {
  return { data: new Float32Array(WAVE_COUNT * 4), state: 0 }
}

/** Пересчёт на момент времени. Фаза сворачивается здесь, в double, чтобы не терять точность в шейдере. */
export function updateWaves(field: WaveField, seconds: number, state: number, wind: number, scale = 1) {
  const force = Math.max(0, Math.min(1, state)), turn = Math.PI * 2
  field.state = force
  WAVES.forEach((wave, i) => {
    const k = turn / wave.length, angle = wind + wave.turn
    field.data[i * 4] = Math.cos(angle) * k
    field.data[i * 4 + 1] = Math.sin(angle) * k
    field.data[i * 4 + 2] = (Math.sqrt(GRAVITY * k) * seconds) % turn
    field.data[i * 4 + 3] = (wave.calm + (wave.storm - wave.calm) * force * force) * scale
  })
}

/** Множитель высоты по удалению от берега. */
export const openWater = (shore: number) => (shore <= 0 ? 0 : 1 - Math.exp(-shore / FETCH))

/** Отклонение поверхности от среднего уровня в точке мира. */
export function waveHeight(field: WaveField, x: number, z: number, open = 1) {
  if (open <= 0) return 0
  let height = 0
  const d = field.data
  for (let i = 0; i < d.length; i += 4)
    height += d[i + 3] * (Math.exp(SHARP * (Math.sin(d[i] * x + d[i + 1] * z - d[i + 2]) - 1)) - MEAN)
  return height * open * 2
}

/** Наибольшее возможное отклонение: нужно, чтобы поверхность не отбросило отсечением по камере. */
export const waveLimit = (field: WaveField) => {
  let sum = 0
  for (let i = 3; i < field.data.length; i += 4) sum += field.data[i]
  return sum * 2
}

/** Высота, наклон и острота гребня. Короткие волны гаснут там, где сетка их уже не передаёт. */
export const WAVES_GLSL = /* glsl */ `
uniform vec4 uWaves[${WAVE_COUNT}];
float openWater(float shore){ return shore <= 0. ? 0. : 1. - exp(-shore / ${FETCH.toFixed(1)}); }
float waveHeight(vec2 p, float cell){
  float h = 0.;
  for (int i = 0; i < ${WAVE_COUNT}; i++) {
    vec4 w = uWaves[i];
    float keep = 1. - smoothstep(.16, .34, length(w.xy) * cell * .1591549);
    h += keep * w.w * (exp(${SHARP.toFixed(3)} * (sin(dot(w.xy, p) - w.z) - 1.)) - ${MEAN.toFixed(6)});
  }
  return h * 2.;
}
/** xy — наклон, z — сжатие гребня. */
vec3 waveSlope(vec2 p, float pixel){
  vec3 r = vec3(0.);
  for (int i = 0; i < ${WAVE_COUNT}; i++) {
    vec4 w = uWaves[i];
    float a = dot(w.xy, p) - w.z, s = sin(a), c = cos(a);
    float keep = 1. - smoothstep(.2, .5, length(w.xy) * pixel * .1591549);
    float e = keep * w.w * 2. * ${SHARP.toFixed(3)} * exp(${SHARP.toFixed(3)} * (s - 1.));
    r.xy += e * c * w.xy;
    r.z += e * (s - ${SHARP.toFixed(3)} * c * c) * dot(w.xy, w.xy);
  }
  return r;
}
`
