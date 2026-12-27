import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { matches, defaults, arc, distance, time, simBriefUrl, types } from '../src/routes.ts'
import { identify } from '../data/variants.mjs'

const rows = ['2019-12', '2021-11'].flatMap((month) =>
  readFileSync('data/routes-' + month + '.csv', 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => [...line.split(','), month]),
)
const json = (name) => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'))

test('all historical records resolve to airports, timing samples and callsigns', () => {
  const locations = json('locations'),
    carriers = json('carriers'),
    airports = json('airports')
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(rows, ([type]) => type)).map(([k, v]) => [k, v.length])),
    { A320: 4369, A20N: 610, A21N: 20, A333: 144, A337: 7, A359: 230, A35K: 31 },
  )
  assert.equal(new Set(rows.map((r) => r.slice(0, 4).join())).size, rows.length)
  for (const [type, prefix, a, b, days, count, call, first, last, minutes, start, end, flight, month] of rows) {
    assert.ok(Object.hasOwn(types, type))
    assert.ok(a !== b && locations[a] && locations[b] && airports[a] && airports[b])
    assert.ok(carriers[prefix] && call.startsWith(prefix))
    assert.ok(+days >= 3 && +count >= +days && +minutes > 0)
    assert.ok(first <= start.slice(0, 10) && last >= start.slice(0, 10) && start < end)
    assert.ok([first, last, start, end].every((date) => date.startsWith(month)))
    assert.ok(!flight || /^[A-Z0-9]{2}\d{1,4}$/.test(flight))
    if (type === 'A21N') assert.ok(flight)
    if (type === 'A337') {
      assert.match(call, /^BGA\d{3}[IJ]$/)
      assert.equal(flight, '')
    }
  }
})
test('variant inference rejects other engines, unrelated neos and the original Beluga', () => {
  assert.equal(identify('2019-12', 'A333', 'EIN105', 'EIDW', 'KJFK', 'EI105').model, 'A333')
  assert.equal(identify('2019-12', 'A333', 'DLH401', 'KJFK', 'EDDF', 'LH401'), undefined)
  const uid = 'f7de16c6-cbb9-401c-aad0-17653063a686'
  const lr = ['2019-12', '', 'EIN11J', 'EIDW', 'KPHL', '', uid]
  assert.deepEqual(identify(...lr), { model: 'A21N', flight: 'EI115' })
  for (const [position, value] of [[0, '2021-11'], [1, 'A332'], [4, 'KBOS'], [5, 'EI114'], [6, 'unknown']])
    assert.equal(identify(...lr.with(position, value)), undefined)
  assert.equal(identify('2019-12', 'A21N', 'TAP552', 'LPPT', 'EDDM', 'TP552', uid), undefined)
  assert.equal(identify('2021-11', 'A3ST', 'BGA113J', 'LFBO', 'EDHI', ''), undefined)
  assert.equal(identify('2021-11', '', 'BGA114D', 'LFBO', 'EGNR', ''), undefined)
})
test('flight numbers improve coverage without promoting apparent multi-leg examples', () => {
  const find = (key) => rows.find((r) => r.slice(0, 4).join() === key)
  assert.equal(find('A320,AFR,LFPG,EGLL')[12], 'AF1780')
  assert.equal(find('A320,JBU,KEWR,KJFK')[12], '')
  assert.equal(find('A20N,IGO,VECC,VOBL')[12], '')
  assert.equal(find('A20N,CTV,YPPH,WMKK'), undefined)
  assert.equal(find('A21N,JBU,KJFK,EGLL')[12], 'B67')
  assert.equal(find('A333,EIN,EIDW,KJFK')[12], 'EI105')
})
test('aircraft, prefix, direction and half-open duration ranges', () => {
  const r = { type: 'A359', prefix: 'FIN', from: { code: 'EFHK' }, to: { code: 'VHHH' }, minutes: 120 }
  assert.ok(
    matches(r, { ...defaults, type: 'A350', prefix: 'FIN', duration: '2-4', from: 'EFHK', to: 'VHHH' }),
  )
  assert.ok(matches({ ...r, type: 'A35K' }, { ...defaults, type: 'A350' }))
  for (const type of ['A320', 'A20N', 'A21N', 'A333', 'A337']) {
    assert.ok(!matches({ ...r, type }, { ...defaults, type: 'A350' }))
    assert.ok(matches({ ...r, type }, { ...defaults, type }))
  }
  assert.ok(!matches({ ...r, type: 'A20N' }, { ...defaults, type: 'A320' }))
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
