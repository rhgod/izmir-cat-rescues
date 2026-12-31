import roads from './roads.json'

export type XY = [number, number]
const KX = 87.2, KY = 111.2 // kilometres per degree around İzmir
/** Kilometres east and south of a point north-west of the province. */
export const project = (lon: number, lat: number): XY => [(lon - 26.2) * KX, (39.42 - lat) * KY]

/** Undoes `pack` in scripts/build-routes.ts. */
export function unpack(line: number[], start = 0): XY[] {
  const points: XY[] = []
  let x = 0, y = 0
  for (let i = start; i < line.length; i += 2) { x += line[i]; y += line[i + 1]; points.push(project(x / 1e4, y / 1e4)) }
  return points
}
const routes = roads.routes as Record<string, number[]>
export const routeTo = (district: string, name: string): XY[] | undefined => {
  const route = routes[`${district}/${name}`]
  return route && unpack(route, 1)
}
export const distance = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Follows a known route as far as it helps, then heads straight for the target. */
export function detour(route: XY[], target: XY): XY[] {
  let best = 0, least = Infinity
  route.forEach((p, i) => { const d = distance(p, target); if (d < least) [least, best] = [d, i] })
  return [...route.slice(0, best + 1), target]
}

/** A path that can be asked where you are after a given share of the way. */
export function track(points: XY[]) {
  const lengths = [0]
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]))
  const total = lengths.at(-1)!
  return {
    total,
    at(share: number): { x: number; y: number; dx: number } {
      const goal = Math.max(0, Math.min(1, share)) * total
      let i = 1
      while (i < points.length - 1 && lengths[i] < goal) i++
      const a = points[i - 1], b = points[i] ?? a
      const t = lengths[i] > lengths[i - 1] ? (goal - lengths[i - 1]) / (lengths[i] - lengths[i - 1]) : 1
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: b[0] - a[0] }
    },
  }
}
