import shapes from './map.json'
import { clock, type PlaceStats, type Rescue } from './rescues.ts'

const NS = 'http://www.w3.org/2000/svg'
const KX = 87.2, KY = 111.2 // kilometres per degree around İzmir
const project = (lon: number, lat: number) => [(lon - 26.2) * KX, (39.42 - lat) * KY] as const
const PROVINCE = { width: 200, height: 176 } // kilometres

const el = <K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>, parent?: Element) => {
  const node = document.createElementNS(NS, name)
  for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, String(v))
  parent?.append(node)
  return node
}
const outline = (rings: number[][][]) =>
  rings.map((r) => 'M' + r.map(([lon, lat]) => project(lon, lat).map((v) => v.toFixed(2)).join(' ')).join('L') + 'Z').join('')

const FACE = 'M-9 1C-9.6-3-9.4-8.5-8.2-10.4C-6-9.8-4-8-3-7C-1-7.6 1-7.6 3-7C4-8 6-9.8 8.2-10.4C9.4-8.5 9.6-3 9 1C8.6 5.6 4.8 8 0 8S-8.6 5.6-9 1Z'

export function createMap(svg: SVGSVGElement, stats: PlaceStats[], onPick: (rescue: Rescue) => void) {
  const land = outline(shapes.land)
  const defs = el('defs', {}, svg)
  el('path', { d: outline(shapes.province) }, el('clipPath', { id: 'province' }, defs))
  el('path', { d: land, class: 'far' }, svg)
  el('path', { d: land, class: 'land', 'clip-path': 'url(#province)' }, svg)
  const dots = el('g', { class: 'dots', 'aria-hidden': 'true' }, svg)
  for (const s of stats) {
    if (!s.at) continue
    const [cx, cy] = project(s.at[1], s.at[0])
    el('circle', { cx, cy, r: 0.22 + Math.sqrt(s.count) / 26 }, dots)
  }
  const cats = el('g', { class: 'cats' }, svg)

  let rescues: Rescue[] = []
  let nodes: SVGGElement[] = []
  let scale = 1

  function layout() {
    const { width, height } = svg.getBoundingClientRect()
    if (!width || !height) return
    const wide = width > 900
    const room = wide ? width * 0.66 : width
    scale = Math.min((height - 24) / PROVINCE.height, (room - 24) / PROVINCE.width)
    const x = PROVINCE.width + 12 / scale - (wide ? width : (width + PROVINCE.width * scale + 24) / 2) / scale
    const y = (PROVINCE.height - height / scale) / 2
    svg.setAttribute('viewBox', `${x} ${y} ${width / scale} ${height / scale}`)
    place()
  }

  /** Cats rescued close together would hide each other, so push them apart until they only huddle. */
  function place() {
    // In June a single day can hold 170 of them, so a crowd gets smaller cats.
    const crowd = Math.max(0.6, Math.min(1, Math.sqrt(45 / Math.max(1, rescues.length))))
    const size = Math.max(0.8, Math.min(1.25, scale / 3.6)) * crowd
    const gap = (18 * size) / scale
    const spots = rescues.map((r) => {
      const at = r.place < 0 ? null : stats[r.place].at
      return at ? [...project(at[1], at[0])] : null
    })
    for (let round = 0; round < 60; round++) {
      for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i], b = spots[j]
        if (!a || !b) continue
        let dx = b[0] - a[0], dy = b[1] - a[1]
        const distance = Math.hypot(dx, dy)
        if (distance >= gap) continue
        if (distance < 0.01) { dx = Math.cos(i * 2.4 + j); dy = Math.sin(i * 2.4 + j) } else { dx /= distance; dy /= distance }
        const push = (gap - distance) / 2
        a[0] -= dx * push; a[1] -= dy * push; b[0] += dx * push; b[1] += dy * push
      }
    }
    nodes.forEach((node, i) => {
      const spot = spots[i]
      if (spot) node.setAttribute('transform', `translate(${spot[0].toFixed(2)} ${spot[1].toFixed(2)}) scale(${(size / scale).toFixed(4)})`)
      else node.setAttribute('display', 'none')
    })
  }

  function setRescues(next: Rescue[]) {
    rescues = next
    cats.replaceChildren()
    nodes = rescues.map((r) => {
      const node = el('g', { class: 'cat', role: 'button', tabindex: -1 }, cats)
      const where = r.place < 0 ? '' : `, ${stats[r.place].name}`
      node.setAttribute('aria-label', `${r.date.getUTCFullYear()}, saat ${clock(r.minute)}${where}`)
      const face = el('g', { class: 'pop' }, node)
      el('circle', { r: 13, class: 'hit' }, face)
      el('path', { d: FACE, class: 'face' }, face)
      for (const x of [-3.7, 3.7]) {
        el('ellipse', { cx: x, cy: -0.4, rx: 2.3, ry: 2.5, class: 'eye' }, face)
        el('ellipse', { cx: x, cy: -0.4, rx: 0.75, ry: 2, class: 'pupil' }, face)
      }
      el('path', { d: 'M-1 3H1L0 4.2Z', class: 'nose' }, face)
      node.addEventListener('click', () => onPick(r))
      node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(r) } })
      return node
    })
    layout()
  }

  function show(minute: number, picked: Rescue | undefined) {
    rescues.forEach((r, i) => {
      const visible = r.minute <= minute
      nodes[i].classList.toggle('on', visible)
      nodes[i].classList.toggle('picked', r === picked)
      nodes[i].setAttribute('tabindex', visible ? '0' : '-1')
      nodes[i].setAttribute('aria-hidden', String(!visible))
    })
    const node = picked && nodes[rescues.indexOf(picked)]
    if (node && node !== cats.lastElementChild && !cats.contains(document.activeElement)) cats.append(node)
  }

  new ResizeObserver(layout).observe(svg)
  return { setRescues, show }
}
