<script setup lang="ts">
import {computed, nextTick, ref, watch} from 'vue';
import {ArrowUpRight, Search, X} from 'lucide-vue-next';
import type {SearchEntry} from '../types';

const props = defineProps<{
  open: boolean;
  entries: SearchEntry[];
}>();

const emit = defineEmits<{
  close: [];
  select: [entry: SearchEntry];
}>();

const query = ref('');
const selectedIndex = ref(0);
const input = ref<HTMLInputElement | null>(null);

const results = computed(() => {
  const keyword = query.value.trim().toLocaleLowerCase('zh-CN');
  const source = keyword
    ? props.entries.filter(entry => `${entry.title} ${entry.subtitle} ${entry.kind}`.toLocaleLowerCase('zh-CN').includes(keyword))
    : props.entries;
  return source.slice(0, 10);
});

watch(() => props.open, async (open) => {
  if (!open) return;
  query.value = '';
  selectedIndex.value = 0;
  await nextTick();
  input.value?.focus();
});

watch(results, () => {
  selectedIndex.value = 0;
});

function choose(entry: SearchEntry) {
  emit('select', entry);
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    emit('close');
    return;
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    selectedIndex.value = (selectedIndex.value + 1) % Math.max(results.value.length, 1);
    return;
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    selectedIndex.value = (selectedIndex.value - 1 + Math.max(results.value.length, 1)) % Math.max(results.value.length, 1);
    return;
  }
  if (event.key === 'Enter') {
    const selected = results.value[selectedIndex.value];
    if (selected) choose(selected);
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="palette">
      <div v-if="props.open" class="palette-backdrop" @click.self="emit('close')">
        <section class="command-palette" role="dialog" aria-modal="true" aria-label="全局搜索">
          <header class="palette-search">
            <Search :size="21" :stroke-width="1.8" aria-hidden="true" />
            <input
              ref="input"
              v-model="query"
              type="search"
              placeholder="搜索应用、用户、组织、权限、角色或项目"
              aria-label="搜索"
              @keydown="handleKeydown"
            />
            <button type="button" aria-label="关闭搜索" title="关闭" @click="emit('close')">
              <X :size="18" :stroke-width="1.8" />
            </button>
          </header>

          <div class="palette-results" role="listbox" aria-label="搜索结果">
            <button
              v-for="(entry, index) in results"
              :key="entry.id"
              class="result-row"
              :class="{selected: selectedIndex === index}"
              type="button"
              role="option"
              :aria-selected="selectedIndex === index"
              @mouseenter="selectedIndex = index"
              @click="choose(entry)"
            >
              <span class="result-icon"><component :is="entry.icon" :size="20" :stroke-width="1.7" /></span>
              <span class="result-copy">
                <strong>{{ entry.title }}</strong>
                <span>{{ entry.subtitle }}</span>
              </span>
              <span class="result-kind">{{ entry.kind }}</span>
              <ArrowUpRight :size="17" :stroke-width="1.8" aria-hidden="true" />
            </button>

            <div v-if="!results.length" class="empty-result">
              <Search :size="28" :stroke-width="1.5" />
              <strong>没有匹配结果</strong>
              <span>换一个关键词继续搜索</span>
            </div>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.palette-backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: start center;
  padding: min(15vh, 140px) 20px 40px;
  background: rgba(1, 6, 16, 0.66);
  backdrop-filter: blur(14px) saturate(120%);
}

.command-palette {
  width: min(680px, 100%);
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 8px;
  color: #eaf1fc;
  background: rgba(12, 22, 40, 0.94);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.09),
    0 34px 100px rgba(0, 3, 12, 0.58);
}

.palette-search {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 13px;
  min-height: 68px;
  padding: 0 18px 0 21px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
  color: #8da7cf;
}

.palette-search input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  color: #f2f6fc;
  background: transparent;
  font: inherit;
  font-size: 16px;
}

.palette-search input::placeholder { color: #7385a0; opacity: 1; }
.palette-search input::-webkit-search-cancel-button { display: none; }

.palette-search button {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  color: #8294ae;
  background: rgba(255, 255, 255, 0.06);
  cursor: pointer;
}

.palette-search button:hover,
.palette-search button:focus-visible { color: #f5f8fc; background: rgba(255, 255, 255, 0.11); outline: none; }

.palette-results { max-height: min(56vh, 510px); padding: 8px; overflow-y: auto; }

.result-row {
  display: grid;
  width: 100%;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 12px;
  min-height: 58px;
  padding: 8px 12px;
  border: 1px solid transparent;
  border-radius: 6px;
  color: #7f91ad;
  background: transparent;
  cursor: pointer;
  font: inherit;
  text-align: left;
}

.result-row.selected {
  border-color: rgba(106, 157, 255, 0.28);
  color: #b9c9e2;
  background: rgba(76, 127, 224, 0.15);
}

.result-icon {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 7px;
  color: #b9d1fb;
  background: rgba(255, 255, 255, 0.05);
}

.result-copy { display: grid; min-width: 0; gap: 3px; }
.result-copy strong,
.result-copy span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.result-copy strong { color: #edf3fc; font-size: 14px; font-weight: 620; }
.result-copy span { color: #7f91ad; font-size: 12px; }
.result-kind { color: #7792bd; font-size: 11px; }

.empty-result {
  display: grid;
  min-height: 210px;
  place-items: center;
  align-content: center;
  gap: 8px;
  color: #6f819e;
  text-align: center;
}
.empty-result strong { color: #c7d3e6; font-size: 14px; }
.empty-result span { font-size: 12px; }

.palette-enter-active,
.palette-leave-active { transition: opacity 220ms ease; }
.palette-enter-active .command-palette,
.palette-leave-active .command-palette { transition: opacity 220ms ease, transform 380ms cubic-bezier(0.16, 1, 0.3, 1); }
.palette-enter-from,
.palette-leave-to { opacity: 0; }
.palette-enter-from .command-palette,
.palette-leave-to .command-palette { opacity: 0; transform: translateY(-16px) scale(0.97); }

@media (max-width: 640px) {
  .palette-backdrop { padding: 12px; }
  .command-palette { width: 100%; }
  .palette-search { min-height: 60px; }
  .result-kind { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .palette-enter-active,
  .palette-leave-active,
  .palette-enter-active .command-palette,
  .palette-leave-active .command-palette { transition: none; }
}

@media (prefers-reduced-transparency: reduce) {
  .palette-backdrop { backdrop-filter: none; background: rgba(1, 6, 16, 0.9); }
  .command-palette { background: #0c1628; }
}
</style>
