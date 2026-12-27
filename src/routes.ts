export const types = {
  A320: 'Airbus A320ceo',
  A20N: 'Airbus A320neo',
  A21N: 'Airbus A321LR',
  A333: 'Airbus A330-300 GE',
  A337: 'Airbus Beluga XL (A330-743L)',
  A359: 'Airbus A350-900',
  A35K: 'Airbus A350-1000',
}
export type Model = keyof typeof types
export const shortType = (type: Model) => type === 'A337' ? 'Beluga XL' : types[type].replace('Airbus ', '')

// iniBuilds shared SimBrief profiles. The base ICAO codes alone don't select
// the LR or GE configuration, and the Beluga XL requires a custom airframe.
const airframes: Partial<Record<Model, string>> = {
  A21N: '347385_1706702257237',
  A333: '347385_1731589289356',
  A337: '347385_1682711188994',
}
export type Airport = {
  code: string
  iata: string
  name: string
  city: string
  country: string
  lat: number
  lon: number
}
export type Route = {
  id: string
  type: Model
  prefix: string
  airline: string
  icon: boolean
  from: Airport
  to: Airport
  days: number
  count: number
  callsign: string
  flight: string | null
  first: string
  last: string
  minutes: number
  start: string
  end: string
  distance: number
}
// https://forum.navigraph.com/t/dispatch-redirect-guide/5299
export function simBriefUrl(route: Route) {
  // Use the example's UTC clock time but let SimBrief choose a current planning date.
  const [deph, depm] = route.start.slice(11).split(':')
  const params = new URLSearchParams({
    orig: route.from.code,
    dest: route.to.code,
    type: airframes[route.type] ?? route.type,
    airline: route.prefix,
    callsign: route.callsign,
    deph,
    depm,
    steh: String(Math.floor(route.minutes / 60)),
    stem: String(route.minutes % 60).padStart(2, '0'),
  })
  // The commercial number follows the two-character IATA code, not the ATC prefix.
  if (route.flight) params.set('fltnum', route.flight.slice(2))
  return 'https://dispatch.simbrief.com/options/custom?' + params
}

export type Filters = { type: string; prefix: string; from: string; to: string; duration: string }
export const defaults: Filters = { type: '', prefix: '', from: '', to: '', duration: '' }
export const durations = [
  { id: 'short', label: 'Under 1 hour', min: 0, max: 60 },
  { id: '1-2', label: '1 – 2 hours', min: 60, max: 120 },
  { id: '2-4', label: '2 – 4 hours', min: 120, max: 240 },
  { id: '4-8', label: '4 – 8 hours', min: 240, max: 480 },
  { id: '8+', label: '8+ hours', min: 480, max: Infinity },
]
export function matches(r: Route, f: Filters) {
  const range = durations.find((d) => d.id === f.duration)
  return (
    (!f.type || r.type === f.type || (f.type === 'A350' && (r.type === 'A359' || r.type === 'A35K'))) &&
    (!f.prefix || r.prefix === f.prefix) &&
    (!f.from || r.from.code === f.from) &&
    (!f.to || r.to.code === f.to) &&
    (!range || (r.minutes >= range.min && r.minutes < range.max))
  )
}
export function time(minutes: number) {
  return (minutes >= 60 ? Math.floor(minutes / 60) + 'h ' : '') + String(minutes % 60).padStart(2, '0') + 'm'
}
const radians = Math.PI / 180
export function distance(a: Airport, b: Airport) {
  const h =
    Math.sin(((a.lat - b.lat) * radians) / 2) ** 2 +
    Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(((a.lon - b.lon) * radians) / 2) ** 2
  return Math.round(6880.13 * Math.asin(Math.sqrt(Math.min(1, h))))
}
// Interpolate on the sphere and keep longitudes continuous at the date line.
export function arc(a: Airport, b: Airport): [number, number][] {
  const xyz = (p: Airport) => [
    Math.cos(p.lat * radians) * Math.cos(p.lon * radians),
    Math.cos(p.lat * radians) * Math.sin(p.lon * radians),
    Math.sin(p.lat * radians),
  ]
  const u = xyz(a),
    v = xyz(b)
  const angle = Math.acos(
    Math.max(
      -1,
      Math.min(
        1,
        u.reduce((s, x, i) => s + x * v[i], 0),
      ),
    ),
  )
  let last = a.lon
  return Array.from({ length: 101 }, (_, i) => {
    const t = i / 100
    const [x, y, z] = u.map((c, j) => c * Math.sin((1 - t) * angle) + v[j] * Math.sin(t * angle))
    const lon = Math.atan2(y, x) / radians
    last = lon + 360 * Math.round((last - lon) / 360)
    return [Math.atan2(z, Math.hypot(x, y)) / radians, last]
  })
}
