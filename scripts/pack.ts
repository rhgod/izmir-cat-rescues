export interface Raw {
  _id: number
  TARIH: string
  CIKIS_SAATI: string
  VARIS_SURESI: string | null
  ILCE: string | null
  MAHALLE: string | null
  [column: string]: unknown
}
export interface Place { ILCE: string; MAHALLE: string; ENLEM: string | number; BOYLAM: string | number }

/** [district, neighbourhood, latitude, longitude] */
export type PackedPlace = [string, string, number | null, number | null]
/** [days since `from`, minute of the day, index in `places` or -1, minutes until arrival or -1, 1 if it must not be told as a story] */
export type PackedRescue = [number, number, number, number, 0 | 1]
export interface Packed { from: string; to: string; places: PackedPlace[]; rescues: PackedRescue[] }

const DAY = 86_400_000
const HARM = [
  'ERKEK_VEFAT', 'KADIN_VEFAT', 'ITFAIYECI_VEFAT', 'ERKEK_YARALI', 'KADIN_YARALI', 'ITFAIYECI_YARALI',
  'BUYUK_BAS_VEFAT', 'KUCUK_BAS_VEFAT', 'KUMES_HAYVANI_VEFAT', 'EVCIL_HAYVAN_VEFAT', 'DIGER',
]

/**
 * In the 2024 file, days 1 to 12 of January, February and March have day and month swapped:
 * 5 January is written as 2024-05-01. The file itself is in order, so any row that comes before
 * 31 March and claims to be on day 1, 2 or 3 is one of them.
 */
export function fixSwappedDates(rows: Raw[]): Raw[] {
  const sorted = [...rows].sort((a, b) => a._id - b._id)
  const end = sorted.findIndex((r) => r.TARIH.startsWith('2024-03-31'))
  // A corrected file has no April to December dates before the end of March.
  if (!sorted.slice(0, end).some((r) => r.TARIH.slice(5, 7) > '04')) return sorted
  return sorted.map((r, i) => {
    const [year, month, day] = r.TARIH.slice(0, 10).split('-')
    return i < end && Number(day) <= 3 ? { ...r, TARIH: `${year}-${day}-${month}` } : r
  })
}

export const key = (district: string | null, name: string | null) =>
  [district, name].map((s) => (s ?? '').toLocaleUpperCase('tr').replace(/[^A-ZÇĞİÖŞÜ0-9]/g, '')).join('/')

export const title = (s: string) =>
  s.trim().toLocaleLowerCase('tr').replace(/(^|[\s.(-])(\p{L})/gu, (_, gap, letter) => gap + letter.toLocaleUpperCase('tr'))

const minutes = (clock: string | null) => {
  const match = /^(\d\d):(\d\d)/.exec(clock ?? '')
  return match ? Number(match[1]) * 60 + Number(match[2]) : -1
}
const degrees = (v: string | number) => Math.round(Number(String(v).replace(',', '.')) * 1e4) / 1e4

export function pack(raw: Raw[], offices: Place[], extra: Record<string, number[]> = {}): Packed {
  const positions = new Map(offices.map((o) => [key(o.ILCE, o.MAHALLE), [degrees(o.ENLEM), degrees(o.BOYLAM)] as const]))
  const dates = raw.map((r) => Date.parse(r.TARIH.slice(0, 10)))
  const first = dates.reduce((a, b) => Math.min(a, b))
  const last = dates.reduce((a, b) => Math.max(a, b))
  const places: PackedPlace[] = []
  const indexes = new Map<string, number>()

  const rescues = raw.map((r, i): PackedRescue => {
    let place = -1
    if (r.ILCE && r.MAHALLE) {
      const id = key(r.ILCE, r.MAHALLE)
      place = indexes.get(id) ?? -1
      if (place < 0) {
        const at = positions.get(id) ?? extra[id]
        place = places.push([title(r.ILCE), title(r.MAHALLE), at?.[0] ?? null, at?.[1] ?? null]) - 1
        indexes.set(id, place)
      }
    }
    const arrival = minutes(r.VARIS_SURESI)
    const harm = HARM.some((column) => Number(r[column] ?? 0) > 0)
    return [(dates[i] - first) / DAY, minutes(r.CIKIS_SAATI), place, arrival > 0 && arrival < 60 ? arrival : -1, harm ? 1 : 0]
  })
  rescues.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
  return { from: iso(first), to: iso(last), places, rescues }
}
