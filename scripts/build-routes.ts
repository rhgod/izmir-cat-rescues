// Turns scripts/roads.json (from fetch-roads.ts) into src/roads.json: the roads to draw, the fire
// stations, and for every neighbourhood the quickest way there from its nearest station.
import { readFileSync, writeFileSync } from 'node:fs'
import { simplify, type P } from './simplify.ts'

type Road = [kind: string, oneway: string, nodes: number[], points: P[]]
const read = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const { roads, stations: mapped } = read('./roads.json') as { roads: Road[]; stations: [string, number, number, string][] }
const cats = read('../src/cats.json') as { places: [string, string, number | null, number | null][]; rescues: number[][] }

const km = (a: P, b: P) => Math.hypot((a[0] - b[0]) * 87.2, (a[1] - b[1]) * 111.2)
const SPEED: Record<string, number> = { motorway: 90, trunk: 75, primary: 60, secondary: 50, tertiary: 40, unclassified: 30 }

// Road network
const at = new Map<number, P>()
const links = new Map<number, [number, number][]>()
const link = (a: number, b: number, cost: number) => { const l = links.get(a); if (l) l.push([b, cost]); else links.set(a, [[b, cost]]) }
for (const [kind, , nodes, points] of roads) {
  const speed = SPEED[kind.replace('_link', '')]
  nodes.forEach((n, i) => {
    at.set(n, points[i])
    if (!i) return
    const cost = km(points[i - 1], points[i]) / speed
    link(nodes[i - 1], n, cost); link(n, nodes[i - 1], cost)
  })
}
// Keep only the largest connected part, so that every trip is possible.
const part = new Map<number, number>()
const sizes: number[] = []
for (const start of links.keys()) {
  if (part.has(start)) continue
  const id = sizes.length, stack = [start]
  part.set(start, id)
  let size = 0
  while (stack.length) { size++; for (const [n] of links.get(stack.pop()!)!) if (!part.has(n)) { part.set(n, id); stack.push(n) } }
  sizes.push(size)
}
const main = sizes.indexOf(Math.max(...sizes))
const grid = new Map<string, number[]>()
const cell = (p: P) => [Math.floor(p[0] * 50), Math.floor(p[1] * 50)]
for (const [n, p] of at) if (part.get(n) === main) { const k = cell(p).join(); const g = grid.get(k); if (g) g.push(n); else grid.set(k, [n]) }
function nearest(p: P): number {
  const [cx, cy] = cell(p)
  let best = -1, distance = Infinity
  for (let r = 0; r < 12 && (best < 0 || r < 3); r++) for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) {
    if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue
    for (const n of grid.get(`${x},${y}`) ?? []) { const d = km(p, at.get(n)!); if (d < distance) [best, distance] = [n, d] }
  }
  return best
}

// Stations: the municipal ones on OpenStreetMap, without doubles, plus one in each district that has none there.
const stations: P[] = []
const add = (p: P) => { if (stations.every((s) => km(s, p) > 1)) { stations.push(p); return true } return false }
for (const [name, lon, lat] of mapped) if (!name.includes('Orman')) add([lon, lat])
const real = stations.length
const count = cats.places.map(() => 0)
for (const r of cats.rescues) if (r[2] >= 0) count[r[2]]++
for (const district of new Set(cats.places.map((p) => p[0]))) {
  const own = cats.places.map((p, i) => ({ p, n: count[i] })).filter(({ p }) => p[0] === district && p[2] !== null)
  const total = own.reduce((s, o) => s + o.n, 0)
  const middle: P = [own.reduce((s, o) => s + o.p[3]! * o.n, 0) / total, own.reduce((s, o) => s + o.p[2]! * o.n, 0) / total]
  // The neighbourhood with rescues that lies closest to the middle of them all.
  const seat = own.sort((a, b) => km([a.p[3]!, a.p[2]!], middle) / Math.sqrt(a.n) - km([b.p[3]!, b.p[2]!], middle) / Math.sqrt(b.n))[0].p
  if (stations.every((s) => km(s, middle) > 5) && add([seat[3]!, seat[2]!])) console.log('Placed a station in', district, seat[1])
}

