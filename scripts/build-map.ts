// Turns scripts/osm.json (from fetch-map.ts) into the small files the site and fetch-cats.ts use.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { key } from './pack.ts'

type P = [number, number]
const read = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const osm = read('./osm.json') as { coast: P[][]; province: P[][]; names: [string, number, number][] }
const same = (a: P, b: P) => a[0] === b[0] && a[1] === b[1]

/** Joins ways end to end. Border members may point either way, coastline ways never do. */
function stitch(ways: P[][], flip: boolean): P[][] {
  const left = ways.filter((w) => w.length > 1)
  const chains: P[][] = []
  while (left.length) {
    let chain = [...left.pop()!]
    for (let grown = true; grown && !same(chain[0], chain.at(-1)!); ) {
      grown = false
      for (let i = 0; i < left.length; i++) {
        const way = left[i]
        if (same(chain.at(-1)!, way[0])) chain = chain.concat(way.slice(1))
        else if (same(chain[0], way.at(-1)!)) chain = way.concat(chain.slice(1))
        else if (flip && same(chain.at(-1)!, way.at(-1)!)) chain = chain.concat([...way].reverse().slice(1))
        else continue
        left.splice(i, 1)
        grown = true
        break
      }
    }
    chains.push(chain)
  }
  return chains
}

/** Douglas-Peucker, iterative because the mainland coast has tens of thousands of points. */
function simplify(points: P[], tolerance: number): P[] {
  const keep = new Set([0, points.length - 1])
  const stack: P[] = [[0, points.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    const [ax, ay] = points[a], dx = (points[b][0] - ax) * 0.78, dy = points[b][1] - ay
    const length = Math.hypot(dx, dy)
    let far = 0, at = -1
    for (let i = a + 1; i < b; i++) {
      const x = (points[i][0] - ax) * 0.78, y = points[i][1] - ay
      const d = length ? Math.abs(x * dy - y * dx) / length : Math.hypot(x, y)
      if (d > far) [far, at] = [d, i]
    }
    if (far > tolerance) { keep.add(at); stack.push([a, at], [at, b]) }
  }
  return [...keep].sort((a, b) => a - b).map((i) => [+points[i][0].toFixed(3), +points[i][1].toFixed(3)])
}
const area = (r: P[]) => Math.abs(r.reduce((sum, p, i) => { const q = r[(i + 1) % r.length]; return sum + p[0] * q[1] - q[0] * p[1] }, 0)) / 2

const chains = stitch(osm.coast, false).sort((a, b) => b.length - a.length)
const mainland = chains.find((c) => !same(c[0], c.at(-1)!))!
const [north, south] = [mainland[0], mainland.at(-1)!]
const land = [
  // The mainland runs out of the downloaded area, so close it far to the east.
  [...simplify(mainland, 0.0015), [south[0], 36], [32, 36], [32, 42], [north[0], 42]] as P[],
  ...chains.filter((c) => same(c[0], c.at(-1)!) && area(c) > 0.00008).map((c) => simplify(c, 0.0015)),
]
const province = stitch(osm.province, true).filter((c) => c.length > 50).map((c) => simplify(c, 0.0015))
writeFileSync(new URL('../src/map.json', import.meta.url), JSON.stringify({ land, province }) + '\n')
console.log('land', land.length, land.flat().length, 'province', province.map((p) => [p.length, same(p[0], p.at(-1)!)]))

// Neighbourhoods missing from the municipality's list: take the same name nearest to its district, within 15 km.
const cats = read('../src/cats.json') as { places: [string, string, number | null, number | null][] }
const bare = (s: string) => key('', s.replace(/ Mah(allesi|\.)$/, ''))
const positions = new URL('./positions.json', import.meta.url)
const found: Record<string, [number, number]> = existsSync(positions) ? JSON.parse(readFileSync(positions, 'utf8')) : {}
for (const [district, name, lat] of cats.places) {
  if (lat !== null) continue
  const known = cats.places.filter((p) => p[0] === district && p[2] !== null)
  const mid = [2, 3].map((i) => known.reduce((sum, p) => sum + (p[i] as number), 0) / known.length)
  const near = osm.names
    .filter(([n]) => bare(n) === bare(name))
    .map(([, y, x]) => ({ y, x, km: Math.hypot((y - mid[0]) * 111, (x - mid[1]) * 87) }))
    .sort((a, b) => a.km - b.km)[0]
  if (near?.km < 15) found[key(district, name)] = [near.y, near.x]
  else console.log('Not found:', district, name, near?.km)
}
writeFileSync(positions, JSON.stringify(found, null, 1) + '\n')
