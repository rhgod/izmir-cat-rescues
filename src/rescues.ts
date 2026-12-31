import type { Packed } from '../scripts/pack.ts'

export interface Rescue { id: number; date: Date; minute: number; place: number; arrival: number; again: boolean }
export interface PlaceStats {
  index: number; district: string; name: string; at: [number, number] | null
  count: number; rank: number; districtRank: number; districtSize: number; busiestHour: number; last: Date
}

const DAY = 86_400_000
const start = (data: Packed) => Date.parse(data.from)

/** What the clock says in İzmir, wherever the visitor is. */
export function izmirNow(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(now).map((p) => [p.type, Number(p.value)]),
  )
  return { year: parts.year, month: parts.month, day: parts.day, minute: parts.hour * 60 + parts.minute }
}

/** Every rescue made on this day of the year, in order of the clock. Records with a death or an injury are left out. */
export function onThisDay(data: Packed, month: number, day: number): Rescue[] {
  const found: Rescue[] = []
  const seen = new Set<string>()
  for (const [id, [offset, minute, place, arrival, harm]] of data.rescues.entries()) {
    const date = new Date(start(data) + offset * DAY)
    if (harm || minute < 0 || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) continue
    const visit = `${offset}/${place}`
    found.push({ id, date, minute, place, arrival, again: place >= 0 && seen.has(visit) })
    seen.add(visit)
  }
  return found.sort((a, b) => a.minute - b.minute)
}

/** Days without a single record. */
export function emptyDays(data: Packed): Date[] {
  const busy = new Set(data.rescues.map((r) => r[0]))
  const total = totalDays(data)
  return Array.from({ length: total }, (_, i) => i).filter((i) => !busy.has(i)).map((i) => new Date(start(data) + i * DAY))
}
export const totalDays = (data: Packed) => (Date.parse(data.to) - start(data)) / DAY + 1

export function placeStats(data: Packed): PlaceStats[] {
  const counts = data.places.map(() => ({ count: 0, last: 0, hours: new Array<number>(24).fill(0) }))
  for (const [offset, minute, place] of data.rescues) {
    if (place < 0) continue
    counts[place].count++
    counts[place].last = Math.max(counts[place].last, offset)
    if (minute >= 0) counts[place].hours[Math.floor(minute / 60)]++
  }
  const stats = data.places.map(([district, name, lat, lon], index): PlaceStats => ({
    index, district, name, at: lat === null || lon === null ? null : [lat, lon],
    count: counts[index].count, rank: 0, districtRank: 0, districtSize: 0,
    busiestHour: counts[index].hours.indexOf(Math.max(...counts[index].hours)),
    last: new Date(start(data) + counts[index].last * DAY),
  }))
  for (const s of stats) {
    const neighbours = stats.filter((o) => o.district === s.district)
    s.rank = 1 + stats.filter((o) => o.count > s.count).length
    s.districtRank = 1 + neighbours.filter((o) => o.count > s.count).length
    s.districtSize = neighbours.length
  }
  return stats
}

/** Lets "kazimdirik" find Kazımdirik. */
export const fold = (s: string) =>
  s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[^a-z0-9]+/g, (m) => (/\s/.test(m) ? ' ' : '')).trim()

export function search(stats: PlaceStats[], query: string): PlaceStats[] {
  const words = fold(query).split(' ').filter(Boolean)
  if (!words.length) return []
  const starts = (s: PlaceStats) => (fold(s.name).startsWith(words[0]) ? 0 : 1)
  return stats
    .filter((s) => { const text = fold(`${s.name} ${s.district}`); return words.every((w) => text.includes(w)) })
    .sort((a, b) => starts(a) - starts(b) || b.count - a.count)
}

export const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}.${String(Math.floor(minute % 60)).padStart(2, '0')}`

/** Sunrise and sunset in İzmir as minutes of the local day, good to a few minutes. */
export function sun(month: number, day: number) {
  const n = (Date.UTC(2025, month - 1, day) - Date.UTC(2025, 0, 1)) / DAY
  const angle = ((2 * Math.PI) / 365) * (n - 81)
  const equation = 9.87 * Math.sin(2 * angle) - 7.53 * Math.cos(angle) - 1.5 * Math.sin(angle)
  const tilt = 0.4093 * Math.sin(angle)
  const latitude = (38.42 * Math.PI) / 180
  const half = Math.acos((Math.sin(-0.0145) - Math.sin(latitude) * Math.sin(tilt)) / (Math.cos(latitude) * Math.cos(tilt)))
  const noon = 720 + 180 - 27.14 * 4 - equation
  const spread = (half * 720) / Math.PI
  return { rise: noon - spread, set: noon + spread }
}
