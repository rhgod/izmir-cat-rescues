import { expect, test } from 'vitest'
import type { Packed } from '../scripts/pack.ts'
import raw from '../src/cats.json'
import { clock, emptyDays, fold, izmirNow, onThisDay, placeStats, search, sun } from '../src/rescues.ts'

const small: Packed = {
  from: '2023-12-30', to: '2025-01-01',
  places: [['Bornova', 'Kazımdirik', 38.46, 27.21], ['Bornova', 'Evka 3', null, null], ['Konak', 'Işıklar', 38.4, 27.1]],
  rescues: [[1, 60, 0, 5, 0], [1, 100, 2, 3, 1], [1, 900, 0, 4, 0], [367, 30, 2, -1, 0], [368, 30, 2, 3, 0]],
}
const real = raw as unknown as Packed

test('finds this day in every year, by the clock, without the sad ones', () => {
  const found = onThisDay(small, 12, 31)
  expect(found.map((r) => [r.date.getUTCFullYear(), r.minute, r.again])).toEqual([[2024, 30, false], [2023, 60, false], [2023, 900, true]])
})

test('uses the clock in İzmir', () => {
  expect(izmirNow(new Date('2026-12-31T21:05:00Z'))).toEqual({ year: 2027, month: 1, day: 1, minute: 5 })
  expect(clock(65)).toBe('01.05')
})

test('ranks neighbourhoods, giving equal counts the same rank', () => {
  expect(placeStats(small).map((s) => [s.count, s.rank, s.districtRank, s.districtSize])).toEqual([[2, 2, 1, 2], [0, 3, 2, 2], [3, 1, 1, 1]])
})

test('searches without Turkish letters and by district', () => {
  const stats = placeStats(small)
  expect(search(stats, 'isiklar').map((s) => s.name)).toEqual(['Işıklar'])
  expect(search(stats, 'BORNOVA evka').map((s) => s.name)).toEqual(['Evka 3'])
  expect(search(stats, '  ')).toEqual([])
  expect(fold('İNÖNÜ')).toBe('inonu')
})

test('knows roughly when the sun rises and sets', () => {
  // Around 08.28 and 18.00 at New Year, 05.45 and 20.35 in late June.
  const winter = sun(12, 31), summer = sun(6, 21)
  expect(Math.abs(winter.rise - 508)).toBeLessThan(10)
  expect(Math.abs(winter.set - 1080)).toBeLessThan(10)
  expect(Math.abs(summer.rise - 345)).toBeLessThan(10)
  expect(Math.abs(summer.set - 1235)).toBeLessThan(10)
})

test('the published data has no hole where the 2024 dates were swapped', () => {
  const empty = emptyDays(real).map((d) => d.toISOString().slice(0, 10))
  expect(empty.filter((d) => d.startsWith('2024'))).toEqual([])
  expect(empty.length).toBeLessThan(20)
  expect(real.rescues.every(([, minute, place]) => minute < 1440 && place < real.places.length)).toBe(true)
})
