export type P = [number, number]

/** Douglas-Peucker, iterative because the mainland coast has tens of thousands of points. */
export function simplify(points: P[], tolerance: number): P[] {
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
  return [...keep].sort((a, b) => a - b).map((i) => [points[i][0], points[i][1]])
}
