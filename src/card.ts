import type { PlaceStats } from './rescues.ts'

const number = new Intl.NumberFormat('tr-TR')

/** Draws the neighbourhood's result as a 1080 × 1080 picture to share. */
export async function drawCard(s: PlaceStats, total: number): Promise<Blob> {
  await document.fonts.load('800 100px "Gabarito Variable"', 'İzmirşğı')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1080
  const c = canvas.getContext('2d')!
  const font = (weight: number, size: number) => { c.font = `${weight} ${size}px "Gabarito Variable", sans-serif` }
  c.fillStyle = '#14265a'
  c.fillRect(0, 0, 1080, 1080)

  // One pair of eyes per record, packed as tightly as the number asks for.
  const columns = Math.ceil(Math.sqrt(s.count * 2.1))
  const cell = Math.min(110, 936 / columns)
  c.fillStyle = '#ffd84a'
  for (let i = 0; i < s.count; i++) {
    const x = 72 + (i % columns) * cell, y = 72 + Math.floor(i / columns) * cell
    for (const dx of [0.3, 0.68]) {
      c.beginPath()
      c.ellipse(x + cell * dx, y + cell * 0.4, cell * 0.13, cell * 0.15, 0, 0, Math.PI * 2)
      c.fill()
    }
  }

  c.fillStyle = '#fff'
  let size = 118
  do font(800, size -= 6); while (c.measureText(s.name).width > 936)
  c.fillText(s.name, 72, 740)
  font(500, 46)
  c.fillText(`${s.district}, İzmir`, 72, 806)
  font(700, 50)
  c.fillText(`${number.format(s.count)} kedi kurtarma kaydı`, 72, 906)
  c.fillText(`${number.format(total)} mahalle içinde ${s.rank}. sırada`, 72, 968)
  font(500, 30)
  c.fillText("İzmir’in kurtarılan kedileri, İzmir Büyükşehir Belediyesi açık verisi", 72, 1028)
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('No image'))), 'image/png'))
}
