import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { arc } from '../src/routes.ts'

const atlas = JSON.parse(readFileSync('public/atlas.json'))
const airports = JSON.parse(readFileSync('data/airports.json'))
const routes = ['2019-12', '2021-11'].reduce((n, month) =>
  n + readFileSync('data/routes-' + month + '.csv', 'utf8').trim().split('\n').length - 1, 0)
const mark = readFileSync('public/mark.svg', 'utf8')
const font = readFileSync(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  'base64',
)
const position = (code) => ({ lat: airports[code][1], lon: airports[code][2] })
const track = arc(position('EGLL'), position('EFHK'))
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const [file, height] of [
    ['public/routeviasim.png', 630],
    ['docs/banner.png', 330],
  ]) {
    await page.setViewportSize({ width: 1200, height })
    await page.setContent(`<style>
      @font-face {font-family:Inter; font-weight:100 900;src:url(data:font/woff2;base64,${font})}
      body{margin:0;color:white;font-family:Inter,sans-serif}
      canvas{position:absolute;inset:0}
      main{position:relative;display:flex;height:100vh;flex-direction:column;justify-content:center;align-items:flex-start;padding-left:68px}
      header{display:flex;align-items:center;gap:20px;font-weight:760;font-size:78px;letter-spacing:-4.8px}
      header span{color:#65b9ff} svg{width:86px;filter:drop-shadow(0 5px 15px #006aff4d)}
      p{margin:32px 0 0;font-size:42px;font-weight:490;line-height:1.17;letter-spacing:-1.6px;color:#e1edff}
      aside{margin-top:56px;display:flex;align-items:center;gap:14px;color:#9cc7ff;letter-spacing:3px;font-weight:660;font-size:17px}
      aside:before{content:"";width:52px;height:3px;background:#428bff}
      @media (max-height:400px) {
        main{padding-left:56px}header{font-size:66px;gap:16px;letter-spacing:-3.5px}svg{width:70px}
        aside{display:none}p{margin-top:18px;font-size:27px;letter-spacing:-.7px}br{display:none}
      }
    </style>
    <canvas width="1200" height="${height}"></canvas>
    <main><header>${mark}<div>RouteVia<span>Sim</span></div></header>
    <p>Historical routes for <br>flight simulation</p><aside>${routes.toLocaleString('en-GB')} ROUTES &nbsp; / &nbsp; 2019 &amp; 2021</aside></main>`)
    await page.evaluate(
      async ({ layers, cities, track }) => {
        await document.fonts.ready
        const c = document.querySelector('canvas').getContext('2d')
        const h = innerHeight
        const wide = h === 330
        const scale = wide ? 13.4 : 17.6
        const merc = (lat) =>
          (Math.log(Math.tan(((90 + Math.max(-85, Math.min(85, lat))) * Math.PI) / 360)) * 180) / Math.PI
        const xy = ([lon, lat]) => [
          (wide ? 901 : 847) + (lon - 12.25) * scale,
          h / 2 - (merc(lat) - merc(56.25)) * scale,
        ]
        const wash = (gradient, start, end) => {
          gradient.addColorStop(0, start)
          gradient.addColorStop(1, end)
          c.fillStyle = gradient
          c.fillRect(0, 0, 1200, h)
        }
        wash(c.createLinearGradient(0, 0, 1200, h), '#081939', '#092656')
        const path = (ring) => {
          c.moveTo(...xy(ring[0]))
          for (const pt of ring) c.lineTo(...xy(pt))
        }
        const line = (color, width) => {
          c.strokeStyle = color
          c.lineWidth = width
          c.stroke()
        }
        const dot = (p, r, color) => {
          c.beginPath()
          c.arc(...p, r, 0, Math.PI * 2)
          c.fillStyle = color
          c.fill()
        }
        for (const g of layers[0]) {
          for (const polygon of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
            c.beginPath()
            polygon.forEach(path)
            c.fillStyle = '#164896'
            c.fill('evenodd')
            line('#3974bd', 1.15)
          }
        }
        for (const g of layers[1]) {
          for (const polygon of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
            c.beginPath()
            polygon.forEach(path)
            c.fillStyle = '#0e3067'
            c.fill('evenodd')
          }
        }
        for (const [, lat, lon, , capital, pop] of cities) {
          const p = xy([lon, lat])
          if (p[0] < 0 || p[0] > 1200 || p[1] < 0 || p[1] > h) continue
          dot(p, capital ? 3 : pop > 400000 ? 2 : 1.1, capital ? '#63a6ec' : '#5799e6aa')
        }
        c.beginPath()
        for (let i = -80; i <= 80; i += 5) {
          const [x, y] = xy([i, i])
          c.moveTo(x, 0)
          c.lineTo(x, h)
          c.moveTo(0, y)
          c.lineTo(1200, y)
        }
        line('#9bcfff20', 1)
        wash(c.createRadialGradient(885, h * 0.48, 20, 885, h * 0.48, 610), '#0080ff40', '#02113298')
        wash(c.createLinearGradient(290, 0, 775, 0), '#071738', '#07173800')
        wash(c.createLinearGradient(0, 0, 610, 0), '#071738', '#07173800')
        const route = track.map(([lat, lon]) => xy([lon, lat]))
        const depart = route[0],
          arrive = route.at(-1)
        c.beginPath()
        route.forEach(([x, y]) => c.lineTo(x, y))
        c.shadowBlur = 18
        c.shadowColor = '#32bdff'
        line('#249fff', 10)
        line('#c2f4ff', 4)
        c.shadowBlur = 0
        for (const [pt, code] of [
          [depart, 'EGLL'],
          [arrive, 'EFHK'],
        ]) {
          const [x, y] = pt
          dot(pt, 28, '#5ccaff40')
          dot(pt, 16, '#83ddff88')
          dot(pt, 11, '#ffffff')
          dot(pt, 6, '#146bff')
          c.fillStyle = '#ffffff'
          c.textAlign = 'center'
          c.font = '720 24px Inter'
          c.fillText(code, x, y + (pt === arrive ? 49 : -34))
        }
        const [x, y] = route[52]
        c.translate(x, y)
        c.rotate(Math.atan2(route[53][1] - y, route[53][0] - x) + Math.PI / 2)
        const size = wide ? 0.85 : 1.16
        c.scale(size, size)
        c.shadowBlur = 12
        c.shadowColor = '#002050'
        c.fillStyle = 'white'
        c.fill(
          new Path2D(
            'M0 -52 Q5 -50 5 -36 L5 -14 18 -7 18 -13 25 -13 25 -3 47 11 48 18 5 6 4 31 18 41 18 46 2 42 0 47 -2 42 -18 46 -18 41 -4 31 -5 6 -48 18 -47 11 -25 -3 -25 -13 -18 -13 -18 -7 -5 -14 -5 -36 Q-5 -50 0 -52Z',
          ),
        )
      },
      { layers: atlas.data.slice(0, 2).map((layer) => layer.filter(Boolean)), cities: atlas.cities, track },
    )
    await page.screenshot({ path: file })
  }
} finally {
  await browser.close()
}
