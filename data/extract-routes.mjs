/**
 * Extract recurring airport pairs from a monthly OpenSky CC BY flight list.
 * Node 24 with no dependencies. Run with no arguments for December 2019,
 * or pass the path of another downloaded .csv.gz in the same format.
 * Source: Xavier Olive, Martin Strohmeier and Jannis Lübbe, OpenSky Network,
 * https://doi.org/10.5281/zenodo.5815448 (https://creativecommons.org/licenses/by/4.0/)
 */
import { createGunzip } from 'node:zlib'
import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { identify } from './variants.mjs'
import { distance } from '../src/routes.ts'

const archives = {
  '2019-12': 'flightlist_20191201_20191231.csv.gz',
  '2021-11': 'flightlist_20211101_20211130.csv.gz',
}
async function download(file) {
  const url = 'https://zenodo.org/api/records/5815448/files/' + file + '/content'
  const response = await fetch(url)
  if (!response.ok) throw new Error('Zenodo HTTP ' + response.status)
  return Readable.fromWeb(response.body)
}
const input = process.argv[2] ?? '2019-12'
const source = Object.hasOwn(archives, input) ? await download(archives[input]) : createReadStream(input)
const routes = new Map()
const maxMinutes = { A320: 540, A20N: 540, A21N: 660, A333: 1230, A337: 360, A359: 1230, A35K: 1230 }
// OurAirports, November 2021 (public domain), medium/large scheduled airports
// plus Berlin Tegel and Airbus factory airports. Codes and service change over time.
const airports = JSON.parse(readFileSync(new URL('./airports.json', import.meta.url)))
const point = (code) => ({ lat: airports[code][1], lon: airports[code][2] })
function nearAirport(code, lat, lon) {
  if (!airports[code] || !lat || !lon) return false
  const [, a, b] = airports[code]
  const north = (lat - a) * 111.2
  const east = (lon - b) * 111.2 * Math.cos((a * Math.PI) / 180)
  return Math.hypot(north, east) <= 10
}
let header = true
await pipeline(source, createGunzip(), async (stream) => {
  for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
    if (header) {
      if (!line.startsWith('callsign,number,aircraft_uid,typecode,origin,destination,firstseen,lastseen,')) {
        throw new Error('Expected the anonymised OpenSky CC BY format')
      }
      header = false
      continue
    }
    if (!/,(A320|A20N|A333|A359|A35K),|^(BGA|EIN|JBU|TAP)/.test(line)) continue
    // The first eight fields are simple identifiers and timestamps.
    const [call, number, uid, type, from, to, first, last, , lat1, lon1, , lat2, lon2] = line.split(',')
    if (!/^[A-Z]{3}[0-9][A-Z0-9]{0,4}$/.test(call)) continue
    if (![from, to].every((x) => /^[A-Z]{4}$/.test(x) && x !== 'ZZZZ') || from === to) continue
    const day = first.slice(0, 10)
    const month = day.slice(0, 7)
    if (month !== last.slice(0, 7)) continue
    const match = identify(month, type, call, from, to, number, uid)
    if (!match || !nearAirport(from, lat1, lon1) || !nearAirport(to, lat2, lon2)) continue
    const { model, flight } = match
    const minutes = (Date.parse(last) - Date.parse(first)) / 60000
    if (!(minutes >= 15 && minutes <= maxMinutes[model])) continue
    const key = [model, call.slice(0, 3), from, to].join(',')
    if (!routes.has(key))
      routes.set(key, {
        days: new Set(),
        calls: new Map(),
        seen: new Set(),
        durations: [],
        // Allow an hour plus the great-circle distance at 300 knots.
        exampleLimit: 60 + distance(point(from), point(to)) / 5,
      })
    const r = routes.get(key)
    // Screen likely joined legs in the new data without changing historical
    // group counts or durations for the original A320 and A350 archive.
    if (!['A320', 'A359', 'A35K'].includes(model) && minutes > r.exampleLimit) continue
    const id = uid + '/' + first
    if (r.seen.has(id)) continue
    r.seen.add(id)
    r.days.add(day)
    r.durations.push(minutes)
    // Keep the number, callsign and timestamps from the same observation.
    const sample = { call, first, last, flight }
    if (!r.calls.has(call)) r.calls.set(call, { count: 0, first: sample })
    const callsign = r.calls.get(call)
    callsign.count++
    if (flight && minutes <= r.exampleLimit) callsign.numbered ??= sample
  }
})
const rows = []
for (const [key, r] of routes) {
  if (r.days.size < 3) continue
  const dates = [...r.days].sort()
  r.durations.sort((a, b) => a - b)
  const median = Math.round(r.durations[Math.floor(r.durations.length / 2)])
  // Very long tracks can combine multiple legs. Don't promote one just
  // because it's the only observation carrying a commercial flight number.
  const calls = [...r.calls.values()].sort((a, b) => b.count - a.count)
  const example = calls.find((c) => c.numbered)?.numbered ?? calls[0].first
  rows.push(
    [
      key,
      r.days.size,
      r.seen.size,
      example.call,
      dates[0],
      dates.at(-1),
      median,
      example.first.slice(0, 16),
      example.last.slice(0, 16),
      example.flight,
    ].join(','),
  )
}
const columns =
  'aircraft_icao,callsign_prefix,from_icao,to_icao,distinct_days,observations,example_callsign,first_seen_date_utc,last_seen_date_utc,typical_minutes,example_start_utc,example_end_utc,example_flight'
writeFileSync(process.argv[3] ?? 'routes.csv', [columns, ...rows.sort(), ''].join('\n'))
console.log(rows.length + ' recurring combinations.')
