import '@fontsource-variable/gabarito'
import '@fontsource/jersey-15'
import './style.css'
import type { Packed } from '../scripts/pack.ts'
import { drawCard } from './card.ts'
import raw from './cats.json'
import { createGame, rescued } from './game.ts'
import { detour, distance, project, routeTo, type XY } from './geo.ts'
import { clock, emptyDays, izmirNow, onThisDay, placeStats, search, sun, totalDays, type PlaceStats, type Rescue } from './rescues.ts'
import { sky } from './sky.ts'
import { meow, siren, sound } from './sound.ts'
import { invent } from './sprites.ts'
import { createWorld } from './world.ts'

const data = raw as unknown as Packed
const stats = placeStats(data)
const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T
const number = new Intl.NumberFormat('tr-TR')
const long = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayMonth = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const weekday = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', timeZone: 'UTC' })
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  return node
}
const where = (r: Rescue) => (r.place < 0 ? 'Mahallesi yazılmamış' : `${stats[r.place].name}, ${stats[r.place].district}`)

// The show: rescues made on this day in earlier years, one after the other
let now = izmirNow()
let rescues: Rescue[] = []
let allShown = false // the log starts with the latest twelve

const stage = { month: now.month, day: now.day, cast: [] as Rescue[], next: 0, minute: now.minute, wait: 0, gap: 1, from: 0, to: 0 }
let light = sun(now.month, now.day)
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
let saved = 0
let speaker = 0 // the newest call-out owns the message box

const say = (title: string, text: string) => { $('say-title').textContent = title; $('say-text').textContent = text }
const world = createWorld($<HTMLCanvasElement>('map'), stats, (at, where) => {
  if (where === 'sea') return say('Miyav!', 'Kediler suyu sevmez. Karaya bırak.')
  if (where === 'far') return say('Orası İzmir değil', 'Kediyi il sınırının içine bırak, itfaiye yetişsin.')
  send(at)
})

/** How long a truck is on screen for a drive: the real minutes, sped up, but never too brief to watch. */
const seconds = (minutes: number, length: number) => Math.max(2.2, Math.min(7, 1.2 + (minutes > 0 ? minutes * 0.55 : length * 0.5)))
function mission(way: XY[], drive: number, seed: number, title: string, text: string, end: string) {
  const { name, coat } = invent(seed)
  const id = ++speaker
  world.look(way.at(-1)!)
  world.send({
    way, drive, name, coat,
    onPhase(phase) {
      if (phase === 'saved') { saved++; $('saved').textContent = number.format(saved); meow() }
      if (phase === 'driving') siren()
      if (id !== speaker) return
      if (phase === 'waiting') say(title, `${text} Ağaçta bir kedi var!`)
      if (phase === 'driving') say(title, `${text} İtfaiye yolda.`)
      if (phase === 'climbing') say(title, `${text} Merdiven uzanıyor.`)
      if (phase === 'saved') say(`${name} kurtarıldı!`, end)
    },
  })
}
function perform(r: Rescue) {
  const place = stats[r.place]
  if (!place?.at) return
  // A neighbourhood that is newer than the routes borrows the way to its neighbour.
  const way = routeTo(place.district, place.name) ?? wayTo(project(place.at[1], place.at[0])).way
  const text = `${r.date.getUTCFullYear()}, saat ${clock(r.minute)}.`
  mission(way, seconds(r.arrival, 0), r.id, where(r), text, r.arrival > 0 ? `${where(r)}. Ekip ${r.arrival} dakikada vardı.` : `${where(r)}.`)
}
/** The way to any spot, from the station that serves the nearest neighbourhood. */
const served = stats.filter((s) => s.at && routeTo(s.district, s.name))
function wayTo(at: XY) {
  const gap = (s: PlaceStats) => distance(project(s.at![1], s.at![0]), at)
  const near = served.reduce((a, b) => (gap(b) < gap(a) ? b : a))
  return { near, way: detour(routeTo(near.district, near.name)!, at) }
}
/** A cat the visitor put on the map. */
function send(at: XY) {
  const { near, way } = wayTo(at)
  const length = way.slice(1).reduce((sum, p, i) => sum + distance(way[i], p), 0)
  mission(way, seconds(0, length), Math.floor(Math.random() * 1e6), `${near.name} yakınları, ${near.district}`, 'Bu kediyi sen bıraktın.', 'İhbarın için teşekkürler.')
  stage.wait = Math.max(stage.wait, 3)
}

