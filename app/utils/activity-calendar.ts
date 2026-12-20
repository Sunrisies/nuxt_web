import type { warehouseType } from "~/types/blog"

// Use UTC for day arithmetic so DST cannot skip or repeat a calendar cell.
export function activityCalendar(entries: warehouseType, today: string) {
  const counts = new Map(entries)
  const end = new Date(today + "T00:00:00Z")
  const start = new Date(end)
  start.setUTCFullYear(end.getUTCFullYear() - 1)
  const offset = start.getUTCDay()
  const days = []
  for (const date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
    const key = date.toISOString().slice(0, 10)
    const count = counts.get(key) ?? 0
    days.push({
      key, count,
      column: Math.floor((offset + days.length) / 7) + 2,
      row: date.getUTCDay() + 2,
      month: date.getUTCDate() === 1 ? date.getUTCMonth() + 1 : null
    })
  }
  const weeks = Math.ceil((offset + days.length) / 7)
  const max = Math.max(1, ...days.map(day => day.count))
  return { days, weeks, max }
}
