export function formatNum(value) {
  const n = Math.floor(Number(value) || 0)
  if (n < 10000) return n.toLocaleString('zh-CN')
  if (n < 1e8) return (n / 1e4).toFixed(n < 1e5 ? 2 : 1).replace(/\.0+$/, '') + '万'
  if (n < 1e12) return (n / 1e8).toFixed(2).replace(/\.0+$/, '') + '亿'
  return (n / 1e12).toFixed(2) + '兆'
}

export function formatRate(value) {
  const n = Number(value) || 0
  if (n < 10) return n.toFixed(1).replace(/\.0$/, '')
  return formatNum(n)
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}