function setDay(month: number, day: number, minute: number) {
  Object.assign(stage, { month, day, minute, cast: onThisDay(data, month, day).filter((r) => r.place >= 0 && stats[r.place].at) })
  light = sun(month, day)
  stage.next = stage.cast.findIndex((r) => r.minute >= minute)
  if (stage.next < 0) stage.next = stage.cast.length
  cue()
}
/** Lets the clock run to the next call-out: long gaps pass quickly, but the sky always has time to turn. */
function cue() {
  stage.from = stage.minute
  stage.to = stage.cast[stage.next]?.minute ?? 1440
  stage.gap = stage.wait = Math.max(1.9, Math.min(4.6, (stage.to - stage.from) / 26))
}
function play() {
  if (paused || document.hidden || dialog.open) return
  stage.wait -= 0.1
  stage.minute = stage.from + (stage.to - stage.from) * (1 - Math.max(0, Math.min(stage.wait, stage.gap)) / stage.gap)
  if (stage.wait <= 0) {
    const r = stage.cast[stage.next]
    if (r) { stage.next++; perform(r); cue() } else {
      const tomorrow = new Date(Date.UTC(2024, stage.month - 1, stage.day + 1))
      setDay(tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate(), 0)
    }
  }
  paint()
}
function paint() {
  $('clock').textContent = clock(Math.min(1439, stage.minute))
  $('date').textContent = dayMonth.format(Date.UTC(2024, stage.month - 1, stage.day))
  world.setSky(stage.minute, light.rise, light.set)
}

const pause = $<HTMLButtonElement>('pause')
function setPaused(on: boolean) { paused = on; world.pause(on); pause.textContent = on ? 'Oynat' : 'Durdur' }
pause.addEventListener('click', () => setPaused(!paused))
const noise = $<HTMLButtonElement>('sound')
noise.addEventListener('click', () => { sound.on = !sound.on; noise.setAttribute('aria-pressed', String(sound.on)); noise.textContent = sound.on ? 'Sesi kapat' : 'Sesi aç'; if (sound.on) meow() })
$('in').addEventListener('click', () => world.zoomBy(1.35))
$('out').addEventListener('click', () => world.zoomBy(1 / 1.35))

const dialog = $<HTMLDialogElement>('game')
const game = createGame(dialog, () => {
  const choice = rescues.filter((r) => r.place >= 0)
  const r = choice[Math.floor(Math.random() * choice.length)]
  if (!r) return { ...invent(Math.floor(Math.random() * 1e6)), story: '' }
  return { ...invent(r.id), story: `${long.format(r.date)} günü ${where(r)} için gelen ihbarın kedisiydi.` }
}, () => sky(now.minute, sun(now.month, now.day).rise, sun(now.month, now.day).set).night, badge)
function badge() { const n = rescued().length; $('play').textContent = n ? `Sen de bir kedi kurtar (${n})` : 'Sen de bir kedi kurtar' }
$('play').addEventListener('click', () => game.open())
$('game-close').addEventListener('click', () => dialog.close())
dialog.addEventListener('close', () => $('play').focus())

function startDay() {
  rescues = onThisDay(data, now.month, now.day)
  $('log-title').textContent = `${dayMonth.format(Date.UTC(2024, now.month - 1, now.day))} tutanağı`
  allShown = false
  log()
}

$('more').addEventListener('click', () => { allShown = true; log() })

function log() {
  const past = rescues.filter((r) => r.minute <= now.minute).reverse()
  const left = rescues.length - past.length
  $('log-left').textContent = !rescues.length
    ? ''
    : left ? `Saat ${clock(now.minute)}. Gün bitmeden ${left} kayıt daha var.` : `Saat ${clock(now.minute)}. Bugünün kayıtları tamam.`
  const shown = allShown ? past : past.slice(0, 12)
  $('more').hidden = shown.length === past.length
  $('more').textContent = `${past.length} kaydın hepsini göster`
  $('log').replaceChildren(...shown.map((r) => {
    const row = make('li')
    const time = make('span', clock(r.minute), 'time')
    const text = make('div')
    text.append(make('strong', where(r)), make('span', `${r.date.getUTCFullYear()} yılında${r.arrival > 0 ? `, ekip ${r.arrival} dakikada vardı` : ''}`))
    if (r.again) text.append(make('em', 'Aynı gün bu mahalleye daha önce de gidilmiş. Aynı kedi mi, bilmiyoruz.'))
    row.append(time, text)
    return row
  }))
}

function tick() {
  const next = izmirNow()
  const newDay = next.day !== now.day
  const newMinute = next.minute !== now.minute
  now = next
  if (newDay) startDay()
  else if (newMinute) log()
}

// Neighbourhood search
const input = $<HTMLInputElement>('search')
const results = $('results')
const card = $('card')
const located = stats.length

