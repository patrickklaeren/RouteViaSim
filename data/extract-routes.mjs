/**
 * Extract recurring airport pairs from a monthly OpenSky CC BY flight list.
 * Node 22+ with no dependencies. Run with no arguments for December 2019,
 * or pass the path of another downloaded .csv.gz in the same format.
 * Source: Xavier Olive, Martin Strohmeier and Jannis Lübbe, OpenSky Network,
 * https://doi.org/10.5281/zenodo.5815448 (https://creativecommons.org/licenses/by/4.0/)
 */
import { createGunzip } from 'node:zlib'
import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const url = 'https://zenodo.org/api/records/5815448/files/flightlist_20191201_20191231.csv.gz/content'
async function download() {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Zenodo HTTP ' + response.status)
  return Readable.fromWeb(response.body)
}
const source = process.argv[2] ? createReadStream(process.argv[2]) : await download()
const routes = new Map()
// OurAirports, November 2021 (public domain), medium/large scheduled airports
// plus Berlin Tegel, which was open in 2019. Codes and service change over time.
const airports = JSON.parse(readFileSync(new URL('./airports.json', import.meta.url)))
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
    if (!/,(A320|A359|A35K),/.test(line)) continue
    // The first eight fields are simple identifiers and timestamps.
    const [call, number, uid, type, from, to, first, last, , lat1, lon1, , lat2, lon2] = line.split(',')
    if (!['A320', 'A359', 'A35K'].includes(type) || !/^[A-Z]{3}[0-9][A-Z0-9]{0,4}$/.test(call)) continue
    if (![from, to].every((x) => /^[A-Z]{4}$/.test(x) && x !== 'ZZZZ') || from === to) continue
    if (!nearAirport(from, lat1, lon1) || !nearAirport(to, lat2, lon2)) continue
    const day = first.slice(0, 10)
    if (day.slice(0, 7) !== last.slice(0, 7)) continue
    const minutes = (Date.parse(last) - Date.parse(first)) / 60000
    if (!(minutes >= 15 && minutes <= (type === 'A320' ? 540 : 1230))) continue
    const key = [type, call.slice(0, 3), from, to].join(',')
    if (!routes.has(key))
      routes.set(key, {
        days: new Set(),
        calls: new Map(),
        seen: new Set(),
        durations: [],
        examples: new Map(),
      })
    const r = routes.get(key)
    const id = uid + '/' + first
    if (r.seen.has(id)) continue
    r.seen.add(id)
    r.days.add(day)
    r.durations.push(minutes)
    if (!r.examples.has(call)) {
      const flight = /^[A-Z0-9]{2}\d{1,4}$/.test(number) ? number : ''
      r.examples.set(call, [first.slice(0, 16), last.slice(0, 16), flight])
    }
    r.calls.set(call, (r.calls.get(call) ?? 0) + 1)
  }
})
const rows = []
for (const [key, r] of routes) {
  if (r.days.size < 3) continue
  const dates = [...r.days].sort()
  const [frequentCall] = [...r.calls.entries()].sort((a, b) => b[1] - a[1])[0]
  r.durations.sort((a, b) => a - b)
  const median = Math.round(r.durations[Math.floor(r.durations.length / 2)])
  rows.push(
    [
      key,
      r.days.size,
      r.seen.size,
      frequentCall,
      dates[0],
      dates.at(-1),
      median,
      ...r.examples.get(frequentCall),
    ].join(','),
  )
}
const columns =
  'aircraft_icao,callsign_prefix,from_icao,to_icao,distinct_days,observations,example_callsign,first_seen_date_utc,last_seen_date_utc,typical_minutes,example_start_utc,example_end_utc,example_flight'
writeFileSync(process.argv[3] ?? 'routes.csv', [columns, ...rows.sort(), ''].join('\r\n'))
console.log(rows.length + ' recurring combinations.')
