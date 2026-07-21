<script setup lang="ts">
import {Grid2X2} from 'lucide-vue-next';
import type {PortalApp} from '../types';

const props = defineProps<{
  apps: PortalApp[];
}>();

const emit = defineEmits<{
  launch: [app: PortalApp];
  showAll: [];
}>();
</script>

<template>
  <nav class="dock" aria-label="收藏应用快捷栏">
    <button class="dock-item home-item" type="button" title="全部应用" aria-label="显示全部应用" @click="emit('showAll')">
      <Grid2X2 :size="26" :stroke-width="1.7" />
    </button>
    <span class="dock-divider" aria-hidden="true" />
    <button
      v-for="app in props.apps"
      :key="app.id"
      class="dock-item"
      :class="`tone-${app.tone}`"
      type="button"
      :title="app.name"
      :aria-label="`打开${app.name}`"
      @click="emit('launch', app)"
    >
      <component :is="app.icon" :size="25" :stroke-width="1.65" />
    </button>
  </nav>
</template>

<style scoped>
.dock {
  position: fixed;
  bottom: max(18px, env(safe-area-inset-bottom));
  left: 50%;
  z-index: 20;
  display: flex;
  max-width: calc(100vw - 24px);
  align-items: end;
  gap: 9px;
  min-height: 66px;
  padding: 9px 11px;
  overflow-x: auto;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 22px;
  background: rgba(12, 22, 39, 0.7);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.11),
    0 22px 58px rgba(0, 4, 14, 0.38);
  backdrop-filter: blur(24px) saturate(145%);
  scrollbar-width: none;
  transform: translateX(-50%);
}

.dock::-webkit-scrollbar { display: none; }

.dock-item {
  --dock-accent: #5b96ff;
  display: grid;
  width: 48px;
  height: 48px;
  flex: 0 0 48px;
  place-items: center;
  padding: 0;
  border: 1px solid color-mix(in srgb, var(--dock-accent) 38%, transparent);
  border-radius: 12px;
  color: #eff5ff;
  background: linear-gradient(145deg, color-mix(in srgb, var(--dock-accent) 64%, #32446b), color-mix(in srgb, var(--dock-accent) 26%, #071329));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 8px 18px rgba(0, 3, 12, 0.24);
  cursor: pointer;
  transform-origin: 50% 100%;
  transition: transform 300ms cubic-bezier(0.16, 1, 0.3, 1), filter 220ms ease;
}

.dock-item:hover,
.dock-item:focus-visible { z-index: 2; filter: brightness(1.12); outline: none; transform: translateY(-11px) scale(1.28); }
.dock-item:active { transform: translateY(-5px) scale(1.08); }
.dock-item:has(+ .dock-item:hover),
.dock-item:hover + .dock-item { transform: translateY(-5px) scale(1.1); }

.home-item { --dock-accent: #7b8aa4; color: #d9e4f7; }
.tone-cyan { --dock-accent: #45c7f0; }
.tone-teal { --dock-accent: #43d7bd; }
.tone-indigo { --dock-accent: #7d8cff; }
.tone-violet { --dock-accent: #a78bfa; }

.dock-divider {
  width: 1px;
  height: 38px;
  flex: 0 0 1px;
  margin: 0 2px 5px;
  background: rgba(255, 255, 255, 0.14);
}

@media (max-width: 640px) {
  .dock { bottom: max(10px, env(safe-area-inset-bottom)); gap: 7px; min-height: 58px; padding: 7px 9px; border-radius: 18px; }
  .dock-item { width: 42px; height: 42px; flex-basis: 42px; border-radius: 10px; }
}

@media (prefers-reduced-motion: reduce) {
  .dock-item { transition: none; }
  .dock-item:hover,
  .dock-item:focus-visible,
  .dock-item:has(+ .dock-item:hover),
  .dock-item:hover + .dock-item { transform: none; }
}

@media (prefers-reduced-transparency: reduce) {
  .dock { background: #0c1627; backdrop-filter: none; }
}
</style>
