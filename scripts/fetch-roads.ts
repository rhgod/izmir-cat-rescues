// Downloads roads and fire stations once and writes scripts/roads.json for build-routes.ts.
import { writeFileSync } from 'node:fs'
import { ask } from './overpass.ts'

type Point = { lat: number; lon: number }
type Element = { type: string; id: number; geometry?: Point[]; nodes?: number[]; center?: Point; tags?: Record<string, string> } & Partial<Point>
const area = 'area[boundary=administrative][admin_level=4][name="İzmir"]->.izmir;'
const roads = (await ask(`[out:json][timeout:170];${area}
way(area.izmir)[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified)(_link)?$"];out geom;`)) as Element[]
const stations = (await ask(`[out:json][timeout:60];${area}nwr(area.izmir)[amenity=fire_station];out tags center;`)) as Element[]
const round = (v: number) => +v.toFixed(5)
writeFileSync(new URL('./roads.json', import.meta.url), JSON.stringify({
  // [class, node ids, coordinates]; node ids tell which roads really meet.
  roads: roads.map((w) => [w.tags!.highway, w.tags!.oneway ?? '', w.nodes, w.geometry!.map((p) => [round(p.lon), round(p.lat)])]),
  stations: stations.map((s) => { const at = s.center ?? (s as Point); return [s.tags?.name ?? '', round(at.lon), round(at.lat), s.tags?.operator ?? ''] }),
}) + '\n')
console.log(roads.length, 'roads,', stations.length, 'stations')
