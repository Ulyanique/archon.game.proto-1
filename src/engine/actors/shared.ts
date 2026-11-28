export const NPC_WEAPON = { dmg: 11, rpm: 210, range: 32, vel: 300, spread: 4, color: '#ffd080' }

export const COMP_WEAPON = { dmg: 15, rpm: 150, range: 38, vel: 380, spread: 2.5, color: '#ffe0a0' }

export const COMP_LINES = [
  'Тихо тут. Это обычно плохой знак.',
  'Я бы не стала открывать ту дверь. Но ты откроешь.',
  'Знаешь, что самое страшное в этом мире? Он не злой. Он просто… считает.',
  'Если что — стреляй первым. Извиняться потом.',
  'Мира любила считать звёзды. Говорила — они складываются.',
  'Хочу пить. И чтобы никто не стрелял. Одно из двух.',
]

export const angDiff = (a: number, b: number) => {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return d
}
