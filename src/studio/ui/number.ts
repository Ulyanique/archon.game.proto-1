/** Арифметика в числовых полях: «2.4/2+0.1», «=3*1.5». Без eval: разбор только чисел, скобок и четырёх действий. */
export function evaluateNumber(source: string): number | null {
  const text = source.replace(/,/g, '.').replace(/\s+/g, '').replace(/^=/, '')
  let at = 0
  const factor = (): number => {
    if (text[at] === '-') { at++; return -factor() }
    if (text[at] === '+') { at++; return factor() }
    if (text[at] === '(') { at++; const value = sum(); if (text[at++] !== ')') return NaN; return value }
    const match = /^\d*\.?\d+(?:e[+-]?\d+)?|^\d+\./i.exec(text.slice(at))
    if (!match) return NaN
    at += match[0].length
    return Number(match[0])
  }
  const product = (): number => { let value = factor(); while (text[at] === '*' || text[at] === '/') value = text[at++] === '*' ? value * factor() : value / factor(); return value }
  function sum(): number { let value = product(); while (text[at] === '+' || text[at] === '-') value = text[at++] === '+' ? value + product() : value - product(); return value }
  const value = text ? sum() : NaN
  return at === text.length && Number.isFinite(value) ? value : null
}
export const formatNumber = (value: number) => String(Math.round(value * 1e4) / 1e4)
