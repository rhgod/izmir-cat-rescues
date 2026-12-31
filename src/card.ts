import type { PlaceStats } from './rescues.ts'
import { cats, invent } from './sprites.ts'

const number = new Intl.NumberFormat('tr-TR')

/** Draws the neighbourhood's result as a 1080 × 1080 picture to share. */
export async function drawCard(s: PlaceStats, total: number): Promise<Blob> {
  await document.fonts.load('100px "Jersey 15"', 'İzmirşğı')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1080
  const c = canvas.getContext('2d')!
  const font = (size: number) => { c.font = `${size}px "Jersey 15", sans-serif` }
  c.fillStyle = '#16235c'
  c.fillRect(0, 0, 1080, 1080)

  // One cat per record, packed as tightly as the number asks for.
  const columns = Math.max(3, Math.ceil(Math.sqrt(s.count * 2.1)))
  const cell = 936 / columns
  c.imageSmoothingEnabled = false
  for (let i = 0; i < s.count; i++) {
    const size = cell * 0.8
    c.drawImage(cats[invent(s.index * 7 + i).coat], 72 + (i % columns) * cell, 72 + Math.floor(i / columns) * cell, size, size * 0.9)
  }

  c.fillStyle = '#fff'
  let size = 166
  do font(size -= 6); while (c.measureText(s.name).width > 936)
  c.fillText(s.name, 72, 740)
  font(60)
  c.fillText(`${s.district}, İzmir`, 72, 806)
  font(66)
  c.fillText(`${number.format(s.count)} kedi kurtarma kaydı`, 72, 906)
  c.fillText(`${number.format(total)} mahalle içinde ${s.rank}. sırada`, 72, 968)
  font(40)
  c.fillText("İzmir’in kurtarılan kedileri, İzmir Büyükşehir Belediyesi açık verisi", 72, 1028)
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('No image'))), 'image/png'))
}
