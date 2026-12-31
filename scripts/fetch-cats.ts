// Downloads the cat rescues from İzmir's open data portal and writes src/cats.json.
// Only cat rows are requested: the same tables also hold suicides, deaths and injuries.
import { readFileSync, writeFileSync } from 'node:fs'
import { fixSwappedDates, pack, type Place, type Raw } from './pack.ts'

const PORTAL = 'https://acikveri.bizizmir.com/api/3/action'
const DATASET = 'izmir-itfaiyesi-aks112-arama-kurtarma-vakalari-mudahale-istatistigi'
const OFFICES = '7d0b7f55-9ec2-4e35-91f8-0fd0aceefa18' // Muhtarlıklar: one office per neighbourhood
const PAGE = 5000

async function call<T>(action: string, params: Record<string, string>): Promise<T> {
  const response = await fetch(`${PORTAL}/${action}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`${action} answered ${response.status}`)
  return (await response.json()).result
}

async function rows<T>(resource: string, params: Record<string, string>): Promise<T[]> {
  const all: T[] = []
  for (;;) {
    const page = await call<{ records: T[]; total: number }>('datastore_search', {
      resource_id: resource, limit: String(PAGE), offset: String(all.length), sort: '_id', ...params,
    })
    all.push(...page.records)
    if (!page.records.length || all.length >= page.total) return all
  }
}

const dataset = await call<{ resources: { id: string; name: string }[] }>('package_show', { id: DATASET })
const raw: Raw[] = []
for (const { id, name } of dataset.resources) {
  if (!/^\d{4} /.test(name)) continue
  const found = await rows<Raw>(id, { filters: JSON.stringify({ KURTARMA_TURU: 'HAYVAN (KEDİ) KURTARMA' }) })
  console.log(name, found.length)
  if (!found.length) throw new Error(`No cat rows in "${name}"; has the category been renamed?`)
  raw.push(...(name.startsWith('2024') ? fixSwappedDates(found) : found))
}

// The offices' records also name the elected head of each neighbourhood, so ask only for the position.
const offices = await rows<Place>(OFFICES, { fields: 'ILCE,MAHALLE,ENLEM,BOYLAM' })

// Neighbourhoods missing from that list, looked up in OpenStreetMap by build-map.ts.
const extra = JSON.parse(readFileSync(new URL('./positions.json', import.meta.url), 'utf8'))
const packed = pack(raw, offices, extra)
const target = new URL('../src/cats.json', import.meta.url)
const before = JSON.parse(readFileSync(target, 'utf8')) as typeof packed
if (packed.rescues.length < before.rescues.length || packed.to < before.to) {
  throw new Error(`The portal has less than we do: ${packed.rescues.length} rescues to ${packed.to}, had ${before.rescues.length} to ${before.to}`)
}
writeFileSync(target, JSON.stringify(packed) + '\n')
console.log(`${packed.rescues.length} rescues, ${packed.from} to ${packed.to}, ${packed.places.length} neighbourhoods`)
console.log('Without a position:', packed.places.filter((p) => p[2] === null).map((p) => `${p[0]}/${p[1]}`).join(', '))
