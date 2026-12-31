import { distance, project, track, unpack, type XY } from './geo.ts'
import shapes from './map.json'
import type { PlaceStats } from './rescues.ts'
import roads from './roads.json'
import { GROUND, sky } from './sky.ts'
import * as art from './sprites.ts'

export type Phase = 'waiting' | 'driving' | 'climbing' | 'saved' | 'home'
export interface Mission {
  way: XY[]
  drive: number // seconds on the road
  coat: number
  name: string
  onPhase?: (phase: Phase) => void
}
interface Running extends Mission { track: ReturnType<typeof track>; clock: number; phase: Phase; at: XY }

const WAIT = 0.9, CLIMB = 2.2, SMILE = 1.6
const random = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

export function createWorld(canvas: HTMLCanvasElement, stats: PlaceStats[], onTap: (at: XY, where: 'land' | 'far' | 'sea') => void) {
  const screen = canvas.getContext('2d')!
  const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const ground = document.createElement('canvas'), streets = document.createElement('canvas')

  // Shapes in kilometres
  const shape = (rings: number[][][]) => {
    const path = new Path2D()
    for (const ring of rings) { ring.forEach(([lon, lat], i) => { const [x, y] = project(lon, lat); if (i) path.lineTo(x, y); else path.moveTo(x, y) }); path.closePath() }
    return path
  }
  const lines = (packed: number[][]) => {
    const path = new Path2D()
    for (const line of packed) unpack(line).forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
    return path
  }
  const land = shape(shapes.land), province = shape(shapes.province)
  const network = [lines(roads.minor), lines(roads.middle), lines(roads.major)]
  const stations = roads.stations.map(([lon, lat]) => project(lon, lat))
  const probe = document.createElement('canvas').getContext('2d')!
  const whatIs = ([x, y]: XY) => (!probe.isPointInPath(land, x, y) ? 'sea' : probe.isPointInPath(province, x, y) ? 'land' : 'far')

  // Houses gather where the rescues are, trees fill the rest.
  const scenery: { x: number; y: number; art: readonly [art.Sprite, art.Sprite] }[] = []
  const plant = (at: XY, sprite: readonly [art.Sprite, art.Sprite]) => { if (whatIs(at) === 'land') scenery.push({ x: at[0], y: at[1], art: sprite }) }
  for (const s of stats) {
    if (!s.at) continue
    const [x, y] = project(s.at[1], s.at[0])
    const count = 1 + Math.min(5, Math.floor(s.count / 25))
    for (let i = 0; i < count; i++) {
      const seed = s.index * 13 + i, turn = random(seed) * 6.28, far = 0.35 + random(seed + 0.5) * 0.9
      plant([x + Math.cos(turn) * far, y + Math.sin(turn) * far], art.houses[Math.floor(random(seed + 0.7) * 3)])
    }
  }
  const towns = scenery.slice()
  for (let i = 0; i < 5200; i++) {
    const at: XY = [random(i + 9000) * 200, random(i + 20000) * 172]
    if (towns.some((t) => Math.abs(t.x - at[0]) < 1.1 && Math.abs(t.y - at[1]) < 1.1)) continue
    plant(at, random(i + 5) < 0.4 ? art.tree : art.bush)
  }
  scenery.push({ x: project(27.1287, 38.4189)[0], y: project(27.1287, 38.4189)[1], art: art.tower })
  scenery.sort((a, b) => a.y - b.y)
  // Two ferry lines across the gulf
  const ferries = [[27.1245, 38.4185, 27.1165, 38.4535], [27.0705, 38.4125, 27.0925, 38.4515]].map(([a, b, c, d]) => [project(a, b), project(c, d)] as const)

  // Camera: the middle of the picture in kilometres, and picture pixels per kilometre
  const home: XY = [...project(27.13, 38.425)]
  let eye: XY = [...home]
  let zoom = 1
  let goal: XY | null = null
  let handsOff = 0 // seconds until the camera may move by itself again
  let pixel = 3, width = 1, height = 1, stale = true
  const scale = () => ((width * pixel > 900 ? 25 : 19) * zoom) / pixel
  const toScreen = (x: number, y: number): XY => [(x - eye[0]) * scale() + width / 2, (y - eye[1]) * scale() + height * middle()]
  const toWorld = (px: number, py: number): XY => [(px / pixel - width / 2) / scale() + eye[0], (py / pixel - height * middle()) / scale() + eye[1]]
  const middle = () => (width * pixel < 600 ? 0.42 : 0.5)

  let colours = sky(720, 420, 1080)
  let shown: number | null = null
  let classes = new Uint8Array(0), streetClasses = new Uint8Array(0)

  /** Draws every kind of ground as a hard-edged mask, so that no blurred pixels appear. */
  function survey() {
    classes = new Uint8Array(width * height)
    streetClasses = new Uint8Array(width * height)
    paint.canvas.width = width
    paint.canvas.height = height
    const s = scale(), [ox, oy] = toScreen(0, 0)
    const layer = (into: Uint8Array, value: number, draw: () => void, limit = 127) => {
      paint.setTransform(1, 0, 0, 1, 0, 0)
      paint.clearRect(0, 0, width, height)
      paint.setTransform(s, 0, 0, s, ox, oy)
      draw()
      const { data } = paint.getImageData(0, 0, width, height)
      for (let i = 0; i < into.length; i++) if (data[i * 4 + 3] > limit) into[i] = value
    }
    paint.lineJoin = paint.lineCap = 'round'
    layer(classes, GROUND.shallow, () => { paint.lineWidth = 5 / s; paint.stroke(land) })
    layer(classes, GROUND.far, () => paint.fill(land))
    layer(classes, GROUND.land, () => { paint.save(); paint.clip(province); paint.fill(land); paint.restore() })
    network.forEach((path, i) => layer(streetClasses, GROUND.minor + i, () => { paint.lineWidth = [0.9, 1.1, 2][i] / s; paint.stroke(path) }, 90))
  }
  function colour(target: HTMLCanvasElement, from: Uint8Array, clear: boolean) {
    target.width = width
    target.height = height
    const c = target.getContext('2d')!
    const image = c.createImageData(width, height)
    for (let i = 0; i < from.length; i++) {
      if (clear && !from[i]) continue
      const [r, g, b] = colours.colours[from[i]]
      image.data[i * 4] = r; image.data[i * 4 + 1] = g; image.data[i * 4 + 2] = b; image.data[i * 4 + 3] = 255
    }
    c.putImageData(image, 0, 0)
  }

  const missions: Running[] = []
  const put = (sprite: art.Sprite, x: number, y: number) => screen.drawImage(sprite, Math.round(x), Math.round(y))
  const rect = (fill: string, x: number, y: number, w: number, h: number) => { screen.fillStyle = fill; screen.fillRect(Math.round(x), Math.round(y), w, h) }

  function drawMission(m: Running, time: number) {
    const [cx, cy] = toScreen(...m.at)
    const night = colours.night ? 1 : 0
    const driveEnd = WAIT + m.drive, climbEnd = driveEnd + CLIMB
    const climbed = m.clock - driveEnd
    // The cat waits in its tree, comes down with the firefighter and then sits beside it.
    put(art.tree[night], cx - 5, cy - 12)
    const down = climbed < CLIMB / 2 ? 0 : Math.min(1, (climbed - CLIMB / 2) / (CLIMB / 2))
    const parked = [cx - 24, cy - 9] as const
    if (m.clock >= driveEnd && m.clock < climbEnd + SMILE) {
      const reach = Math.min(1, climbed / 0.7) * (m.clock > climbEnd ? Math.max(0, 1 - (m.clock - climbEnd) / 0.5) : 1)
      const x0 = parked[0] + 9, y0 = parked[1] + 1, steps = Math.round(16 * reach)
      for (let i = 0; i < steps; i++) { const x = x0 + (i * 14) / 16, y = y0 - (i * 9) / 16; rect(i % 3 ? '#e9c46a' : '#ffffff', x, y, 1, 2) }
      if (climbed > 0.7 && climbed < CLIMB) { const up = climbed < CLIMB / 2 ? (climbed - 0.7) / (CLIMB / 2 - 0.7) : 1 - down; put(art.firefighter, x0 + 13 * up - 2, y0 - 9 * up - 6) }
    }
    const cat = art.cats[m.coat]
    if (m.clock < driveEnd + CLIMB / 2) put(cat, cx - 4, cy - 19 + (Math.sin(time * 5) > 0.6 ? -1 : 0))
    else put(cat, cx - 4 + 10 * down, cy - 19 + 13 * down)
    if (m.clock < driveEnd && Math.sin(time * 7) > -0.6) put(art.alert, cx - 4, cy - 30)
    if (m.clock > climbEnd - 0.2 && m.clock < climbEnd + 2.4) put(art.heart, cx + 7, cy - 16 - (m.clock - climbEnd) * 5)

    // The truck
    const back = climbEnd + SMILE
    if (m.clock < WAIT) return
    let x = parked[0], y = parked[1], left = false
    if (m.clock < driveEnd || m.clock >= back) {
      const going = m.clock < driveEnd
      const share = going ? (m.clock - WAIT) / m.drive : 1 - (m.clock - back) / (m.drive * 1.6)
      if (share < 0) return
      const p = m.track.at(share)
      const [sx, sy] = toScreen(p.x, p.y)
      // Ease from the road to the parking spot over the last stretch.
      const near = Math.max(0, (share - 0.9) / 0.1)
      x = (sx - 7) * (1 - near) + x * near
      y = (sy - 8) * (1 - near) + y * near + (Math.floor(time * 10) % 2)
      left = going ? p.dx < 0 && near < 0.5 : p.dx > 0
    }
    put(left ? art.truckLeft : art.truck, x, y)
    if (m.clock < climbEnd) {
      const flash = Math.floor(time * 8) % 2
      const lx = left ? 14 - art.LIGHT[0] - 1 : art.LIGHT[0]
      rect(flash ? '#4cc9ff' : '#ff3b4e', x + lx, y + art.LIGHT[1] - 1, 2, 2)
      if (colours.night) { screen.globalAlpha = 0.25; rect(flash ? '#4cc9ff' : '#ff3b4e', x + lx - 4, y - 4, 10, 8); screen.globalAlpha = 1 }
    }
  }

  function draw(time: number) {
    if (stale) { survey(); shown = null; stale = false }
    if (shown !== colours.key) { colour(ground, classes, false); colour(streets, streetClasses, true); shown = colours.key }
    screen.imageSmoothingEnabled = false
    screen.drawImage(ground, 0, 0)
    // Glints on the water
    const [r, g, b] = colours.colours[GROUND.shallow]
    for (let i = 0; i < (width * height) / 700; i++) {
      const beat = Math.floor(time * 0.9 + random(i) * 5)
      const x = Math.floor(random(i * 3 + beat) * width), y = Math.floor(random(i * 7 + beat) * height)
      if (classes[y * width + x] === GROUND.sea && classes[y * width + x + 3] === GROUND.sea) rect(`rgb(${r},${g},${b})`, x, y, 3, 1)
    }
    const night = colours.night ? 1 : 0
    ferries.forEach(([a, b], i) => {
      const beat = (Math.sin(time * 0.12 + i * 2) + 1) / 2
      put(art.ferry[night], ...toScreen(a[0] + (b[0] - a[0]) * beat - 0.8, a[1] + (b[1] - a[1]) * beat))
    })
    const inside = (x: number, y: number) => x > -20 && y > -10 && x < width + 20 && y < height + 24
    for (const s of scenery) {
      const [x, y] = toScreen(s.x, s.y)
      if (inside(x, y)) put(s.art[night], x - s.art[0].width / 2, y - s.art[0].height)
    }
    screen.drawImage(streets, 0, 0)
    for (const s of stations) { const [x, y] = toScreen(...s); if (inside(x, y)) put(art.station[night], x - 4, y - 6) }
    for (const m of [...missions].sort((a, b) => a.at[1] - b.at[1])) drawMission(m, time)
  }

  const setPhase = (m: Running, phase: Phase) => { if (m.phase !== phase) { m.phase = phase; m.onPhase?.(phase) } }
  function advance(seconds: number) {
    for (const m of missions) {
      m.clock += seconds
      const arrive = WAIT + m.drive
      setPhase(m, m.clock < WAIT ? 'waiting' : m.clock < arrive ? 'driving' : m.clock < arrive + CLIMB ? 'climbing' : m.clock < arrive + CLIMB + SMILE ? 'saved' : 'home')
    }
    // Rescued cats stay a while; the oldest leave when there are many.
    while (missions.filter((m) => m.phase === 'home' && m.clock > WAIT + m.drive * 2.7 + CLIMB + SMILE).length > 14) missions.splice(missions.findIndex((m) => m.phase === 'home'), 1)
  }
  function moveCamera(seconds: number) {
    handsOff = Math.max(0, handsOff - seconds)
    if (!goal) return
    const gap = distance(eye, goal), step = 1 - Math.exp(-seconds * 3.2)
    eye = gap * scale() < 1 ? goal : [eye[0] + (goal[0] - eye[0]) * step, eye[1] + (goal[1] - eye[1]) * step]
    if (eye === goal) goal = null
    stale = true
  }

  let paused = false, before = 0, time = 0, visible = true
  function frame(now: number) {
    requestAnimationFrame(frame)
    const seconds = Math.min(0.1, (now - before) / 1000)
    if (seconds < 0.03 || !visible) { if (!visible) before = now; return }
    before = now
    if (!paused) { time += seconds; advance(seconds) }
    moveCamera(seconds)
    draw(time)
  }

  function resize() {
    const box = canvas.getBoundingClientRect()
    if (!box.width) return
    pixel = box.width > 1700 ? 4 : box.width < 600 ? 2.5 : 3
    width = canvas.width = Math.ceil(box.width / pixel)
    height = canvas.height = Math.ceil(box.height / pixel)
    stale = true
  }
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([e]) => { visible = e.isIntersecting }).observe(canvas)
  resize()
  requestAnimationFrame(frame)

  const move = (x: number, y: number) => {
    eye = [Math.max(10, Math.min(195, eye[0] + x)), Math.max(5, Math.min(170, eye[1] + y))]
    goal = null
    handsOff = 12
    stale = true
  }
  let drag: { x: number; y: number; moved: boolean } | null = null
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) { drag = { x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId) } })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 7) return
    drag = { x: e.clientX, y: e.clientY, moved: true }
    move(-dx / pixel / scale(), e.pointerType === 'touch' ? 0 : -dy / pixel / scale())
  })
  canvas.addEventListener('pointercancel', () => { drag = null })
  canvas.addEventListener('pointerup', (e) => {
    if (drag && !drag.moved) {
      const box = canvas.getBoundingClientRect()
      const at = toWorld(e.clientX - box.left, e.clientY - box.top)
      onTap(at, whatIs(at))
    }
    drag = null
  })
  canvas.addEventListener('keydown', (e) => {
    const step = 30 / pixel / scale()
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (by) { e.preventDefault(); move(by[0], by[1]) }
    if (e.key === 'Enter') onTap([...eye], whatIs(eye))
  })

  /** Moves only when the spot is out of sight, unless `always`. */
  function look(at: XY, always = false) {
    if (!always && handsOff) return
    const [x, y] = toScreen(...at)
    const side = width * pixel > 900 ? 0.16 : 0.12
    if (always || x < width * side || x > width * (1 - side) || y < height * 0.2 || y > height * 0.74) goal = distance(at, home) < 14 ? [...home] : [...at]
  }
  return {
    send(mission: Mission) {
      const at = mission.way.at(-1)!
      missions.push({ ...mission, track: track(mission.way), clock: 0, phase: 'waiting', at })
      mission.onPhase?.('waiting')
    },
    look,
    zoomBy(factor: number) { zoom = Math.max(0.4, Math.min(2.2, zoom * factor)); stale = true },
    setSky(minute: number, rise: number, set: number) { colours = sky(minute, rise, set) },
    pause(on: boolean) { paused = on },
    active: () => missions.filter((m) => m.phase !== 'home').length,
  }
}
