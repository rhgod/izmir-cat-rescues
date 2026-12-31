type Colour = [number, number, number]
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Colour

/** What a pixel of the map can be. The order matches the colours below. */
export const GROUND = { sea: 0, shallow: 1, far: 2, land: 3, minor: 4, middle: 5, major: 6 } as const
const DAY = ['#4fb3d9', '#86d0e6', '#93c79b', '#a5d168', '#d9cf97', '#fff3cb', '#f9b64a'].map(rgb)
const EDGE = ['#a94a78', '#c66a86', '#a2646f', '#c4825f', '#dba27d', '#ffd3a1', '#ff9f5a'].map(rgb)
const NIGHT = ['#16235c', '#1f3070', '#1c2f5e', '#28465f', '#3d5877', '#70839f', '#cda05c'].map(rgb)

const mix = (a: Colour[], b: Colour[], t: number) => a.map((c, i) => c.map((v, j) => Math.round(v + (b[i][j] - v) * t)) as Colour)

/** Colours of the map for a minute of the day, given sunrise and sunset. */
export function sky(minute: number, rise: number, set: number) {
  // Positive after sunrise and before sunset, in minutes from the nearer of the two.
  const height = Math.max(-50, Math.min(50, minute - rise, set - minute))
  // In steps, like a console with few colours.
  const step = Math.round(height / 5) / 10
  return { key: step, colours: step >= 0 ? mix(EDGE, DAY, step) : mix(EDGE, NIGHT, -step), night: step < -0.2 }
}
