import '@fontsource-variable/gabarito'
import './style.css'
import type { Packed } from '../scripts/pack.ts'
import { drawCard } from './card.ts'
import raw from './cats.json'
import { createMap } from './map.ts'
import { clock, emptyDays, izmirNow, onThisDay, placeStats, search, sun, totalDays, type PlaceStats, type Rescue } from './rescues.ts'
import { sky } from './sky.ts'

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

// Today in earlier years
let now = izmirNow()
let rescues: Rescue[] = []
let light = sun(now.month, now.day)
let minute = now.minute // the minute on screen
let live = true
let playing = 0
let picked: Rescue | undefined
let allShown = false // the log starts with the latest twelve

const map = createMap($<SVGSVGElement>('map'), stats, (r) => { stop(); live = false; picked = r; paint() })
const slider = $<HTMLInputElement>('slider')
const play = $<HTMLButtonElement>('play')
const back = $<HTMLButtonElement>('live')

function startDay() {
  rescues = onThisDay(data, now.month, now.day)
  light = sun(now.month, now.day)
  map.setRescues(rescues)
  const date = dayMonth.format(Date.UTC(2024, now.month - 1, now.day))
  const years = new Set(rescues.map((r) => r.date.getUTCFullYear())).size
  $('lead').textContent = rescues.length
    ? `Bugün ${date}. İzmir itfaiyesi önceki ${years} yılda, tam bugün, ${rescues.length} kez kedi kurtarmaya gitti. Her kedi, saati gelince haritada beliriyor.`
    : `Bugün ${date}. Önceki yıllarda bu güne ait kedi kurtarma kaydı yok.`
  $('log-title').textContent = `${date} tutanağı`
  allShown = false
  log()
}

function paint() {
  const colours = sky(minute, light.rise, light.set)
  const root = document.documentElement
  root.style.setProperty('--sea', colours.sea)
  root.style.setProperty('--land', colours.land)
  root.style.setProperty('--far', colours.far)
  root.classList.toggle('dark', colours.dark)
  root.classList.toggle('night', colours.night)

  const past = rescues.filter((r) => r.minute <= minute)
  if (!picked || picked.minute > minute) picked = past.at(-1)
  map.show(minute, picked)
  $('clock').textContent = clock(minute)
  $('count').textContent = rescues.length && past.length === rescues.length ? `${rescues.length} kaydın tamamı` : `${rescues.length} kaydın ${past.length} tanesi`
  slider.value = String(Math.floor(minute))
  slider.setAttribute('aria-valuetext', clock(minute))
  back.hidden = live
  play.textContent = playing ? 'Durdur' : 'Günü baştan oynat'

  const caption = $('caption')
  if (!picked) { caption.replaceChildren(make('span', rescues.length ? 'Bu saate kadar kayıt yok.' : '')); return }
  const speed = picked.arrival > 0 ? `Ekip ${picked.arrival} dakikada vardı.` : ''
  caption.replaceChildren(make('strong', where(picked)), make('span', `${picked.date.getUTCFullYear()}, saat ${clock(picked.minute)}. ${speed}`))
}

function stop() { cancelAnimationFrame(playing); playing = 0 }

play.addEventListener('click', () => {
  if (playing) { stop(); paint(); return }
  live = false
  minute = 0
  picked = undefined
  let before = performance.now()
  const step = (time: number) => {
    minute += ((time - before) / 1000) * 48 // the whole day in half a minute
    before = time
    picked = rescues.filter((r) => r.minute <= minute).at(-1)
    if (minute >= 1439) { minute = 1439; playing = 0 } else playing = requestAnimationFrame(step)
    paint()
  }
  playing = requestAnimationFrame(step)
  paint()
})
slider.addEventListener('input', () => { stop(); live = false; minute = Number(slider.value); picked = undefined; paint() })
back.addEventListener('click', () => { stop(); live = true; picked = undefined; tick(); play.focus() })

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
  if (live) { minute = now.minute; picked = undefined }
  if (newDay) startDay()
  else if (newMinute) log()
  if (live || newDay) paint()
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
paint()
list()
const linked = stats.find((s) => slug(s) === decodeURIComponent(location.hash.slice(1)))
if (linked) open(linked)
setInterval(tick, 5_000)
