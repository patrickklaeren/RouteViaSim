import december from '../data/routes-2019-12.csv?raw'
import november from '../data/routes-2021-11.csv?raw'
import carriers from '../data/carriers.json'
import locations from '../data/locations.json'
import coords from '../data/airports.json'
import { distance, type Airport, type Model, type Route } from './routes'

export const airports: Record<string, Airport> = {}
for (const [code, info] of Object.entries(locations)) {
  const [iata, lat, lon] = coords[code as keyof typeof coords]
  airports[code] = { ...info, code, iata: String(iata), lat: Number(lat), lon: Number(lon) }
}
// Berlin Brandenburg had not opened yet. This code served Schönefeld in 2019.
Object.assign(airports.EDDB, { iata: 'SXF', name: 'Berlin Schönefeld Airport' })

export const routes: Route[] = [december, november]
  .flatMap((csv) => csv.trim().split(/\r?\n/).slice(1))
  .map((line) => {
    const [type, prefix, a, b, days, count, callsign, first, last, minutes, start, end, flight] = line.split(',')
    const { name, icon } = carriers[prefix as keyof typeof carriers]
    const from = airports[a],
      to = airports[b]
    return {
      id: [type, prefix, a, b].join('-'),
      type: type as Model,
      prefix,
      airline: name,
      icon,
      from,
      to,
      days: +days,
      count: +count,
      callsign,
      flight: flight || null,
      first,
      last,
      minutes: +minutes,
      start,
      end,
      distance: distance(from, to),
    }
  })
const picks = [
  'BAW700W', 'SIA207', 'BGA113J', 'EIN11J', 'DLH1U', 'EIN105', 'DLH33C',
  'QTR4LA', 'AFR178K', 'EIN158', 'FIN99', 'BAW460M', 'ANZ547',
]
const rank = (r: Route) => (picks.includes(r.callsign) ? picks.indexOf(r.callsign) : 100 - r.days)
routes.sort((a, b) => rank(a) - rank(b) || b.count - a.count)
export { carriers }
