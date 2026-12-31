// Downloads the coastline and the province border from OpenStreetMap once and writes scripts/osm.json.
import { writeFileSync } from 'node:fs'
import { ask } from './overpass.ts'

const query = `[out:json][timeout:170];
way[natural=coastline](37.5,24.8,39.7,28.8);out geom;
area[boundary=administrative][admin_level=4][name="İzmir"]->.izmir;
rel[boundary=administrative][admin_level=4][name="İzmir"];out geom;
nwr(area.izmir)[boundary=administrative][admin_level=8];out tags center;
nwr(area.izmir)[place~"^(neighbourhood|suburb|quarter|village)$"];out tags center;
nwr(area.izmir)[landuse=industrial][name~"Organize",i];out tags center;`
type Point = { lat: number; lon: number }
type Way = { geometry?: Point[]; role?: string }
const elements = (await ask(query)) as (Way & Partial<Point> & { type: string; members?: Way[]; tags?: Record<string, string>; center?: Point })[]
const line = (w: Way) => (w.geometry ?? []).map((p) => [+p.lon.toFixed(4), +p.lat.toFixed(4)])
const coast = elements.filter((e) => e.type === 'way' && e.geometry).map(line)
const province = elements.filter((e) => e.type === 'relation' && e.members).flatMap((e) => (e.members ?? []).filter((m) => m.geometry).map(line))
const names = elements.flatMap((e) => {
  const at = e.center ?? (e.type === 'node' ? (e as Point) : undefined)
  return at && e.tags?.name ? [[e.tags.name, +at.lat.toFixed(4), +at.lon.toFixed(4)]] : []
})
writeFileSync(new URL('./osm.json', import.meta.url), JSON.stringify({ coast, province, names }) + '\n')
console.log(coast.length, 'coast ways,', province.length, 'border ways,', names.length, 'names')
