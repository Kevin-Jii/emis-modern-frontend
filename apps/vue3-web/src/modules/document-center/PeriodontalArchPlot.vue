<script setup lang="ts">
import {computed} from 'vue';
import {
  PERIODONTAL_CHART_ASSET_BASE,
  PERIODONTAL_IMPLANT_COORDINATES,
  PERIODONTAL_PLOT_CONFIG,
  PERIODONTAL_PLOT_DISPLAY_HEIGHT,
  PERIODONTAL_PLOT_DISPLAY_WIDTH,
  PERIODONTAL_PLOT_HEIGHT,
  PERIODONTAL_PLOT_SCALE,
  PERIODONTAL_PLOT_WIDTH,
  PERIODONTAL_TOOTH_WIDTHS,
  PERIODONTAL_TOOTH_X_COORDINATES,
  type PeriodontalPlotView,
  type PeriodontalSiteCode,
  type PeriodontalToothCode,
  type PeriodontalToothEntry
} from './periodontal-chart';

const props = defineProps<{
  view: PeriodontalPlotView;
  teeth: readonly PeriodontalToothCode[];
  entries: readonly PeriodontalToothEntry[];
}>();

type PlotPoint = {x: number; y: number};
type ToothShape = {
  tooth: PeriodontalToothCode;
  gingival: PlotPoint[];
  pocket: PlotPoint[];
  polygon: PlotPoint[];
};

const config = computed(() => PERIODONTAL_PLOT_CONFIG[props.view]);
const entriesByTooth = computed(() => new Map(props.entries.map(entry => [entry.tooth, entry] as const)));
const oralView = computed(() => props.view === 'upper-oral' || props.view === 'lower-oral');

function siteOrder(tooth: PeriodontalToothCode): readonly PeriodontalSiteCode[] {
  const patientRight = tooth[0] === '1' || tooth[0] === '4';
  if (oralView.value) return patientRight ? ['DO', 'O', 'MO'] : ['MO', 'O', 'DO'];
  return patientRight ? ['DB', 'B', 'MB'] : ['MB', 'B', 'DB'];
}

function pointFor(entry: PeriodontalToothEntry, site: PeriodontalSiteCode) {
  const measurement = entry.sites[site];
  const direction = config.value.direction;
  const gingivalY = config.value.zeroLine - direction * measurement.gingivalMargin * PERIODONTAL_PLOT_SCALE;
  const pocketY = gingivalY + direction * measurement.probingDepth * PERIODONTAL_PLOT_SCALE;
  return {
    gingival: {x: PERIODONTAL_TOOTH_X_COORDINATES[entry.tooth][site] || 0, y: gingivalY},
    pocket: {x: PERIODONTAL_TOOTH_X_COORDINATES[entry.tooth][site] || 0, y: pocketY}
  };
}

const toothShapes = computed<ToothShape[]>(() => props.teeth.flatMap(tooth => {
  const entry = entriesByTooth.value.get(tooth);
  if (!entry || entry.status === 'missing') return [];
  const points = siteOrder(tooth).map(site => pointFor(entry, site));
  const gingival = points.map(point => point.gingival);
  const pocket = points.map(point => point.pocket);
  return [{tooth, gingival, pocket, polygon: [...gingival, ...pocket.slice().reverse()]}];
}));

const bridges = computed(() => props.teeth.slice(0, -1).flatMap((tooth, index) => {
  const nextTooth = props.teeth[index + 1];
  if ((tooth === '11' && nextTooth === '21') || (tooth === '41' && nextTooth === '31')) return [];
  const current = toothShapes.value.find(shape => shape.tooth === tooth);
  const next = toothShapes.value.find(shape => shape.tooth === nextTooth);
  if (!current || !next) return [];
  const gingival = [current.gingival[2], next.gingival[0]];
  const pocket = [current.pocket[2], next.pocket[0]];
  return [{
    key: `${tooth}-${nextTooth}`,
    gingival,
    pocket,
    polygon: [...gingival, ...pocket.slice().reverse()]
  }];
}));

const guideLines = computed(() => Array.from({length: 17}, (_, index) => (
  config.value.zeroLine + index * PERIODONTAL_PLOT_SCALE * config.value.direction
)));

