import { expect, test } from 'vitest'
import { detour, distance, project, routeTo, track, type XY } from '../src/geo.ts'
import cats from '../src/cats.json'
import roads from '../src/roads.json'

test('says where a truck is after a share of the way', () => {
  const way = track([[0, 0], [3, 0], [3, 1]])
  expect(way.total).toBe(4)
  expect(way.at(0.5)).toMatchObject({ x: 2, y: 0 })
  expect(way.at(1)).toMatchObject({ x: 3, y: 1 })
  expect(track([[1, 1], [1, 1]]).at(0.5)).toMatchObject({ x: 1, y: 1 })
})

test('leaves a known route where it is closest to a cat', () => {
  expect(detour([[0, 0], [5, 0], [10, 0]], [5, 1])).toEqual([[0, 0], [5, 0], [5, 1]])
})

test('every route runs from a fire station to its neighbourhood', () => {
  const stations = roads.stations.map(([lon, lat]) => project(lon, lat))
  let checked = 0
  for (const [district, name, lat, lon] of cats.places as [string, string, number | null, number | null][]) {
    const way = routeTo(district, name)
    if (!way || lat === null || lon === null) continue
    checked++
    expect(Math.min(...stations.map((s: XY) => distance(s, way[0])))).toBeLessThan(0.05)
    expect(distance(way.at(-1)!, project(lon, lat))).toBeLessThan(0.05)
  }
  expect(checked).toBeGreaterThan(750)
})
