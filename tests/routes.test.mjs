import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { matches, defaults, arc, distance, time, simBriefUrl } from '../src/routes.ts'

const rows = readFileSync('data/routes-2019-12.csv', 'utf8')
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.split(','))
const json = (name) => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'))

test('all historical records resolve to airports, timing samples and callsigns', () => {
  const locations = json('locations'),
    carriers = json('carriers'),
    airports = json('airports')
  assert.equal(rows.length, 4630)
  assert.equal(new Set(rows.map((r) => r.slice(0, 4).join())).size, rows.length)
  for (const [type, prefix, a, b, days, count, call, first, last, minutes, start, end] of rows) {
    assert.ok(['A320', 'A359', 'A35K'].includes(type))
    assert.ok(a !== b && locations[a] && locations[b] && airports[a] && airports[b])
    assert.ok(carriers[prefix] && call.startsWith(prefix))
    assert.ok(+days >= 3 && +count >= +days && +minutes > 0)
    assert.ok(first <= start.slice(0, 10) && last >= start.slice(0, 10) && start < end)
  }
})
test('aircraft, prefix, direction and half-open duration ranges', () => {
  const r = { type: 'A359', prefix: 'FIN', from: { code: 'EFHK' }, to: { code: 'VHHH' }, minutes: 120 }
  assert.ok(
    matches(r, { ...defaults, type: 'A350', prefix: 'FIN', duration: '2-4', from: 'EFHK', to: 'VHHH' }),
  )
  assert.ok(matches({ ...r, type: 'A35K' }, { ...defaults, type: 'A350' }))
  for (const f of [
    { duration: '1-2' },
    { type: 'A320' },
    { prefix: 'BAW' },
    { from: 'VHHH' },
    { to: 'EFHK' },
  ])
    assert.ok(!matches(r, { ...defaults, ...f }))
  assert.equal(time(104), '1h 44m')
})
test('great circle takes the short way across the date line', () => {
  const a = { lat: 0, lon: 179 },
    b = { lat: 0, lon: -179 }
  assert.equal(distance(a, b), 120)
  const pts = arc(a, b)
  assert.ok(pts.every(([lat, lon]) => Math.abs(lat) < 1e-6 && lon > 178 && lon < 182))
  assert.ok(Math.abs(pts[50][1] - 180) < 1e-6)
})

test('SimBrief uses the observed commercial number independently of the callsign', () => {
  const flight = {
    from: { code: 'EDDF' }, to: { code: 'LEMD' }, type: 'A320', prefix: 'DLH',
    callsign: 'DLH33C', flight: 'LH1112', minutes: 144, start: '2019-12-03 09:46',
  }
  const params = new URL(simBriefUrl(flight)).searchParams
  assert.equal(params.get('fltnum'), '1112')
  assert.equal(params.get('callsign'), 'DLH33C')
  assert.equal(params.get('steh'), '2')
  assert.equal(params.get('stem'), '24')
  assert.ok(!params.has('date') && !params.has('route'))
  const short = new URL(simBriefUrl({ ...flight, minutes: 48, flight: null })).searchParams
  assert.equal(short.get('steh'), '0')
  assert.equal(short.get('stem'), '48')
  assert.ok(!short.has('fltnum'))
})
