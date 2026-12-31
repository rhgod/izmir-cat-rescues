type Colour = [number, number, number]
interface Light { sea: Colour; land: Colour; far: Colour }
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Colour
const light = (sea: string, land: string, far: string): Light => ({ sea: rgb(sea), land: rgb(land), far: rgb(far) })

const NIGHT = light('#14265a', '#2c437f', '#1b3069')
const EDGE = light('#a8456b', '#d9736a', '#b9546c')
const DAY = light('#63c5d6', '#b7cf75', '#84cdcf')

const mix = (a: Colour, b: Colour, t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as Colour
const blend = (a: Light, b: Light, t: number): Light => ({ sea: mix(a.sea, b.sea, t), land: mix(a.land, b.land, t), far: mix(a.far, b.far, t) })

/** Colours of sea and land for a minute of the day, given sunrise and sunset. */
export function sky(minute: number, rise: number, set: number) {
  // Positive after sunrise and before sunset, in minutes from the nearer of the two.
  const height = Math.min(minute - rise, set - minute)
  const now = height >= 45 ? DAY : height <= -45 ? NIGHT : height > 0 ? blend(EDGE, DAY, height / 45) : blend(EDGE, NIGHT, -height / 45)
  return { sea: `rgb(${now.sea})`, land: `rgb(${now.land})`, far: `rgb(${now.far})`, dark: height < 22, night: height < 0 }
}
