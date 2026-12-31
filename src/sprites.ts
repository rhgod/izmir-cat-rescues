/** Small pictures drawn as text: one character is one pixel, a dot is empty. */
const COLOURS: Record<string, string> = {
  R: '#d62839', r: '#8f1424', W: '#ffffff', w: '#bfe6f5', k: '#1d1b2e', y: '#e9c46a', g: '#8d99ae', G: '#5c677d',
  n: '#7a4a2b', N: '#54301a', l: '#5fa84a', L: '#3f8a3d', d: '#2c6a34', b: '#4361ee', s: '#f2c9a0', h: '#ff5d8f', c: '#f6e7c8', C: '#d9c199', a: '#d9643a', A: '#a8432a',
}
const NIGHT: Record<string, string> = {
  l: '#2f6256', L: '#234d4b', d: '#1a3a40', n: '#3d2f3a', N: '#2c2230', c: '#6b6f93', C: '#54587c', a: '#6b3f56', A: '#4f2e47', w: '#ffd84a',
}

export type Sprite = HTMLCanvasElement
function draw(rows: string[], swap: Record<string, string> = {}): Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(...rows.map((r) => r.length))
  canvas.height = rows.length
  const c = canvas.getContext('2d')!
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return
    c.fillStyle = swap[ch] ?? COLOURS[ch]
    c.fillRect(x, y, 1, 1)
  }))
  return canvas
}
export function flip(sprite: Sprite): Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = sprite.width
  canvas.height = sprite.height
  const c = canvas.getContext('2d')!
  c.scale(-1, 1)
  c.drawImage(sprite, -sprite.width, 0)
  return canvas
}
/** The same picture by day and by night. */
const both = (rows: string[]) => [draw(rows), draw(rows, NIGHT)] as const

const TRUCK = [
  'yyyyyyyyyyy....',
  '.y.y.y.y.y.gg..',
  'RRRRRRRRRRRRRR.',
  'RrrRrrRrrRkwwRk',
  'RrrRrrRrrRkwwwk',
  'WWWWWWWWWWRRRRR',
  'RRRRRRRRRRRRRRy',
  'RkkkRRRRRRkkkRR',
  '.kgk......kgk..',
  '.kkk......kkk..',
]
export const truck = draw(TRUCK)
export const truckLeft = flip(truck)
/** Where the flashing light sits on the truck. */
export const LIGHT = [11, 1] as const

const CAT = [
  'x.....x...',
  'xx...xx...',
  'xxxxxxx..t',
  'xexxxex..t',
  'xxxpxxx..t',
  '.xxxxx..tt',
  '.xmmxxxxt.',
  '.xmmxxxx..',
  '.xx.xx.x..',
]
export const COATS = [
  { name: 'sarman', x: '#f58a1f', t: '#c9651a', m: '#ffd9a3', e: '#1d1b2e' },
  { name: 'kara', x: '#2b2840', t: '#1d1b2e', m: '#4b4766', e: '#ffd84a' },
  { name: 'beyaz', x: '#ffffff', t: '#d8d8e6', m: '#f2f2fa', e: '#3a86c8' },
  { name: 'duman', x: '#8d99ae', t: '#5c677d', m: '#dfe5ee', e: '#1d1b2e' },
  { name: 'tekir', x: '#b08157', t: '#6f4a2c', m: '#ead2b4', e: '#1d1b2e' },
  { name: 'alaca', x: '#f3efe6', t: '#2b2840', m: '#f58a1f', e: '#1d1b2e' },
]
export const cats = COATS.map(({ x, t, m, e }) => draw(CAT, { x, t, m, e, p: '#ff8fab' }))

export const tree = both([
  '....lll....',
  '..llllLLl..',
  '.lllLLLLLl.',
  '.llLLLLLLL.',
  'llLLLLLLLLd',
  'lLLLLLLLLdd',
  'lLLLLLLLddd',
  '.LLLLLdddd.',
  '..LLddddd..',
  '....nN.....',
  '....nN.....',
  '....nN.....',
  '...nnNN....',
])
export const bush = both(['..lL..', '.lLLd.', 'lLLLdd', '..nN..'])
export const houses = [
  both(['..aaa..', '.aaaaA.', 'aaaaaAA', 'ccccccC', 'cwcwccC', 'ccccncC', 'ccccncC']),
  both(['aaaaaaA', 'ccccccC', 'cwcwcwC', 'ccccccC', 'cwcwcwC', 'ccccccC', 'cwcncwC', 'cccnccC']),
  both(['.aaaaaaaA', 'aaaaaaaAA', 'ccccccccC', 'cwcwcncwC', 'cccccnccC']),
]
export const station = both(['...RR....', 'RRRRRRRRR', 'WWWWWWWWW', 'WrrrWrrrW', 'WrrrWrrrW', 'WrrrWrrrW'])
export const tower = both([
  '...y...', '...c...', '..ccC..', '..ccC..', '.ccccC.', '..cWC..', '..cWC..', '..ccC..', '..cwC..', '..ccC..', '..cwC..', '..ccC..', '.ccccC.', '.cwcwC.', 'cccnccC', 'cccnccC',
])
export const ferry = both(['.....gg.......', '....WWWWW.....', '...WwWwWwW....', '..WWWWWWWWWW..', 'RRRRRRRRRRRRRR', '.kkkkkkkkkkkk.'])
export const firefighter = draw(['.yy.', 'yyyy', '.ss.', 'kkkk', 'ykky', '.kk.', '.k.k'])
export const heart = draw(['.hh.hh.', 'hWhhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'])
export const alert = draw(['kkkkkkk', 'kWWRWWk', 'kWWRWWk', 'kWWRWWk', 'kWWWWWk', 'kWWRWWk', 'kkkWkkk', '..kWk..', '...k...'])

export const NAMES = [
  'Boyoz', 'Gevrek', 'Kumru', 'Karamel', 'Duman', 'Boncuk', 'Pamuk', 'Zeytin', 'Tarçın', 'Limon', 'Gofret', 'Fındık', 'Fıstık', 'Köpük', 'Paşa', 'Mırmır',
  'Leblebi', 'Sütlaç', 'Bulut', 'Çakıl', 'Kömür', 'Nohut', 'Badem', 'Lokum', 'Pati', 'Turşu', 'Mercimek', 'Bıdık', 'Cimcime', 'Kestane', 'İncir', 'Kordon',
]
/** The records have no names or colours, so every record gets its own, always the same. */
export function invent(seed: number) {
  const n = Math.imul(seed + 1, 2654435761) >>> 0
  return { name: NAMES[(n >>> 8) % NAMES.length], coat: (n >>> 16) % COATS.length }
}
