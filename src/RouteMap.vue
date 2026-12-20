<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import L from 'leaflet'
import { Plus, Minus, Scan, Maximize2, Minimize2 } from '@lucide/vue'
import { BaseLayer, loadAtlas, labelMap } from './atlas'
import { arc, type Route } from './routes'
const props = defineProps<{ route?: Route }>()
const host = ref<HTMLElement>(),
  canvas = ref<HTMLCanvasElement>(),
  expanded = ref(false),
  error = ref(false)
let map: L.Map, path: L.LayerGroup, observer: ResizeObserver
let atlas: Awaited<ReturnType<typeof loadAtlas>> | undefined
let points: L.LatLngTuple[] = []
let disposed = false
function labels() {
  if (atlas && canvas.value) labelMap(map, canvas.value, atlas, points)
}
function fit() {
  if (!points.length) {
    map.setView([32, 10], 2)
    return
  }
  const { x, y } = map.getSize()
  if (!x || !y) return
  const mobile = x < 560
  const side = Math.min(x * 0.19, mobile ? 72 : 170)
  map.fitBounds(L.latLngBounds(points), {
    paddingTopLeft: [side, Math.min(106, y * 0.23)],
    paddingBottomRight: [side, Math.min(mobile ? 185 : 162, y * 0.31)],
    maxZoom: 8,
    animate: false,
  })
  labels()
}
function draw() {
  if (!map) return
  path.clearLayers()
  const r = props.route
  points = r ? arc(r.from, r.to) : []
  fit()
  if (!r) return
  const opts = { interactive: false, smoothFactor: 0.1 }
  L.polyline(points, { ...opts, color: 'white', weight: 7, opacity: 0.85 }).addTo(path)
  L.polyline(points, { ...opts, color: '#195df6', weight: 3.6 }).addTo(path)
  for (const [i, a] of [r.from, r.to].entries()) {
    const node = document.createElement('div')
    node.textContent = a.code
    node.className = 'pin'
    L.marker(points[i * 100], {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ html: node, className: 'pin-box', iconSize: [0, 0] }),
    }).addTo(path)
  }
  const delta = map.project(points[51]).subtract(map.project(points[49]))
  const angle = (Math.atan2(delta.y, delta.x) * 180) / Math.PI + 90
  const html =
    '<svg width="44" height="44" viewBox="0 0 40 40" style="transform:rotate(' +
    angle +
    'deg)"><path d="M20 1Q17 1 17 8L17 14L2 23V27L17 23L18 31L12 35V38L20 36L28 38V35L22 31L23 23L38 27V23L23 14L23 8Q23 1 20 1Z" stroke="white" stroke-width="1.6" stroke-linejoin="round" fill="#1756e9"/></svg>'
  L.marker(points[50], {
    keyboard: false,
    interactive: false,
    icon: L.divIcon({ className: 'plane-marker', html, iconSize: [44, 44] }),
  }).addTo(path)
}
function escape(e: KeyboardEvent) {
  if (e.key === 'Escape') expanded.value = false
}
onMounted(async () => {
  map = L.map(host.value!, {
    attributionControl: false,
    zoomControl: false,
    minZoom: 1,
    maxZoom: 9,
    zoomSnap: 0.1,
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
    preferCanvas: true,
  }).setView([32, 10], 2)
  path = L.layerGroup().addTo(map)
  map.on('move', labels)
  observer = new ResizeObserver(() => {
    map.invalidateSize({ pan: false })
    fit()
  })
  observer.observe(host.value!)
  document.addEventListener('keydown', escape)
  draw()
  try {
    const loaded = await loadAtlas()
    if (disposed) return
    atlas = loaded
    new BaseLayer(loaded).addTo(map)
    labels()
  } catch (e) {
    console.error(e)
    error.value = true
  }
})
watch(() => props.route, draw)
onBeforeUnmount(() => {
  disposed = true
  document.removeEventListener('keydown', escape)
  observer.disconnect()
  map.remove()
})
</script>
<template>
  <div class="map-frame" :class="{ expanded }">
    <div class="leaf" ref="host"></div>
    <canvas class="labels" ref="canvas"></canvas>
    <div class="controls">
      <button :aria-label="expanded ? 'Exit full map' : 'Full map'" @click="expanded = !expanded">
        <component :is="expanded ? Minimize2 : Maximize2" />
      </button>
      <button @click="fit" aria-label="Fit route"><Scan /></button>
      <div>
        <button aria-label="Zoom in" @click="map.zoomIn()"><Plus /></button>
        <button aria-label="Zoom out" @click="map.zoomOut()"><Minus /></button>
      </div>
    </div>
    <small class="credit">{{ error ? 'Basemap unavailable' : 'Natural Earth · Leaflet' }}</small>
  </div>
</template>
