<script setup lang="ts">
import {ArrowUpRight, Clock3, Star} from 'lucide-vue-next';
import type {PortalApp} from '../types';

const props = defineProps<{
  app: PortalApp;
  favorite: boolean;
  recent?: boolean;
}>();

const emit = defineEmits<{
  launch: [app: PortalApp];
  favorite: [app: PortalApp];
}>();

function trackPointer(event: PointerEvent) {
  const card = event.currentTarget as HTMLElement;
  const bounds = card.getBoundingClientRect();
  card.style.setProperty('--pointer-x', `${event.clientX - bounds.left}px`);
  card.style.setProperty('--pointer-y', `${event.clientY - bounds.top}px`);
}
</script>

<template>
  <article
    class="app-tile"
    :class="`tone-${props.app.tone}`"
    @pointermove="trackPointer"
  >
    <button
      class="favorite-button"
      type="button"
      :class="{active: props.favorite}"
      :aria-label="props.favorite ? `取消收藏${props.app.name}` : `收藏${props.app.name}`"
      :title="props.favorite ? '取消收藏' : '添加收藏'"
      @click="emit('favorite', props.app)"
    >
      <Star :size="17" :stroke-width="1.8" :fill="props.favorite ? 'currentColor' : 'none'" />
    </button>

    <button class="app-open" type="button" @click="emit('launch', props.app)">
      <span class="app-tile-head">
        <span class="app-icon-wrap" aria-hidden="true">
          <component :is="props.app.icon" :size="30" :stroke-width="1.65" />
        </span>
        <span class="app-status" :class="props.app.status">
          <span class="status-dot" aria-hidden="true" />
          {{ props.app.status === 'online' ? '在线' : '维护中' }}
        </span>
      </span>

      <span class="app-copy">
        <strong>{{ props.app.name }}</strong>
        <span>{{ props.app.description }}</span>
      </span>

      <span class="app-tile-foot">
        <span v-if="props.recent" class="recent-mark">
          <Clock3 :size="14" :stroke-width="1.8" />
          最近使用
        </span>
        <span v-else>{{ props.app.category }}</span>
        <span class="version">v{{ props.app.version }}</span>
        <ArrowUpRight class="launch-arrow" :size="17" :stroke-width="1.8" aria-hidden="true" />
      </span>
    </button>
  </article>
</template>

<style scoped>
.app-tile {
  --tile-accent: #5b96ff;
  --tile-accent-soft: rgba(91, 150, 255, 0.18);
  --pointer-x: 50%;
  --pointer-y: 50%;
  position: relative;
  min-width: 0;
  min-height: 218px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.11);
  border-radius: 8px;
  background:
    radial-gradient(260px circle at var(--pointer-x) var(--pointer-y), var(--tile-accent-soft), transparent 72%),
    rgba(16, 27, 48, 0.66);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.09),
    0 18px 42px rgba(1, 6, 18, 0.18);
  transition:
    border-color 260ms ease,
    box-shadow 420ms cubic-bezier(0.16, 1, 0.3, 1),
    transform 420ms cubic-bezier(0.16, 1, 0.3, 1);
}

.app-tile:hover {
  border-color: color-mix(in srgb, var(--tile-accent) 54%, transparent);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.13),
    0 24px 52px rgba(1, 6, 18, 0.32);
  transform: translateY(-6px);
}

.app-tile:focus-within {
  border-color: var(--tile-accent);
  outline: 2px solid color-mix(in srgb, var(--tile-accent) 48%, transparent);
  outline-offset: 3px;
}

.tone-cyan { --tile-accent: #45c7f0; --tile-accent-soft: rgba(69, 199, 240, 0.17); }
.tone-teal { --tile-accent: #43d7bd; --tile-accent-soft: rgba(67, 215, 189, 0.16); }
.tone-indigo { --tile-accent: #7d8cff; --tile-accent-soft: rgba(125, 140, 255, 0.17); }
.tone-violet { --tile-accent: #a78bfa; --tile-accent-soft: rgba(167, 139, 250, 0.16); }

.app-open {
  display: grid;
  width: 100%;
  min-height: 218px;
  grid-template-rows: auto 1fr auto;
  gap: 18px;
  padding: 22px;
  border: 0;
  color: inherit;
  background: transparent;
  cursor: pointer;
  font: inherit;
  text-align: left;
}

.app-open:focus-visible { outline: none; }
.app-open:active { transform: scale(0.985); }

.favorite-button {
  position: absolute;
  top: 18px;
  right: 18px;
  z-index: 2;
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 50%;
  color: #7f91ad;
  background: rgba(3, 10, 24, 0.26);
  cursor: pointer;
  transition: color 180ms ease, background 180ms ease, transform 180ms ease;
}

.favorite-button:hover,
.favorite-button:focus-visible,
.favorite-button.active {
  color: #d7e5ff;
  background: rgba(84, 139, 241, 0.18);
  outline: none;
}

.favorite-button:active { transform: scale(0.9); }

.app-tile-head,
.app-tile-foot,
.app-status,
.recent-mark {
  display: flex;
  align-items: center;
}

.app-tile-head { justify-content: space-between; padding-right: 38px; }

.app-icon-wrap {
  display: grid;
  width: 60px;
  height: 60px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--tile-accent) 42%, transparent);
  border-radius: 8px;
  color: #eef5ff;
  background: linear-gradient(145deg, color-mix(in srgb, var(--tile-accent) 72%, #2a3c68), color-mix(in srgb, var(--tile-accent) 34%, #07142b));
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 12px 24px color-mix(in srgb, var(--tile-accent) 16%, transparent);
}

.app-status {
  gap: 6px;
  color: #9fb0ca;
  font-size: 12px;
  white-space: nowrap;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4bd7bb;
  box-shadow: 0 0 0 3px rgba(75, 215, 187, 0.11);
}

.app-status.maintenance .status-dot {
  background: #9ba7be;
  box-shadow: 0 0 0 3px rgba(155, 167, 190, 0.1);
}

.app-copy { display: grid; align-content: end; gap: 7px; }
.app-copy strong { color: #f4f7fc; font-size: 17px; font-weight: 650; line-height: 1.25; }
.app-copy > span { color: #91a2bd; font-size: 13px; line-height: 1.55; }

.app-tile-foot {
  min-width: 0;
  gap: 12px;
  color: #71839e;
  font-size: 11px;
}

.recent-mark { gap: 5px; color: #92acd5; }
.version { margin-left: auto; font-variant-numeric: tabular-nums; }
.launch-arrow { color: var(--tile-accent); opacity: 0; transform: translate(-5px, 5px); transition: opacity 180ms ease, transform 240ms ease; }
.app-tile:hover .launch-arrow { opacity: 1; transform: translate(0, 0); }

@media (max-width: 520px) {
  .app-tile,
  .app-open { min-height: 198px; }
  .app-open { padding: 18px; }
  .favorite-button { top: 14px; right: 14px; }
  .app-icon-wrap { width: 52px; height: 52px; }
  .app-copy strong { font-size: 15px; }
  .app-copy > span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
}

@media (prefers-reduced-motion: reduce) {
  .app-tile,
  .launch-arrow,
  .favorite-button { transition: none; }
  .app-tile:hover { transform: none; }
}

@media (prefers-reduced-transparency: reduce) {
  .app-tile { background: #111d33; }
}
</style>
