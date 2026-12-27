<script setup lang="ts">
import { ref, computed, watch, onUnmounted, nextTick } from 'vue'
import {
  Compass,
  Bookmark,
  Shuffle,
  Database,
  Clock3,
  ArrowRightLeft,
  Plane,
  PlaneTakeoff,
  PlaneLanding,
  SlidersHorizontal,
  ChevronsUpDown,
  X,
  RotateCcw,
  ArrowUpRight,
  CalendarDays,
  RadioTower,
  Copy,
  Check,
  Map as MapIcon,
  List,
  Info,
  Building2,
  MoveHorizontal,
  ChevronRight,
} from '@lucide/vue'
import { airports, carriers, routes } from './catalogue'
import { time, matches, defaults, types, shortType, durations, simBriefUrl, type Route, type Filters } from './routes'
import Picker from './Picker.vue'
import RouteMap from './RouteMap.vue'

const stored = 'routeviasim.saved.v1'
function readSaved(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(stored) || '[]')
    return Array.isArray(ids) ? routes.filter((r) => ids.includes(r.id)).map((r) => r.id) : []
  } catch {
    return []
  }
}
const saved = ref(readSaved()),
  savedOnly = ref(false),
  showMap = ref(false),
  showFilters = ref(false)
const clock = ref(''),
  notice = ref(''),
  copied = ref(false)
function tick() {
  clock.value = new Date().toISOString().slice(11, 19)
}
tick()
const timer = setInterval(tick, 1000)
let noticeTimer: number
onUnmounted(() => {
  clearInterval(timer)
  clearTimeout(noticeTimer)
})
function notify(message: string) {
  notice.value = message
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => {
    notice.value = ''
    copied.value = false
  }, 2200)
}
function save(r: Route) {
  const list = saved.value
  saved.value = list.includes(r.id) ? list.filter((id) => id !== r.id) : [...list, r.id]
  try {
    localStorage.setItem(stored, JSON.stringify(saved.value))
  } catch {
    notify('Saved for this session only')
  }
}

const filters = ref<Filters>({ ...defaults })
const active = computed(() => Object.values(filters.value).filter(Boolean).length)
const models = [
  { id: 'A350', label: 'All A350 variants' },
  ...Object.keys(types).map((key) => {
    const id = key as keyof typeof types
    return { id, label: types[id], hint: id, short: shortType(id), term: types[id].replaceAll(' ', '') }
  }),
]
const operators = Object.entries(carriers)
  .map(([id, item]) => ({ id, label: item.name, hint: id }))
  .sort((a, b) => a.label.localeCompare(b.label))
const ports = Object.values(airports)
  .sort((a, b) => a.city.localeCompare(b.city))
  .map((a) => ({
    id: a.code,
    label: a.city + ' · ' + a.code,
    short: a.code + ' · ' + a.city,
    hint: a.iata + ' · ' + a.name,
    term: a.country,
  }))
