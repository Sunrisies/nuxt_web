import assert from "node:assert/strict"
import { activityCalendar } from "../app/utils/activity-calendar.ts"

const calendar = activityCalendar([["2024-02-29", 4], ["2025-02-28", 1]], "2025-02-28")
assert.equal(calendar.days.length, 367)
assert.equal(calendar.days[0].key, "2024-02-28")
assert.equal(calendar.days[1].key, "2024-02-29")
assert.equal(calendar.days[1].row, 6)
assert.equal(calendar.days[1].count, 4)
assert.equal(calendar.days.at(-1).count, 1)
assert.equal(calendar.max, 4)
assert.equal(new Set(calendar.days.map(day => day.key)).size, 367)
for (const { column, row } of calendar.days) {
  assert.ok(column >= 2 && column <= calendar.weeks + 1)
  assert.ok(row >= 2 && row <= 8)
}
const empty = activityCalendar([], "2026-12-19")
assert.equal(empty.days.length, 366)
assert.equal(empty.max, 1)
assert.ok(empty.days.every(day => day.count === 0))
console.log("Passed: calendar range, leap day, weekday placement, counts and empty state")
