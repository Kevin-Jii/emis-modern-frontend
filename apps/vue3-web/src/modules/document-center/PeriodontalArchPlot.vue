<script setup lang="ts">
import {computed} from 'vue';
import {
  PERIODONTAL_SITE_CODES,
  periodontalAttachmentLevel,
  type PeriodontalToothCode,
  type PeriodontalToothEntry
} from './periodontal-chart';

const props = defineProps<{
  teeth: readonly PeriodontalToothCode[];
  entries: readonly PeriodontalToothEntry[];
}>();

const WIDTH = 992;
const HEIGHT = 116;
const BASELINE = 30;
const SCALE = 4;
const toothWidth = computed(() => WIDTH / props.teeth.length);
const entriesByTooth = computed(() => new Map(props.entries.map(entry => [entry.tooth, entry] as const)));

function clampedY(value: number) {
  return Math.max(6, Math.min(HEIGHT - 6, value));
}

function plotSegments(kind: 'gingival' | 'attachment') {
  const segments: string[] = [];
  let points: string[] = [];
  const flush = () => {
    if (points.length > 1) segments.push(points.join(' '));
    points = [];
  };
  props.teeth.forEach((tooth, toothIndex) => {
    const entry = entriesByTooth.value.get(tooth);
    if (!entry || entry.status === 'missing') {
      flush();
      return;
    }
    PERIODONTAL_SITE_CODES.forEach((siteCode, siteIndex) => {
      const site = entry.sites[siteCode];
      const x = toothIndex * toothWidth.value + (siteIndex + .5) * toothWidth.value / PERIODONTAL_SITE_CODES.length;
      const measurement = kind === 'gingival' ? site.gingivalMargin : periodontalAttachmentLevel(site);
      const y = kind === 'gingival' ? BASELINE - measurement * SCALE : BASELINE + measurement * SCALE;
      points.push(`${x.toFixed(1)},${clampedY(y).toFixed(1)}`);
    });
  });
  flush();
  return segments;
}

const gingivalSegments = computed(() => plotSegments('gingival'));
const attachmentSegments = computed(() => plotSegments('attachment'));
const pocketPoints = computed(() => props.teeth.flatMap((tooth, toothIndex) => {
  const entry = entriesByTooth.value.get(tooth);
  if (!entry || entry.status === 'missing') return [];
  return PERIODONTAL_SITE_CODES.flatMap((siteCode, siteIndex) => {
    const site = entry.sites[siteCode];
    if (site.probingDepth < 4) return [];
    return [{
      depth: site.probingDepth,
      x: toothIndex * toothWidth.value + (siteIndex + .5) * toothWidth.value / PERIODONTAL_SITE_CODES.length,
      y: clampedY(BASELINE + periodontalAttachmentLevel(site) * SCALE)
    }];
  });
}));
const missingTeeth = computed(() => props.teeth.flatMap((tooth, index) => (
  entriesByTooth.value.get(tooth)?.status === 'missing' ? [{tooth, index}] : []
)));
</script>

<template>
  <svg
    class="periodontal-arch-plot"
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    :width="WIDTH"
    :height="HEIGHT"
    role="img"
    aria-label="龈缘与附着水平曲线"
  >
    <rect width="100%" height="100%" fill="#fff" />
    <rect
      v-for="item in missingTeeth"
      :key="item.tooth"
      :x="item.index * toothWidth"
      y="0"
      :width="toothWidth"
      :height="HEIGHT"
      class="missing-band"
    />
    <line
      v-for="depth in [0, 4, 8, 12, 16, 20]"
      :key="depth"
      x1="0"
      :y1="clampedY(BASELINE + depth * SCALE)"
      :x2="WIDTH"
      :y2="clampedY(BASELINE + depth * SCALE)"
      :class="['depth-guide', {baseline: depth === 0}]"
    />
    <line
      v-for="index in props.teeth.length + 1"
      :key="`tooth-${index}`"
      :x1="(index - 1) * toothWidth"
      y1="0"
      :x2="(index - 1) * toothWidth"
      :y2="HEIGHT"
      class="tooth-guide"
    />
    <polyline v-for="(points, index) in gingivalSegments" :key="`gm-${index}`" :points="points" class="gingival-line" />
    <polyline v-for="(points, index) in attachmentSegments" :key="`al-${index}`" :points="points" class="attachment-line" />
    <circle
      v-for="(point, index) in pocketPoints"
      :key="`pocket-${index}`"
      :cx="point.x"
      :cy="point.y"
      :r="point.depth >= 6 ? 3 : 2.25"
      :class="point.depth >= 6 ? 'deep-pocket' : 'moderate-pocket'"
    />
  </svg>
</template>

<style scoped>
.periodontal-arch-plot {
  display: block;
  width: 992px;
  height: 116px;
  overflow: visible;
}
.missing-band { fill: #eef1f3; }
.depth-guide { stroke: #e4e9ec; stroke-width: 1; }
.depth-guide.baseline { stroke: #87969e; stroke-width: 1.25; }
.tooth-guide { stroke: #f0f3f5; stroke-width: 1; }
.gingival-line,
.attachment-line {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 2.2;
  vector-effect: non-scaling-stroke;
}
.gingival-line { stroke: #187d6d; }
.attachment-line { stroke: #256c9e; }
.moderate-pocket { fill: #d87816; }
.deep-pocket { fill: #ba2732; }
</style>
