<script setup lang="ts">
import {computed} from 'vue';
import type {PeriodontalToothCode} from './periodontal-chart';
import {periodontalToothVisual} from './periodontal-tooth-visual';

const props = withDefaults(defineProps<{
  tooth: PeriodontalToothCode;
  selected?: boolean;
  active?: boolean;
}>(), {
  selected: false,
  active: false
});

const visual = computed(() => periodontalToothVisual(props.tooth));
</script>

<template>
  <svg
    class="periodontal-tooth-icon"
    :class="[`is-${visual.isUpper ? 'upper' : 'lower'}`, `is-${visual.kind}`, {'is-selected': props.selected, 'is-active': props.active}]"
    :data-arch="visual.isUpper ? 'upper' : 'lower'"
    :data-tooth-kind="visual.kind"
    viewBox="0 0 40 64"
    aria-hidden="true"
    focusable="false"
  >
    <rect class="state-ring" x="1.25" y="1.25" width="37.5" height="61.5" rx="5" />

    <g :transform="visual.isUpper ? 'translate(40 64) rotate(180)' : undefined">
      <path class="tooth-body" :d="visual.bodyPath" />
      <path v-for="(detailPath, index) in visual.detailPaths || []" :key="index" class="tooth-detail" :d="detailPath" />
    </g>
  </svg>
</template>

<style scoped>
.periodontal-tooth-icon {
  --tooth-fill: #fbfcfd;
  --tooth-stroke: #566873;
  --tooth-detail: #91a0a8;
  display: block;
  width: 34px;
  height: 58px;
  max-width: 100%;
  overflow: visible;
  color: var(--tooth-stroke);
}

.state-ring {
  fill: transparent;
  stroke: transparent;
  stroke-width: 1.5;
}

.tooth-body,
.tooth-detail {
  vector-effect: non-scaling-stroke;
}

.tooth-body {
  fill: var(--tooth-fill);
  stroke: var(--tooth-stroke);
  stroke-width: 1.15;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.tooth-detail {
  fill: none;
  stroke: var(--tooth-detail);
  stroke-width: .75;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.is-selected {
  --tooth-fill: #dff2f3;
  --tooth-stroke: #237881;
  --tooth-detail: #4f959b;
}

.is-active {
  --tooth-stroke: #0d6974;
  --tooth-detail: #2d7f88;
}

.is-active .state-ring {
  fill: rgb(18 123 135 / 4%);
  stroke: rgb(18 123 135 / 42%);
}

.is-active .tooth-body {
  stroke-width: 1.55;
}

@media (forced-colors: active) {
  .periodontal-tooth-icon {
    --tooth-fill: Canvas;
    --tooth-stroke: CanvasText;
    --tooth-detail: CanvasText;
  }

  .is-active .state-ring { stroke: Highlight; }
  .is-selected .tooth-body { fill: Highlight; }
}
</style>
