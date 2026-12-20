<script setup lang="ts">
import { computed, ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { ChevronDown, Check, Search, X } from '@lucide/vue'
type Choice = { id: string; label: string; hint?: string; term?: string; short?: string }
const props = defineProps<{ label: string; placeholder: string; options: Choice[]; searchable?: boolean }>()
const value = defineModel<string>({ required: true })
const open = ref(false),
  query = ref(''),
  cursor = ref(0)
const root = ref<HTMLElement>(),
  search = ref<HTMLInputElement>(),
  trigger = ref<HTMLButtonElement>()
const selected = computed(() => props.options.find((o) => o.id === value.value))
const clean = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const items = computed(() => {
  const q = clean(query.value.trim())
  if (!q) return [{ id: '', label: props.placeholder }, ...props.options]
  return props.options.filter((o) => clean([o.label, o.id, o.hint, o.term].join(' ')).includes(q))
})
function outside(e: Event) {
  if (!root.value?.contains(e.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('pointerdown', outside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside))
function toggle() {
  open.value = !open.value
  query.value = ''
  cursor.value = 0
  if (open.value) nextTick(() => search.value?.focus())
}
function pick(id: string) {
  value.value = id
  open.value = false
  trigger.value?.focus()
}
function key(e: KeyboardEvent) {
  if (!open.value) return
  if (e.key === 'Tab') {
    open.value = false
    return
  }
  if (!['Escape', 'ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) return
  e.preventDefault()
  if (e.key === 'Escape') {
    open.value = false
    trigger.value?.focus()
    return
  }
  if (e.key === 'Enter') {
    const entry = items.value[cursor.value]
    if (entry) pick(entry.id)
    return
  }
  cursor.value = Math.max(0, Math.min(items.value.length - 1, cursor.value + (e.key === 'ArrowUp' ? -1 : 1)))
  nextTick(() => root.value?.querySelector('.focused')?.scrollIntoView({ block: 'nearest' }))
}
</script>
<template>
  <div class="picker" ref="root" @keydown="key">
    <button class="field" :class="{ chosen: value }" :aria-expanded="open" ref="trigger" @click="toggle">
      <slot /><span
        ><small>{{ label }}</small
        ><b>{{ selected?.short || selected?.label || placeholder }}</b></span
      >
      <ChevronDown v-if="!value" :size="16" />
    </button>
    <button class="clear" v-if="value" :aria-label="'Clear ' + label" @click="pick('')">
      <X :size="15" />
    </button>
    <div v-if="open" class="popover">
      <label v-if="searchable" class="search"
        ><Search :size="16" />
        <input
          ref="search"
          :placeholder="'Search ' + label.toLowerCase()"
          :aria-label="'Search ' + label"
          v-model="query"
          @input="cursor = 0"
        />
      </label>
      <div class="choices" role="listbox" :aria-label="label">
        <button
          v-for="(item, index) in items"
          :key="item.id"
          :class="{ focused: index === cursor }"
          role="option"
          :aria-selected="item.id === value"
          @click="pick(item.id)"
          @mousemove="cursor = index"
          tabindex="-1"
        >
          <span
            >{{ item.label }}<small v-if="item.hint">{{ item.hint }}</small></span
          ><Check v-if="item.id === value" :size="16" />
        </button>
        <p v-if="!items.length">No matches</p>
      </div>
    </div>
  </div>
</template>