const sort = ref('Featured')
const results = computed(() => {
  const list = routes.filter(
    (r) => (!savedOnly.value || saved.value.includes(r.id)) && matches(r, filters.value),
  )
  switch (sort.value) {
    case 'Shortest':
      return list.sort((a, b) => a.minutes - b.minutes)
    case 'Longest':
      return list.sort((a, b) => b.minutes - a.minutes)
    case 'Most frequent':
      return list.sort((a, b) => b.count - a.count)
    case 'Distance':
      return list.sort((a, b) => a.distance - b.distance)
    default:
      return list
  }
})
const chosen = ref(routes[0].id)
const current = computed(() => results.value.find((r) => r.id === chosen.value) ?? results.value[0])
const dispatchUrl = computed(() => current.value && simBriefUrl(current.value))
const listBox = ref<HTMLElement>()
const limit = ref(30)
const visible = computed(() => results.value.slice(0, limit.value))
function top() {
  limit.value = 30
  if (listBox.value) listBox.value.scrollTop = 0
}
watch(
  [filters, savedOnly, sort],
  () => {
    top()
    chosen.value = results.value[0]?.id ?? ''
  },
  { deep: true },
)
function applyFilters() {
  showFilters.value = false
  showMap.value = false
}
function saveDetails(route: Route) {
  save(route)
  dialog.value?.close()
}
function browse(only: boolean) {
  savedOnly.value = only
  filters.value = { ...defaults }
  showMap.value = false
  showFilters.value = false
}
function swap() {
  const { from, to } = filters.value
  filters.value = { ...filters.value, from: to, to: from }
}
function select(r: Route) {
  chosen.value = r.id
  showMap.value = true
  showFilters.value = false
}
function random() {
  const list = results.value.filter((r) => results.value.length === 1 || r.id !== current.value?.id)
  if (!list.length) return
  const r = list[Math.floor(Math.random() * list.length)]
  select(r)
  // Bring the selection into view without rendering thousands of cards.
  limit.value = 30
  featured.value = r.id
  nextTick(() => {
    if (listBox.value) listBox.value.scrollTop = 0
  })
}
const featured = ref('')
watch([filters, savedOnly, sort], () => (featured.value = ''), { deep: true })
const cards = computed(() => {
  const choice = results.value.find((r) => r.id === featured.value)
  return choice ? [choice, ...visible.value.filter((r) => r !== choice)] : visible.value
})
function more() {
  const el = listBox.value
  if (el && el.scrollTop + el.clientHeight > el.scrollHeight - 500) limit.value += 30
}
const dialog = ref<HTMLDialogElement>(),
  about = ref(false)
