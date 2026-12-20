import L from 'leaflet'
import GeoJSONVT from 'geojson-vt'
import type { Geometry } from 'geojson'

type Label = [string, number, number, number, number, number]
type Atlas = { labels: Label[]; cities: Label[]; data: Geometry[][] }

export async function loadAtlas() {
  const res = await fetch('/atlas.json')
  if (!res.ok) throw new Error('Map unavailable')
  const { labels, cities, data }: Atlas = await res.json()
  const layers = data.map(
    (layer) =>
      new GeoJSONVT(
        {
          type: 'FeatureCollection',
          features: layer.map((geometry) => ({ geometry, type: 'Feature', properties: {} })),
        },
        { maxZoom: 9, indexMaxZoom: 2, tolerance: 5 },
      ),
  )
  return { layers, labels, cities }
}
type AtlasData = Awaited<ReturnType<typeof loadAtlas>>

export class BaseLayer extends L.GridLayer {
  private atlas: AtlasData
  constructor(atlas: AtlasData) {
    super({ tileSize: 256, keepBuffer: 1 })
    this.atlas = atlas
  }
  createTile(p: L.Coords) {
    const tile = document.createElement('canvas')
    const scale = Math.min(2, devicePixelRatio)
    tile.width = tile.height = 256 * scale
    const c = tile.getContext('2d')!
    c.scale(scale, scale)
    c.fillStyle = '#a7d7f2'
    c.fillRect(0, 0, 256, 256)
    c.lineJoin = 'round'
    const draw = (id: number, fill: string, stroke = '', width = 1) => {
      const tileData = this.atlas.layers[id].getTile(p.z, p.x, p.y)
      if (!tileData) return
      c.fillStyle = fill
      c.strokeStyle = stroke
      c.lineWidth = width
      for (const f of tileData.features) {
        if (f.type === 1) continue
        c.beginPath()
        for (const path of f.geometry) {
          c.moveTo(path[0][0] / 16, path[0][1] / 16)
          for (let i = 1; i < path.length; i++) c.lineTo(path[i][0] / 16, path[i][1] / 16)
        }
        if (fill) c.fill('evenodd')
        if (stroke) c.stroke()
      }
    }
    draw(0, '#f4f4ed', '#aac1c9', 0.85)
    if (p.z >= 5) {
      draw(3, '#e7e6e3')
      draw(4, '', '#fff', p.z >= 7 ? 1.8 : 1.15)
      draw(5, '', '#cbcbd0', 0.55)
      draw(2, '', '#b3d8ea', 1)
    }
    draw(1, '#a7d7f2')
    draw(0, '', '#a5b8bf', 0.75)
    return tile
  }
}

// Place labels in screen coordinates so they don't split at tile edges.
export function labelMap(map: L.Map, canvas: HTMLCanvasElement, atlas: AtlasData, points: L.LatLngTuple[]) {
  const { x: w, y: h } = map.getSize()
  const scale = Math.min(2, devicePixelRatio)
  canvas.width = w * scale
  canvas.height = h * scale
  const c = canvas.getContext('2d')!
  c.scale(scale, scale)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  const zoom = map.getZoom(),
    center = map.getCenter().lng
  const boxes = points
    .filter((_, i) => i % 100 === 0)
    .map((p) => {
      const { x, y } = map.latLngToContainerPoint(p)
      return [x - 42, y - 55, x + 42, y + 14]
    })
  // Keep labels clear of the route line and the aircraft symbol.
  for (let i = 2; i < points.length - 1; i += 2) {
    const { x, y } = map.latLngToContainerPoint(points[i])
    const size = i === 50 ? 22 : 3
    boxes.push([x - size, y - size, x + size, y + size])
  }
  function place([name, lat, lon, rank, capital, pop]: Label, country: boolean) {
    if (!name || lat == null || lon == null) return
    if (country ? zoom < rank - 1 || zoom > 8 : zoom < 3 || rank > zoom + 1) return
    const lng = lon + 360 * Math.round((center - lon) / 360)
    const point = map.latLngToContainerPoint([lat, lng])
    const x = point.x,
      y = point.y + (country ? 0 : 12)
    if (x < 0 || x > w || y < 0 || y > h) return
    const major = capital || pop > 1500000
    const size = country ? 12 : major ? 13 : 11
    c.font = (country ? '650' : major ? '560' : '480') + ' ' + size + 'px Inter Variable, sans-serif'
    const text = country ? name.toUpperCase().split('').join('\u2009') : name
    const half = c.measureText(text).width / 2 + 8
    const top = y - (country ? 14 : 21)
    if (boxes.some((b) => x + half > b[0] && x - half < b[2] && y + 12 > b[1] && top < b[3])) return
    boxes.push([x - half, top, x + half, y + 12])
    c.strokeStyle = 'rgba(255,255,255,.93)'
    c.lineWidth = 3
    c.strokeText(text, x, y)
    c.fillStyle = country ? '#818e9c' : major ? '#46576c' : '#74808c'
    c.fillText(text, x, y)
    if (!country) {
      c.beginPath()
      c.arc(x, y - 12, major ? 2.5 : 1.7, 0, Math.PI * 2)
      c.lineWidth = 1.2
      c.strokeStyle = '#8391a2'
      c.fillStyle = major ? '#647589' : 'white'
      c.stroke()
      c.fill()
    }
  }
  atlas.labels.forEach((l) => place(l, true))
  atlas.cities.forEach((l) => place(l, false))
}