// Quickest way from any station (Dijkstra from all of them at once)
const cost = new Map<number, number>(), from = new Map<number, number>(), origin = new Map<number, number>()
const heap: [number, number][] = []
const push = (item: [number, number]) => {
  let i = heap.push(item) - 1
  while (i) { const up = (i - 1) >> 1; if (heap[up][0] <= heap[i][0]) break; [heap[up], heap[i]] = [heap[i], heap[up]]; i = up }
}
const pop = () => {
  const top = heap[0], last = heap.pop()!
  if (heap.length) {
    heap[0] = last
    for (let i = 0; ;) {
      let low = i
      for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[low][0]) low = c
      if (low === i) break
      ;[heap[low], heap[i]] = [heap[i], heap[low]]; i = low
    }
  }
  return top
}
stations.forEach((s, i) => { const n = nearest(s); cost.set(n, 0); origin.set(n, i); push([0, n]) })
while (heap.length) {
  const [c, n] = pop()
  if (c > cost.get(n)!) continue
  for (const [m, extra] of links.get(n)!) {
    const next = c + extra
    if (next < (cost.get(m) ?? Infinity)) { cost.set(m, next); from.set(m, n); origin.set(m, origin.get(n)!); push([next, m]) }
  }
}

// Coordinates are stored in units of 0.0001 degrees (about 10 m), each point relative to the one before.
const pack = (points: P[]) => {
  let x = 0, y = 0
  return points.flatMap((p) => { const nx = Math.round(p[0] * 1e4), ny = Math.round(p[1] * 1e4), d = [nx - x, ny - y]; [x, y] = [nx, ny]; return d })
}
const used = new Set<string>()
const minor: P[][] = []
const routes: Record<string, number[]> = {}
for (const [district, name, lat, lon] of cats.places) {
  if (lat === null || lon === null) continue
  let n = nearest([lon, lat])
  const station = origin.get(n)!
  const path: P[] = [[lon, lat]]
  let fresh: P[] = []
  for (;;) {
    path.push(at.get(n)!)
    const before = from.get(n)
    if (before === undefined) break
    // Remember every stretch once, so that the page can draw the small roads the trucks use.
    if (used.has(`${n}`)) { if (fresh.length) { fresh.push(at.get(n)!); minor.push(fresh); fresh = [] } } else { fresh.push(at.get(n)!); used.add(`${n}`) }
    n = before
  }
  if (fresh.length) { fresh.push(at.get(n)!); minor.push(fresh) }
  path.push(stations[station])
  routes[`${district}/${name}`] = [station, ...pack(simplify(path.reverse(), 0.0002))]
}
const drawn = (kinds: string[]) => roads.filter(([k]) => kinds.includes(k)).map(([, , , p]) => pack(simplify(p, 0.0004)))
const out = {
  stations: stations.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]),
  major: drawn(['motorway', 'trunk']), middle: drawn(['primary', 'secondary']),
  minor: minor.filter((m) => m.length > 1).map((m) => pack(simplify(m, 0.0003))),
  routes,
}
writeFileSync(new URL('../src/roads.json', import.meta.url), JSON.stringify(out) + '\n')
console.log(real, 'stations on the map,', stations.length, 'in all')
for (const [k, v] of Object.entries(out)) console.log(k, Object.keys(v).length, JSON.stringify(v).length)
const lengths = Object.values(routes).map((r) => { let s = 0; for (let i = 3; i < r.length; i += 2) s += Math.hypot(r[i] * 87.2e-4, r[i + 1] * 111.2e-4); return s }).sort((a, b) => a - b)
console.log('km median', lengths[lengths.length >> 1], 'max', lengths.at(-1))
