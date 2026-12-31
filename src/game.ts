import { cheer, click, meow, purr } from './sound.ts'
import * as art from './sprites.ts'

export interface Stray { name: string; coat: number; story: string }
type Step = 'ladder' | 'pet' | 'down' | 'done'

const W = 190, H = 170, GROUND = 150
const FOOT = [68, 134] as const // where the ladder starts
const LIMB = 90 // where the tip of the branch is
const CLOSE = 5 // how far off the ladder may be, in pixels
const KEEP = 'izmir-kedileri'

export function rescued(): [name: string, coat: number][] {
  try {
    const list = JSON.parse(localStorage.getItem(KEEP) ?? '[]')
    return Array.isArray(list) ? list.filter((c) => typeof c?.[0] === 'string' && art.cats[c[1]]) : []
  } catch { return [] }
}
function remember(stray: Stray) {
  try { localStorage.setItem(KEEP, JSON.stringify([...rescued(), [stray.name, stray.coat]].slice(-60))) } catch { /* the cat is safe anyway */ }
}

/** "Save a cat yourself": raise the ladder to the branch, then calm the cat down. Nobody can lose. */
export function createGame(dialog: HTMLDialogElement, next: () => Stray, night: () => boolean, changed: () => void) {
  const find = <T extends Element = HTMLElement>(id: string) => dialog.querySelector(`#${id}`) as unknown as T
  const canvas = find<HTMLCanvasElement>('game-scene')
  const c = canvas.getContext('2d')!
  canvas.width = W
  canvas.height = H
  const say = find('game-say'), act = find<HTMLButtonElement>('game-act'), again = find<HTMLButtonElement>('game-again'), album = find('game-album')

  let stray: Stray
  let step: Step = 'ladder'
  let branch = 60 // height of the branch on the picture
  let length = 0, holding = false, trust = 0, lastTouch = 0, clock = 0, shiver = 0
  let hearts: { x: number; y: number; age: number }[] = []
  let running = 0

  const goal = () => Math.hypot(LIMB - FOOT[0], branch - FOOT[1])
  const speak = (text: string) => { say.textContent = text }

  function start() {
    stray = next()
    step = 'ladder'
    branch = 48 + Math.round(Math.random() * 46)
    length = 10
    holding = false
    trust = shiver = clock = 0
    hearts = []
    speak('Ağaçta bir kedi var. Merdiveni dalına kadar uzat.')
    act.textContent = 'Basılı tut, merdiven uzasın'
    act.hidden = false
    again.hidden = true
    meow()
  }

  function press() {
    if (step === 'ladder') holding = true
    if (step === 'pet') {
      const now = performance.now(), quick = now - lastTouch < 420
      lastTouch = now
      if (quick) { trust = Math.max(0, trust - 1); shiver = 0.4; speak('Yavaş yavaş. Biraz ürktü.'); return }
      trust++
      hearts.push({ x: LIMB + Math.random() * 12, y: branch - 18, age: 0 })
      purr()
      speak(['', 'Kulaklarını indirdi.', 'Sana doğru bir adım attı.', 'Mırlamaya başladı.'][trust] ?? '')
      if (trust >= 4) { step = 'down'; clock = 0; act.hidden = true; speak(`${stray.name} kucağına atladı.`); meow() }
    }
  }
  function release() {
    if (!holding) return
    holding = false
    const off = length - goal()
    if (Math.abs(off) <= CLOSE) {
      length = goal()
      step = 'pet'
      lastTouch = 0
      speak('Tam yerinde! Kedi biraz ürkek. Yavaşça sev.')
      act.textContent = 'Sev'
      cheer()
    } else speak(off < 0 ? 'Az kaldı, biraz daha uzat.' : 'Biraz uzun oldu. Merdiven geri çekiliyor, yine dene.')
  }

  function finish() {
    step = 'done'
    remember(stray)
    changed()
    speak(`${stray.name} güvende! ${stray.story}`)
    again.hidden = false
    again.focus()
    showAlbum()
    cheer()
  }
  function showAlbum() {
    const list = rescued()
    find('game-album-title').textContent = list.length ? `Kurtardığın kediler: ${list.length}` : ''
    album.replaceChildren(...list.slice(-12).map(([name, coat]) => {
      const item = document.createElement('li'), picture = document.createElement('img')
      picture.src = art.cats[coat].toDataURL()
      picture.alt = ''
      item.append(picture, name)
      return item
    }))
  }

  const put = (sprite: art.Sprite, x: number, y: number, size = 1) => c.drawImage(sprite, Math.round(x), Math.round(y), sprite.width * size, sprite.height * size)
  const box = (fill: string, x: number, y: number, w: number, h: number) => { c.fillStyle = fill; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }
  function draw(time: number) {
    const dark = night(), n = dark ? 1 : 0
    const blob = (fill: string, x: number, y: number, r: number) => { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); box(fill, x - w, y + dy, w * 2, 1) } }
    c.imageSmoothingEnabled = false
    box(dark ? '#16235c' : '#a5e0f0', 0, 0, W, H)
    if (dark) for (let i = 0; i < 26; i++) box('#ffffff', (i * 53) % W, (i * 31) % 84, 1, 1)
    blob(dark ? '#ffeeb0' : '#ffe06b', 24, 22, 8)
    // Hills across the gulf, the water, the near shore
    for (let x = 0; x < W; x++) { const h = Math.round(9 + 5 * Math.sin(x / 17) + 4 * Math.sin(x / 7 + 2)); box(dark ? '#24396e' : '#7fb8a4', x, 100 - h, 1, h) }
    box(dark ? '#1f3070' : '#4fb3d9', 0, 100, W, 24)
    put(art.ferry[n], ((time * 4) % (W + 30)) - 20, 103)
    box(dark ? '#28465f' : '#a5d168', 0, 124, W, H - 124)
    box(dark ? '#3d5877' : '#d9cf97', 0, GROUND, W, 11)
    put(art.houses[0][n], 4, 118, 2)
    put(art.houses[1][n], 168, 116, 2)
    put(art.tower[n], 24, 92, 2)

    // The tree
    const wood = dark ? '#3d2f3a' : '#7a4a2b', shade = dark ? '#2c2230' : '#54301a'
    const [leaf, mid, deep] = dark ? ['#2f6256', '#234d4b', '#1a3a40'] : ['#5fa84a', '#3f8a3d', '#2c6a34']
    blob(deep, 136, 36, 27); blob(deep, 116, 24, 17); blob(mid, 132, 30, 24); blob(mid, 152, 44, 15); blob(leaf, 124, 20, 14); blob(leaf, 140, 28, 11)
    box(wood, 129, 50, 9, GROUND - 48); box(shade, 135, 50, 3, GROUND - 48)
    box(wood, 88, branch, 44, 4); box(shade, 88, branch + 3, 44, 1)
    blob(mid, 88, branch + 3, 4); blob(leaf, 110, branch - 2, 4)

    // Truck and ladder
    put(art.truck, 42, GROUND - 13, 2)
    const flash = Math.floor(time * 6) % 2
    box(flash ? '#4cc9ff' : '#ff3b4e', 42 + 22, GROUND - 14, 4, 3)
    const far = goal(), ux = (LIMB - FOOT[0]) / far, uy = (branch - FOOT[1]) / far
    for (let i = 0; i < length; i++) {
      const x = FOOT[0] + ux * i, y = FOOT[1] + uy * i
      box('#e9c46a', x - 2, y, 1, 1); box('#e9c46a', x + 3, y, 1, 1)
      if (i % 4 === 0) box('#ffffff', x - 1, y, 4, 1)
    }
    // Firefighter and cat
    const climbed = step === 'ladder' ? 0 : step === 'pet' ? Math.min(1, clock / 1.1) : step === 'down' ? 1 - Math.min(1, Math.max(0, clock - 0.5) / 1.8) : 0
    const fx = FOOT[0] + (LIMB - FOOT[0]) * climbed * 0.9 - 4, fy = FOOT[1] + (branch - FOOT[1]) * climbed * 0.9 - 12 + (step === 'ladder' || step === 'done' ? 14 : 0)
    if (step !== 'done') put(art.firefighter, step === 'ladder' ? 78 : fx, step === 'ladder' ? GROUND - 12 : fy, 2)
    else put(art.firefighter, 78, GROUND - 12, 2)
    const cat = art.cats[stray.coat]
    const wobble = shiver > 0 ? Math.round(Math.sin(time * 60)) : 0
    if (step === 'ladder' || step === 'pet') put(cat, 92 + wobble - trust, branch - 18 + (Math.sin(time * 4) > 0.8 ? -1 : 0), 2)
    else if (step === 'down') put(cat, fx + 5, fy - 10, 2)
    else put(cat, 97, GROUND - 14 + (Math.sin(time * 6) > 0.5 ? -1 : 0), 2)
    for (const h of hearts) { c.globalAlpha = Math.max(0, 1 - h.age / 1.4); put(art.heart, h.x, h.y - h.age * 16); c.globalAlpha = 1 }
  }

  let before = 0
  function frame(now: number) {
    running = requestAnimationFrame(frame)
    const seconds = Math.min(0.05, (now - before) / 1000)
    before = now
    clock += seconds
    shiver = Math.max(0, shiver - seconds)
    hearts.forEach((h) => { h.age += seconds })
    hearts = hearts.filter((h) => h.age < 1.4)
    if (step === 'ladder') {
      if (holding && length < 125) { const from = length; length = Math.min(125, length + seconds * 34); if (Math.floor(length / 5) > Math.floor(from / 5)) click(length) }
      else if (!holding && length > goal() + CLOSE) length = Math.max(goal() * 0.6, length - seconds * 90)
    }
    if (step === 'down' && clock > 2.4) finish()
    if (step === 'done' && Math.random() < seconds * 2) hearts.push({ x: 94 + Math.random() * 18, y: GROUND - 22, age: 0 })
    draw(now / 1000)
  }
  for (const target of [act, canvas]) {
    target.addEventListener('pointerdown', (e) => { if ((e as PointerEvent).button === 0) press() })
    target.addEventListener('contextmenu', (e) => e.preventDefault())
  }
  addEventListener('pointerup', release)
  addEventListener('pointercancel', release)
  act.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press() } })
  act.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); release() } })
  act.addEventListener('blur', release)
  again.addEventListener('click', () => { start(); act.focus() })
  dialog.addEventListener('close', () => { cancelAnimationFrame(running); running = 0; holding = false })

  return {
    open() {
      showAlbum()
      start()
      dialog.showModal()
      act.focus()
      if (!running) running = requestAnimationFrame(frame)
    },
  }
}