const missingTeeth = computed(() => props.teeth.flatMap(tooth => {
  const entry = entriesByTooth.value.get(tooth);
  if (entry?.status !== 'missing') return [];
  const coords = Object.values(PERIODONTAL_TOOTH_X_COORDINATES[tooth]).filter((value): value is number => typeof value === 'number');
  const center = coords.reduce((total, value) => total + value, 0) / coords.length;
  const width = PERIODONTAL_TOOTH_WIDTHS[tooth];
  return [{tooth, x: center - width / 2, center, width}];
}));

const implantMarkers = computed(() => props.teeth.flatMap(tooth => {
  const entry = entriesByTooth.value.get(tooth);
  if (!entry?.implant || entry.status === 'missing') return [];
  const suffix = config.value.implantSurface;
  const key = `${tooth}${suffix}`;
  const coordinates = PERIODONTAL_IMPLANT_COORDINATES[key];
  if (!coordinates) return [];
  return [{tooth, key, ...coordinates, src: `${PERIODONTAL_CHART_ASSET_BASE}/implants/${key}.png`}];
}));

function points(value: readonly PlotPoint[]) {
  return value.map(point => `${point.x},${point.y}`).join(' ');
}
</script>

<template>
  <div
    class="periodontal-arch-plot"
    :data-periodontal-plot="props.view"
    :style="{width: `${PERIODONTAL_PLOT_DISPLAY_WIDTH}px`, height: `${PERIODONTAL_PLOT_DISPLAY_HEIGHT}px`}"
  >
    <img class="background-image" :src="config.image" alt="" draggable="false" />

    <div class="implant-layer" aria-hidden="true">
      <img
        v-for="marker in implantMarkers"
        :key="marker.key"
        class="implant-marker"
        :src="marker.src"
        alt=""
        :style="{left: `${marker.x}px`, top: `${marker.y}px`}"
      />
    </div>

    <svg
      class="plot-overlay"
      :viewBox="`0 0 ${PERIODONTAL_PLOT_WIDTH} ${PERIODONTAL_PLOT_HEIGHT}`"
      role="img"
      aria-label="牙周龈缘与探诊深度曲线"
    >
      <line
        v-for="(y, index) in guideLines"
        :key="`guide-${index}`"
        x1="0"
        :y1="y"
        :x2="PERIODONTAL_PLOT_WIDTH"
        :y2="y"
        class="millimetre-line"
      />

      <template v-for="bridge in bridges" :key="bridge.key">
        <polygon :points="points(bridge.polygon)" class="pocket-fill" />
        <polyline :points="points(bridge.pocket)" class="pocket-line" />
        <polyline :points="points(bridge.gingival)" class="gingival-line" />
      </template>

      <template v-for="shape in toothShapes" :key="shape.tooth">
        <polygon :points="points(shape.polygon)" class="pocket-fill" :data-tooth="shape.tooth" />
        <polyline :points="points(shape.pocket)" class="pocket-line" :data-tooth="shape.tooth" />
        <polyline :points="points(shape.gingival)" class="gingival-line" :data-tooth="shape.tooth" />
      </template>

      <g v-for="item in missingTeeth" :key="item.tooth" :data-missing-tooth="item.tooth">
        <rect :x="item.x" y="0" :width="item.width" :height="PERIODONTAL_PLOT_HEIGHT" class="missing-mask" />
        <line :x1="item.x" y1="0" :x2="item.x + item.width" :y2="PERIODONTAL_PLOT_HEIGHT" class="missing-diagonal" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.periodontal-arch-plot {
  position: relative;
  flex: none;
  overflow: hidden;
  background: #fff;
}
.background-image {
  position: absolute;
  z-index: 1;
  top: 0;
  left: -9px;
  width: 102.5%;
  height: 102.5%;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
}
.implant-layer {
  position: absolute;
  z-index: 3;
  top: 50%;
  left: 0;
  width: 100%;
  aspect-ratio: 790 / 162;
  transform: translateY(-50%);
  pointer-events: none;
}
.implant-marker {
  position: absolute;
  transform: translate(-50%, -50%);
}
.plot-overlay {
  position: absolute;
  z-index: 5;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.millimetre-line {
  stroke: #101010;
  stroke-width: 1.25;
}
.pocket-fill {
  fill: #000080;
  fill-opacity: .5;
  stroke: none;
}
.pocket-line,
.gingival-line {
  fill: none;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.pocket-line { stroke: #0000ff; }
.gingival-line { stroke: #ff0000; }
.missing-mask { fill: rgb(255 255 255 / 82%); }
.missing-diagonal {
  stroke: #101010;
  stroke-width: 1.5;
  stroke-linecap: round;
}
</style>