function details(info = false) {
  about.value = info
  dialog.value?.showModal()
}
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    notify('Copied to clipboard')
  } catch {
    window.prompt('Copy to clipboard', text)
  }
}
function brief(r: Route) {
  return [
    r.airline,
    ...(r.flight ? ['Flight ' + r.flight] : []),
    'Callsign ' + r.callsign,
    types[r.type],
    r.from.code + ' → ' + r.to.code,
    r.start + ' UTC to ' + r.end + ' UTC',
    r.distance + ' NM',
    'OpenSky tracking example',
  ].join(' · ')
}
const count = (n: number) => n.toLocaleString('en-GB')
const month = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
</script>
<template>
  <header>
    <a class="brand" href="./"
      ><img width="36" height="36" src="/mark.svg" alt="" />RouteVia<span>Sim</span></a
    >
    <nav>
      <button :class="{ active: !savedOnly }" @click="browse(false)"><Compass />Explore</button>
      <button :class="{ active: savedOnly }" @click="browse(true)">
        <Bookmark />Saved <small v-if="saved.length">{{ saved.length }}</small>
      </button>
    </nav>
    <div class="head-right">
      <div class="utc"><i />{{ clock }} UTC</div>
      <button class="dataset" @click="details(true)" aria-label="About the historical data">
        <Database />2019 &amp; 2021<Info :size="14" />
      </button>
      <button class="primary random" @click="random" :disabled="!results.length" aria-label="Random route">
        <Shuffle /><span>Random route</span>
      </button>
    </div>
  </header>
  <div class="mobile-bar">
    <button @click="showFilters = !showFilters"><SlidersHorizontal /> Filters {{ active || '' }}</button>
    <button @click="details(true)">2019 &amp; 2021 <Info :size="14" /></button>
    <button @click="showMap = !showMap">
      <component :is="showMap ? List : MapIcon" />{{ showMap ? 'List' : 'Map' }}
    </button>
  </div>
  <section class="filters" :class="{ open: showFilters }" aria-label="Filter routes">
    <Picker label="Departure" placeholder="Any airport" :options="ports" v-model="filters.from" searchable
      ><PlaneTakeoff
    /></Picker>
    <button class="swap" @click="swap" aria-label="Swap airports"><ArrowRightLeft :size="16" /></button>
    <Picker label="Arrival" placeholder="Any airport" :options="ports" v-model="filters.to" searchable
      ><PlaneLanding
    /></Picker>
    <Picker label="Aircraft" placeholder="All aircraft" :options="models" v-model="filters.type" searchable
      ><Plane
    /></Picker>
    <Picker
      label="Airline"
      placeholder="All airlines"
      :options="operators"
      v-model="filters.prefix"
      searchable
      ><Building2
    /></Picker>
    <Picker label="Duration" placeholder="Any duration" :options="durations" v-model="filters.duration"
      ><Clock3
    /></Picker>
    <button class="reset" :disabled="!active" @click="filters = { ...defaults }">
      <RotateCcw :size="16" />Reset
    </button>
    <button
      class="primary apply"
      @click="applyFilters"
    >
      Show {{ count(results.length) }} routes
    </button>
  </section>
  <main :class="{ 'show-map': showMap }">
    <aside>
      <div class="summary">
        <h1 aria-live="polite">
          {{ count(results.length) }} {{ savedOnly ? 'saved ' : ''
          }}{{ results.length === 1 ? 'route' : 'routes' }}
        </h1>
        <label class="sort"
          ><ChevronsUpDown :size="16" />{{ sort }}
          <select v-model="sort" aria-label="Sort routes">
            <option v-for="s in ['Featured', 'Shortest', 'Longest', 'Most frequent', 'Distance']" :key="s">
              {{ s }}
            </option>
          </select>
        </label>
      </div>
      <div class="cards" ref="listBox" @scroll.passive="more">
        <article v-for="r in cards" :key="r.id" :class="{ selected: current?.id === r.id }">
          <button class="card" @click="select(r)" :aria-pressed="current?.id === r.id">
            <span class="carrier">
              <img v-if="r.icon" :src="'/carriers/' + r.prefix + '.svg'" alt="" />
              <b v-else class="monogram">{{ r.prefix }}</b>
              <strong>{{ r.airline }}</strong>
              <small><template v-if="r.flight">{{ r.flight }} · </template>{{ r.callsign }}</small>
            </span>
            <span class="journey">
              <span
                ><b>{{ r.from.code }}</b
                ><small>{{ r.from.city }}</small></span
              >
              <span class="track"><i /><Plane :size="18" fill="currentColor" /><i /></span>
              <span
                ><b>{{ r.to.code }}</b
                ><small>{{ r.to.city }}</small></span
              >
            </span>
            <span class="meta"
              ><b>{{ shortType(r.type) }}</b>
              <span><Clock3 />{{ time(r.minutes) }}</span
              ><span><MoveHorizontal />{{ count(r.distance) }} nm</span>
            </span>
          </button>
          <button
            class="icon save"
            :class="{ marked: saved.includes(r.id) }"
            :aria-label="(saved.includes(r.id) ? 'Unsave ' : 'Save ') + r.callsign"
            @click="save(r)"
          >
            <Bookmark :fill="saved.includes(r.id) ? 'currentColor' : 'none'" />
          </button>
        </article>
        <button v-if="visible.length < results.length" class="more" @click="limit += 30">
          Show more routes
        </button>
        <div class="empty" v-if="!results.length">
          <component :is="active ? SlidersHorizontal : Bookmark" :size="32" />
          <h2>{{ active ? 'No matching routes' : 'No saved routes yet' }}</h2>
          <p>
            {{
              active
                ? 'Try another airport or aircraft.'
                : 'Use the bookmark on a route to save it in this browser.'
            }}
          </p>
          <button class="primary" @click="browse(active ? savedOnly : false)">
            {{ active ? 'Clear filters' : 'Explore routes' }}
          </button>
        </div>
      </div>
    </aside>
    <section class="map-wrap" aria-label="Route map">
      <RouteMap :route="current" />
      <div v-if="current" class="strip">
        <div>
          <small><RadioTower />Callsign</small><b>{{ current.callsign }}</b>
        </div>
        <div>
          <small><Clock3 />Duration</small><b>{{ time(current.minutes) }}</b>
        </div>
        <div>
          <small><CalendarDays />Observed</small><b>{{ current.days }} days</b>
        </div>
        <span class="route-actions">
          <button @click="details()">Route details</button>
          <a class="primary simbrief" :href="dispatchUrl" target="_blank" rel="noopener noreferrer"
            aria-label="Open in SimBrief (new tab)">SimBrief <ArrowUpRight /></a>
        </span>
      </div>
      <button v-else class="strip" @click="browse(false)">Explore all routes <ChevronRight /></button>
    </section>
  </main>
  <dialog ref="dialog" @click.self="dialog?.close()">
    <section>
      <button class="icon close" aria-label="Close" @click="dialog?.close()"><X /></button>
      <template v-if="about">
        <h2>About the data</h2>
        <p>
          These {{ count(routes.length) }} routes come from December 2019, with JetBlue A321LR and Beluga XL
          flights from November 2021. Each appeared on at least three UTC dates with both tracking endpoints
          within 10 km of the inferred airports.
        </p>
        <p>
          Callsigns suggest an airline. They can differ from commercial flight numbers and may reflect leased
          aircraft. Coverage varies and airport matches can be wrong.
        </p>
        <p>
          A320ceo and A320neo are separate. A359 includes the A350-900ULR. We infer GE engines from
          A330-300 fleets, the A321LR from published services and the Beluga XL from Airbus callsigns.
          Flight numbers come from tracking data or published A321LR services.
        </p>
        <p>
          Duration is the middle observed tracking time, rounded to minutes. The map and distance use a great
          circle between airports. For simulation only.
        </p>
        <p>
          Filtered and aggregated from
          <a href="https://doi.org/10.5281/zenodo.5815448" target="_blank" rel="noopener">OpenSky data</a> by
          Xavier Olive, Martin Strohmeier and Jannis Lübbe under
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Airports from OurAirports. Map
          from Natural Earth. Airline marks via Soaring Symbols belong to their respective owners.
        </p>
      </template>
      <template v-else-if="current">
        <div class="detail-title">
          <img v-if="current.icon" :src="'/carriers/' + current.prefix + '.svg'" alt="" />
          <h2>{{ current.airline }}</h2>
        </div>
        <p>
          {{ types[current.type] }} · {{ current.type }}<br />
          <template v-if="current.flight">Flight <strong>{{ current.flight }}</strong> · </template>
          Callsign <strong>{{ current.callsign }}</strong>
        </p>
        <div class="stop" v-for="(a, i) in [current.from, current.to]" :key="a.code">
          <component :is="i ? PlaneLanding : PlaneTakeoff" />
          <div>
            <strong>{{ a.code }} · {{ a.iata }}</strong>
            <p>{{ a.name }}, {{ a.country }}</p>
          </div>
        </div>
        <p>{{ count(current.distance) }} nautical miles · {{ time(current.minutes) }} typical duration</p>
        <h3>Example observation · UTC</h3>
        <p>
          {{ current.start }} → {{ current.end }}<br />First and last tracking reports for
          {{ current.callsign }}.
        </p>
        <p>
          {{ current.count }} observations across {{ current.days }} days, {{ current.first.slice(8) }}–{{
            current.last.slice(8)
          }}
          {{ month.format(new Date(current.first)) }}. Airline inferred from {{ current.prefix }}.
        </p>
        <p v-if="current.type === 'A333'">GE engines inferred from the airline’s A330-300 fleet.</p>
        <p v-else-if="current.type === 'A21N'">A321LR and flight number matched to a published service.</p>
        <p v-else-if="current.type === 'A337'">Beluga XL inferred from the Airbus callsign. No commercial flight number was recorded.</p>
        <div class="actions">
          <a class="primary simbrief" :href="dispatchUrl" target="_blank" rel="noopener noreferrer"
            aria-label="Open in SimBrief (new tab)">Open in SimBrief <ArrowUpRight /></a>
          <button @click="copy(brief(current))">
            <component :is="copied ? Check : Copy" />Copy flight
          </button>
          <button @click="saveDetails(current)">
            <Bookmark />{{ saved.includes(current.id) ? 'Unsave' : 'Save route' }}
          </button>
        </div>
      </template>
    </section>
  </dialog>
  <div class="toast" role="status" v-if="notice">{{ notice }}</div>
</template>
