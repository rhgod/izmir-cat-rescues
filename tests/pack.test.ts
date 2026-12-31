import { expect, test } from 'vitest'
import { fixSwappedDates, key, pack, title, type Raw } from '../scripts/pack.ts'

const row = (_id: number, date: string, more: Partial<Raw> = {}): Raw => ({
  _id, TARIH: `${date}T00:00:00`, CIKIS_SAATI: '10:30', VARIS_SURESI: '00:04', ILCE: 'BORNOVA', MAHALLE: 'KAZIMDİRİK', ...more,
})
const dates = (rows: Raw[]) => rows.map((r) => r.TARIH.slice(0, 10))

test('puts back swapped dates from the first three months of 2024 only', () => {
  const rows = ['2024-01-01', '2024-05-01', '2024-01-13', '2024-02-02', '2024-12-03', '2024-03-31', '2024-04-02', '2024-12-03']
  expect(dates(fixSwappedDates(rows.map((d, i) => row(i, d))))).toEqual(
    ['2024-01-01', '2024-01-05', '2024-01-13', '2024-02-02', '2024-03-12', '2024-03-31', '2024-04-02', '2024-12-03'])
})

test('leaves the 2024 file alone once the portal has corrected it', () => {
  const rows = ['2024-01-01', '2024-01-02', '2024-02-01', '2024-03-01', '2024-03-31', '2024-05-01']
  expect(dates(fixSwappedDates(rows.map((d, i) => row(i, d))))).toEqual(rows)
})

test('packs a rescue with its neighbourhood, arrival time and harm flag', () => {
  const packed = pack(
    [row(1, '2024-01-03', { EVCIL_HAYVAN_VEFAT: '1.0' }), row(2, '2024-01-01', { VARIS_SURESI: '00:00', MAHALLE: 'KAZIMDİRİK ' }), row(3, '2024-01-02', { MAHALLE: null })],
    [{ ILCE: 'BORNOVA', MAHALLE: 'KAZIMDİRİK', ENLEM: '38,46123', BOYLAM: '27,21' }],
  )
  expect(packed).toEqual({
    from: '2024-01-01', to: '2024-01-03',
    places: [['Bornova', 'Kazımdirik', 38.4612, 27.21]],
    rescues: [[0, 630, 0, -1, 0], [1, 630, -1, 4, 0], [2, 630, 0, 4, 1]],
  })
})

test('handles Turkish letters in names', () => {
  expect(title('İNCİRLİ PINAR')).toBe('İncirli Pınar')
  expect(key('Foça', 'İsmet Paşa')).toBe('FOÇA/İSMETPAŞA')
})
