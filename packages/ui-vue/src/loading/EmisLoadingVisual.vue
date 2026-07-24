<script setup lang="ts">
import {computed} from 'vue';
import {DataLine, FirstAidKit} from '@element-plus/icons-vue';
import type {LoadingAnimation} from './loading-machine';

const props = withDefaults(defineProps<{
  animation?: LoadingAnimation;
  progress?: number;
  size?: number;
}>(), {
  animation: 'orbit',
  size: 96
});

const visualStyle = computed(() => ({'--emis-loading-size': `${props.size}px`}));
const progressStyle = computed(() => ({'--emis-loading-progress': `${props.progress ?? 76}%`}));
</script>

<template>
  <div
    class="emis-loading-visual"
    :class="[`is-${animation}`, {'has-progress': progress !== undefined}]"
    :style="visualStyle"
    aria-hidden="true"
  >
    <template v-if="animation === 'orbit'">
      <span class="emis-loading-orbit orbit-outer"><i /></span>
      <span class="emis-loading-orbit orbit-inner"><i /></span>
      <span class="emis-loading-medical-mark"><FirstAidKit /></span>
    </template>

    <template v-else-if="animation === 'dots'">
      <span v-for="index in 10" :key="index" class="emis-loading-dot" :style="{'--dot-index': index}" />
    </template>

    <template v-else-if="animation === 'ring'">
      <span class="emis-loading-progress-ring" :style="progressStyle" />
      <span v-if="progress !== undefined" class="emis-loading-progress-value">{{ Math.round(progress) }}%</span>
    </template>

    <template v-else>
      <span class="emis-loading-heartbeat-line" />
      <DataLine class="emis-loading-heartbeat-icon" />
    </template>
  </div>
</template>

<style>
.emis-loading-visual {
  --emis-loading-size: 96px;
  position: relative;
  display: grid;
  width: var(--emis-loading-size);
  height: var(--emis-loading-size);
  flex: 0 0 auto;
  place-items: center;
  color: var(--emis-loading-accent, #2878d0);
}

.emis-loading-orbit {
  position: absolute;
  border: 1px solid color-mix(in srgb, var(--emis-loading-accent, #2878d0) 28%, transparent);
  border-radius: 50%;
}
.emis-loading-orbit i {
  position: absolute;
  top: 50%;
  left: 100%;
  display: block;
  width: 8px;
  height: 8px;
  border: 2px solid var(--emis-loading-surface, #f7fbff);
  border-radius: 50%;
  background: var(--emis-loading-accent, #2878d0);
  box-shadow: 0 2px 8px color-mix(in srgb, var(--emis-loading-accent, #2878d0) 34%, transparent);
  transform: translate(-50%, -50%);
}
.orbit-outer { width: 88%; height: 88%; }
.orbit-outer i { width: 10px; height: 10px; }
.orbit-inner { width: 61%; height: 61%; }
.orbit-inner i { left: 8%; width: 7px; height: 7px; }
.emis-loading-medical-mark {
  display: grid;
  width: 34%;
  height: 34%;
  place-items: center;
  border-radius: 30%;
  color: #f8fbff;
  background: var(--emis-loading-accent, #2878d0);
  box-shadow: 0 7px 18px color-mix(in srgb, var(--emis-loading-accent, #2878d0) 32%, transparent);
}
.emis-loading-medical-mark svg { width: 67%; height: 67%; }

.is-dots { transform: rotate(-90deg); }
.emis-loading-dot {
  --dot-angle: calc((var(--dot-index) - 1) * 36deg);
  position: absolute;
  top: 50%;
  left: 50%;
  width: 9%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: currentColor;
  opacity: calc(0.2 + (var(--dot-index) * 0.065));
  transform: translate(-50%, -50%) rotate(var(--dot-angle)) translateX(calc(var(--emis-loading-size) * 0.34));
}

.emis-loading-progress-ring {
  position: absolute;
  width: 76%;
  height: 76%;
  border-radius: 50%;
  background: conic-gradient(currentColor var(--emis-loading-progress), var(--emis-loading-track, #dceafb) 0);
  mask: radial-gradient(circle, transparent 54%, #111 56%);
  -webkit-mask: radial-gradient(circle, transparent 54%, #111 56%);
}
.emis-loading-progress-value {
  color: var(--emis-loading-text, #17345f);
  font-size: calc(var(--emis-loading-size) * 0.16);
  font-variant-numeric: tabular-nums;
  font-weight: 650;
}

.is-heartbeat { overflow: hidden; }
.emis-loading-heartbeat-line {
  position: absolute;
  left: 7%;
  width: 86%;
  height: 2px;
  background: var(--emis-loading-track, #dceafb);
}
.emis-loading-heartbeat-icon {
  position: relative;
  width: 80%;
  height: 80%;
  filter: drop-shadow(0 3px 8px color-mix(in srgb, var(--emis-loading-accent, #2878d0) 22%, transparent));
}

@media (prefers-reduced-motion: no-preference) {
  .orbit-outer { animation: emis-loading-spin 2s linear infinite; }
  .orbit-inner { animation: emis-loading-spin-reverse 1.45s linear infinite; }
  .is-dots { animation: emis-loading-spin 1.05s steps(10, end) infinite; }
  .is-ring:not(.has-progress) .emis-loading-progress-ring { animation: emis-loading-spin 1.25s cubic-bezier(.45, .05, .55, .95) infinite; }
  .emis-loading-heartbeat-icon { animation: emis-loading-heartbeat 1.15s cubic-bezier(.22, .8, .35, 1) infinite; }
}

@keyframes emis-loading-spin { to { transform: rotate(360deg); } }
@keyframes emis-loading-spin-reverse { to { transform: rotate(-360deg); } }
@keyframes emis-loading-heartbeat {
  0%, 100% { opacity: .45; transform: translateX(-3%) scale(.96); }
  45% { opacity: 1; transform: translateX(2%) scale(1.04); }
}
</style>