function option(s: PlaceStats) {
  const item = make('li')
  const button = make('button')
  button.type = 'button'
  button.append(make('strong', s.name), make('span', s.district), make('b', number.format(s.count)))
  button.addEventListener('click', () => open(s))
  item.append(button)
  return item
}

function list() {
  const query = input.value.trim()
  const found = query ? search(stats, query) : [...stats].sort((a, b) => b.count - a.count)
  $('results-title').textContent = !query
    ? 'En çok kaydı olan beş mahalle'
    : found.length ? `${number.format(found.length)} mahalle bulundu` : 'Bu mahalle için kedi kaydı yok. Kedileri ya çok uslu ya da çok iyi tırmanıyor.'
  results.replaceChildren(...found.slice(0, query ? 8 : 5).map(option))
}

const slug = (s: PlaceStats) => `${s.district}/${s.name}`
function open(s: PlaceStats, scroll = true) {
  history.replaceState(null, '', `#${encodeURIComponent(slug(s))}`)
  $('card-name').textContent = s.name
  $('card-district').textContent = `${s.district}, İzmir`
  $('card-count').textContent = number.format(s.count)
  const facts = [
    `${number.format(located)} mahalle içinde ${s.rank}. sırada.`,
    s.districtSize > 1 ? `${s.district} ilçesindeki ${s.districtSize} mahalle içinde ${s.districtRank}. sırada.` : '',
    s.count >= 20 ? `En hareketli saati ${clock(s.busiestHour * 60)} ile ${clock(((s.busiestHour + 1) % 24) * 60)} arası.` : '',
    `Son kayıt ${long.format(s.last)}.`,
  ]
  $('card-facts').replaceChildren(...facts.filter(Boolean).map((f) => make('li', f)))
  $('share-status').textContent = ''
  card.hidden = false
  $('share').onclick = () => share(s)
  $('visit').hidden = !s.at
  $('visit').onclick = () => {
    const at = project(s.at![1], s.at![0])
    $('map').scrollIntoView({ block: 'start', behavior: 'smooth' })
    world.look(at, true)
    if (paused) setPaused(false)
    send(at)
  }
  if (scroll) card.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

async function share(s: PlaceStats) {
  const status = $('share-status')
  try {
    const blob = await drawCard(s, located)
    const file = new File([blob], 'izmirin-kurtarilan-kedileri.png', { type: 'image/png' })
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: `${s.name}: ${number.format(s.count)} kedi kurtarma kaydı`, url: location.href })
      return
    }
    const link = make('a')
    link.href = URL.createObjectURL(blob)
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    status.textContent = 'Görsel indirildi.'
  } catch (error) {
    if ((error as Error).name !== 'AbortError') status.textContent = 'Görsel hazırlanamadı. Sayfayı yenileyip yeniden dene.'
  }
}
input.addEventListener('input', () => { card.hidden = true; list() })

// Days without cats
const none = emptyDays(data)
const days = totalDays(data)
const calm = Math.round((Date.parse(data.to) - none.at(-1)!.getTime()) / 86_400_000)
$('empty-title').textContent = `${number.format(days)} günde yalnızca ${none.length} kedisiz gün`
$('empty').replaceChildren(...[...none].reverse().map((d) => {
  const item = make('li')
  item.append(make('strong', long.format(d)), make('span', weekday.format(d)))
  return item
}))
$('empty-note').textContent = `Sonuncusundan sonra, verinin bittiği ${long.format(Date.parse(data.to))} tarihine kadar ${calm} gün boyunca her gün en az bir kedi kaydı var.`
$('total').textContent = number.format(data.rescues.length)
$('span').textContent = `${long.format(Date.parse(data.from))} ile ${long.format(Date.parse(data.to))} arasını`
$('hidden').textContent = number.format(data.rescues.filter((r) => r[4]).length)
$('unplaced').textContent = number.format(data.rescues.filter((r) => r[2] < 0 || data.places[r[2]][2] === null).length)

startDay()
// Begin with the latest rescue that has already happened today, so that a truck leaves right away.
const latest = rescues.filter((r) => r.minute <= now.minute && r.place >= 0 && stats[r.place].at).at(-1)
setDay(now.month, now.day, latest?.minute ?? now.minute)
if (latest) stage.wait = 0.3
setPaused(paused)
if (paused) say("İzmir'de bir kedi mahsur", 'Oynat düğmesine bas, itfaiyeler yola çıksın.')
badge()
paint()
setInterval(play, 100)
list()
const linked = stats.find((s) => slug(s) === decodeURIComponent(location.hash.slice(1)))
if (linked) open(linked)
setInterval(tick, 5_000)
