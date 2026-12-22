/**
 * DeepSeek peak/off-peak price windows, in UTC.
 *
 * These are the windows the reference clock at https://deepakness.com/deepseek/
 * computes in the browser — that page publishes no data endpoint, so the rule is
 * reproduced here rather than fetched — and they match
 * https://api-docs.deepseek.com/quick_start/pricing: peak on weekdays only, in
 * two UTC windows, with Beijing weekends and Chinese public holidays off-peak
 * all day.
 */

/** Half-open UTC minute-of-day ranges billed at peak rates. */
const PEAK_RANGES = [[60, 240], [360, 600]]

/** Beijing weekends became off-peak on 2026-08-22T16:00Z; earlier instants keep the plain weekday rule. */
const WEEKEND_RULE_START = Date.UTC(2026, 7, 22, 16)

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000
const MINUTE_MS = 60_000

/**
 * Chinese public holidays as inclusive Beijing dates, in the order the State
 * Council announces them; the next year's dates join this list once published.
 */
export const DEFAULT_HOLIDAYS = [['2026-09-25', '2026-09-27'], ['2026-10-01', '2026-10-07']]

/** Bounds the forward scan; a Beijing weekend always breaks a peak run within five days. */
const SCAN_LIMIT_MINUTES = 8 * 24 * 60

/** Whether an instant falls on a Beijing Saturday, Sunday, or public holiday. */
function offPeakAllDay(at, holidays) {
  if (at < WEEKEND_RULE_START) return false
  const beijing = new Date(at + BEIJING_OFFSET_MS)
  const day = beijing.getUTCDay()
  if (day === 0 || day === 6) return true
  const key = beijing.toISOString().slice(0, 10)
  return holidays.some(([from, to]) => key >= from && key <= to)
}

/**
 * Whether an instant is billed at peak rates.
 * @param at - epoch milliseconds to classify.
 * @param holidays - inclusive Beijing date ranges billed off-peak all day.
 * @returns true when DeepSeek charges peak rates at that instant.
 */
export function isPeak(at, holidays = DEFAULT_HOLIDAYS) {
  if (offPeakAllDay(at, holidays)) return false
  const date = new Date(at)
  const minute = date.getUTCHours() * 60 + date.getUTCMinutes()
  return PEAK_RANGES.some(([from, to]) => minute >= from && minute < to)
}

/** The first whole minute at or after `at` whose peak/off-peak class is `want`. */
function nextFlip(at, holidays, want) {
  let candidate = Math.ceil(at / MINUTE_MS) * MINUTE_MS
  for (let step = 0; step < SCAN_LIMIT_MINUTES && isPeak(candidate, holidays) !== want; step++) {
    candidate += MINUTE_MS
  }
  return candidate
}

/**
 * The first minute at or after an instant that is billed off-peak.
 * @param at - epoch milliseconds to search forward from.
 * @param holidays - inclusive Beijing date ranges billed off-peak all day.
 * @returns epoch milliseconds of the next off-peak minute, never earlier than `at`.
 */
export function nextOffPeakStart(at, holidays = DEFAULT_HOLIDAYS) {
  return nextFlip(at, holidays, false)
}

/**
 * The first minute at or after an instant that is billed peak.
 * @param at - epoch milliseconds to search forward from.
 * @param holidays - inclusive Beijing date ranges billed off-peak all day.
 * @returns epoch milliseconds of the next peak minute, never earlier than `at`.
 */
export function nextPeakStart(at, holidays = DEFAULT_HOLIDAYS) {
  return nextFlip(at, holidays, true)
}
