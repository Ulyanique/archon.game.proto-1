export const compareValue = (a: number, b: number, hi = true) => {
  const dlt = a - b
  if (!dlt) return null
  const good = hi ? dlt > 0 : dlt < 0
  return (
    <span className={good ? 'text-green-400' : 'text-red-400'}>
      {' '}
      ({dlt > 0 ? '+' : ''}
      {Math.round(dlt * 10) / 10})
    </span>
  )
}
