<script setup lang="ts">
import {computed} from 'vue';
import type {
  WorkstationPatientDirectoryRow,
  WorkstationPatientVitalSign
} from './workstation-patient-controller';
import {
  buildTemperatureSheetModel,
  TEMPERATURE_SHEET_TIMES,
  type TemperatureSheetDetailKey,
  type TemperatureSheetSlot,
  type TemperatureSheetTemperatureKind
} from './temperature-sheet-model';

const props = withDefaults(defineProps<{
  patient?: WorkstationPatientDirectoryRow;
  records: WorkstationPatientVitalSign[];
  startDate: string;
  endDate: string;
  focusRecord?: WorkstationPatientVitalSign;
}>(), {
  patient: undefined,
  focusRecord: undefined
});

const LEFT_WIDTH = 108;
const SLOT_WIDTH = 20;
const MAIN_HEIGHT = 560;
const PAIN_HEIGHT = 112;
const model = computed(() => buildTemperatureSheetModel(props.patient, props.records, props.startDate, props.endDate));
const paperWidth = computed(() => LEFT_WIDTH + Math.max(1, model.value.slots.length) * SLOT_WIDTH);
const gridStyle = computed(() => ({
  width: `${paperWidth.value}px`,
  gridTemplateColumns: `${LEFT_WIDTH}px repeat(${Math.max(1, model.value.slots.length)}, ${SLOT_WIDTH}px)`
}));
const horizontalGrid = Array.from({length: 41}, (_, index) => ({
  index,
  y: index / 40 * MAIN_HEIGHT,
  major: index % 5 === 0
}));
const mainAxisLabels = Array.from({length: 8}, (_, index) => ({
  pulse: 160 - index * 20,
  temperature: 41 - index,
  y: (index + 1) / 8 * MAIN_HEIGHT
}));
const painAxisLabels = [10, 8, 6, 4, 2, 0].map(value => ({
  value,
  y: (10 - value) / 10 * PAIN_HEIGHT
}));
const detailRows: Array<{key: TemperatureSheetDetailKey; label: string; granularity: 'slot' | 'day'}> = [
  {key: 'respiratory', label: '呼吸(次/分)', granularity: 'slot'},
  {key: 'bloodPressure', label: '血压(mmHg)', granularity: 'day'},
  {key: 'intake', label: '入水量(ml)', granularity: 'day'},
  {key: 'output', label: '出水量(ml)', granularity: 'day'},
  {key: 'stool', label: '大便(次)', granularity: 'day'},
  {key: 'urine', label: '小便(次)', granularity: 'day'},
  {key: 'height', label: '身高(cm)', granularity: 'day'},
  {key: 'weight', label: '体重(kg)', granularity: 'day'},
  {key: 'allergy', label: '过敏药', granularity: 'day'}
];

type MainPoint = {
  slot: TemperatureSheetSlot;
  x: number;
  y: number;
  value: number;
  kind?: TemperatureSheetTemperatureKind;
};

function slotX(slot: TemperatureSheetSlot) {
  return LEFT_WIDTH + (slot.index + 0.5) * SLOT_WIDTH;
}

function temperatureY(value: number) {
  return (42 - value) / 8 * MAIN_HEIGHT;
}

function pulseY(value: number) {
  return (180 - value) / 160 * MAIN_HEIGHT;
}

function painY(value: number) {
  return (10 - value) / 10 * PAIN_HEIGHT;
}

function metricPoints(
  getter: (slot: TemperatureSheetSlot) => number | undefined,
  y: (value: number) => number,
  kind?: (slot: TemperatureSheetSlot) => TemperatureSheetTemperatureKind
) {
  return model.value.slots.flatMap(slot => {
    const value = getter(slot);
    if (value === undefined || !Number.isFinite(value)) return [];
    return [{slot, value, x: slotX(slot), y: y(value), kind: kind?.(slot)}];
  });
}

const temperaturePoints = computed(() => metricPoints(
  slot => slot.temperature !== undefined && slot.temperature >= 34 && slot.temperature <= 42 ? slot.temperature : undefined,
  temperatureY,
  slot => slot.temperatureKind
));
const pulsePoints = computed(() => metricPoints(
  slot => slot.pulse !== undefined && slot.pulse >= 20 && slot.pulse <= 180 ? slot.pulse : undefined,
  pulseY
));
const heartRatePoints = computed(() => metricPoints(
  slot => slot.heartRate !== undefined && slot.heartRate >= 20 && slot.heartRate <= 180 ? slot.heartRate : undefined,
  pulseY
));
const painPoints = computed(() => metricPoints(
  slot => slot.painScore !== undefined && slot.painScore >= 0 && slot.painScore <= 10 ? slot.painScore : undefined,
  painY
));
const focusSlotIndex = computed(() => props.focusRecord
  ? model.value.slots.findIndex(slot => slot.records.includes(props.focusRecord!))
  : -1);

function polyline(points: MainPoint[]) {
  return points.map(point => `${point.x},${point.y}`).join(' ');
}

function trianglePoints(point: MainPoint) {
  return `${point.x},${point.y - 5} ${point.x - 4.5},${point.y + 4} ${point.x + 4.5},${point.y + 4}`;
}

function cellClasses(slot: TemperatureSheetSlot) {
  return {'is-day-start': slot.timeIndex === 0, 'is-focus': slot.index === focusSlotIndex.value};
}

function slotTitle(slot: TemperatureSheetSlot) {
  return `${slot.date} ${String(slot.hour).padStart(2, '0')}:00`;
}

function dayDetail(slots: TemperatureSheetSlot[], key: TemperatureSheetDetailKey) {
  return Array.from(new Set(slots.map(slot => slot.details[key]).filter(Boolean))).join(' / ');
}

function dayCellClasses(dayIndex: number) {
  return {'is-focus': focusSlotIndex.value >= dayIndex * TEMPERATURE_SHEET_TIMES.length
    && focusSlotIndex.value < (dayIndex + 1) * TEMPERATURE_SHEET_TIMES.length};
}
</script>

<template>
  <div class="temperature-sheet-scroll">
    <article class="temperature-sheet-paper" :style="{width: `${paperWidth}px`}" aria-label="患者体温单">
      <header class="temperature-sheet-patient">
        <span>姓名:<strong>{{ model.meta.patientName || '/' }}</strong></span>
        <span>入院日期:<strong>{{ model.meta.admissionDate || '/' }}</strong></span>
        <span>科室:<strong>{{ model.meta.department || '/' }}</strong></span>
        <span>诊断:<strong>{{ model.meta.diagnosis || '/' }}</strong></span>
        <span>床位号:<strong>{{ model.meta.bedNumber || '/' }}</strong></span>
        <span>病案号:<strong>{{ model.meta.medicalRecordNumber || '/' }}</strong></span>
      </header>

      <div class="temperature-sheet-grid header-row" :style="gridStyle">
        <div class="row-label">住院日期</div>
        <div v-for="day in model.days" :key="`date-${day.date}`" class="day-cell" :style="{gridColumn: `span ${TEMPERATURE_SHEET_TIMES.length}`}">{{ day.dateLabel }}</div>
      </div>
      <div class="temperature-sheet-grid header-row" :style="gridStyle">
        <div class="row-label">住院天数</div>
        <div v-for="day in model.days" :key="`hospital-${day.date}`" class="day-cell" :style="{gridColumn: `span ${TEMPERATURE_SHEET_TIMES.length}`}">{{ day.hospitalDay }}</div>
      </div>
      <div class="temperature-sheet-grid header-row" :style="gridStyle">
        <div class="row-label">手术后天数</div>
        <div v-for="day in model.days" :key="`operation-${day.date}`" class="day-cell" :style="{gridColumn: `span ${TEMPERATURE_SHEET_TIMES.length}`}">{{ day.postoperativeDay }}</div>
      </div>
      <div class="temperature-sheet-grid time-row" :style="gridStyle">
        <div class="row-label">时间</div>
        <div v-for="slot in model.slots" :key="`time-${slot.key}`" class="slot-cell" :class="cellClasses(slot)">{{ slot.hour }}</div>
      </div>

      <svg class="temperature-main-chart" :width="paperWidth" :height="MAIN_HEIGHT" :viewBox="`0 0 ${paperWidth} ${MAIN_HEIGHT}`" role="img" aria-label="体温与脉搏曲线">
        <rect :x="LEFT_WIDTH" :width="paperWidth - LEFT_WIDTH" :height="MAIN_HEIGHT" fill="#fff" />
        <rect v-if="focusSlotIndex >= 0" :x="LEFT_WIDTH + focusSlotIndex * SLOT_WIDTH" :width="SLOT_WIDTH" :height="MAIN_HEIGHT" class="focus-column" />
        <line v-for="line in horizontalGrid" :key="`horizontal-${line.index}`" :x1="LEFT_WIDTH" :x2="paperWidth" :y1="line.y" :y2="line.y" :class="line.major ? 'grid-major' : 'grid-minor'" />
        <line
          v-for="index in model.slots.length + 1"
          :key="`vertical-${index}`"
          :x1="LEFT_WIDTH + (index - 1) * SLOT_WIDTH"
          :x2="LEFT_WIDTH + (index - 1) * SLOT_WIDTH"
          y1="0"
          :y2="MAIN_HEIGHT"
          :class="(index - 1) % TEMPERATURE_SHEET_TIMES.length === 0 ? 'day-divider' : 'grid-minor'"
        />
        <line :x1="LEFT_WIDTH" :x2="LEFT_WIDTH" y1="0" :y2="MAIN_HEIGHT" class="axis-line" />
        <text x="8" y="17" class="pulse-text axis-heading">脉搏</text>
        <text x="8" y="32" class="pulse-text axis-heading">(次/分)</text>
        <text x="66" y="17" class="temperature-text axis-heading">体温</text>
        <text x="72" y="32" class="temperature-text axis-heading">(℃)</text>
        <g v-for="label in mainAxisLabels" :key="`axis-${label.temperature}`">
          <text x="26" :y="Math.min(MAIN_HEIGHT - 4, label.y + 4)" text-anchor="end" class="pulse-text axis-value">{{ label.pulse }}</text>
          <text x="88" :y="Math.min(MAIN_HEIGHT - 4, label.y + 4)" text-anchor="end" class="temperature-text axis-value">{{ label.temperature }}</text>
        </g>

        <polyline v-if="pulsePoints.length > 1" :points="polyline(pulsePoints)" class="pulse-line" />
        <polyline v-if="heartRatePoints.length > 1" :points="polyline(heartRatePoints)" class="heart-rate-line" />
        <polyline v-if="temperaturePoints.length > 1" :points="polyline(temperaturePoints)" class="temperature-line" />

        <g v-for="point in pulsePoints" :key="`pulse-${point.slot.key}`">
          <circle :cx="point.x" :cy="point.y" r="4" class="pulse-point"><title>{{ slotTitle(point.slot) }} 脉搏 {{ point.value }}次/分</title></circle>
        </g>
        <g v-for="point in heartRatePoints" :key="`heart-${point.slot.key}`">
          <circle :cx="point.x" :cy="point.y" r="4" class="heart-rate-point"><title>{{ slotTitle(point.slot) }} 心率 {{ point.value }}次/分</title></circle>
        </g>
        <g v-for="point in temperaturePoints" :key="`temperature-${point.slot.key}`" class="temperature-point">
          <circle v-if="point.kind === 'oral'" :cx="point.x" :cy="point.y" r="4" class="temperature-oral" />
          <g v-else-if="point.kind === 'axillary'" class="temperature-axillary">
            <line :x1="point.x - 4" :x2="point.x + 4" :y1="point.y - 4" :y2="point.y + 4" />
            <line :x1="point.x + 4" :x2="point.x - 4" :y1="point.y - 4" :y2="point.y + 4" />
          </g>
          <g v-else-if="point.kind === 'rectal'">
            <circle :cx="point.x" :cy="point.y" r="4.5" class="temperature-rectal" />
            <circle :cx="point.x" :cy="point.y" r="1.5" class="temperature-rectal-dot" />
          </g>
          <polygon v-else :points="trianglePoints(point)" class="temperature-ear" />
          <title>{{ slotTitle(point.slot) }} 体温 {{ point.value }}℃</title>
        </g>
        <text
          v-for="slot in model.slots.filter(item => item.eventText)"
          :key="`event-${slot.key}`"
          :x="slotX(slot) - 5"
          y="45"
          class="event-text"
        >{{ slot.eventText }}</text>
      </svg>

      <svg class="temperature-pain-chart" :width="paperWidth" :height="PAIN_HEIGHT" :viewBox="`0 0 ${paperWidth} ${PAIN_HEIGHT}`" role="img" aria-label="疼痛评分曲线">
        <rect :x="LEFT_WIDTH" :width="paperWidth - LEFT_WIDTH" :height="PAIN_HEIGHT" fill="#fff" />
        <rect v-if="focusSlotIndex >= 0" :x="LEFT_WIDTH + focusSlotIndex * SLOT_WIDTH" :width="SLOT_WIDTH" :height="PAIN_HEIGHT" class="focus-column" />
        <line v-for="label in painAxisLabels" :key="`pain-horizontal-${label.value}`" :x1="LEFT_WIDTH" :x2="paperWidth" :y1="label.y" :y2="label.y" :class="label.value % 2 === 0 ? 'grid-major' : 'grid-minor'" />
        <line
          v-for="index in model.slots.length + 1"
          :key="`pain-vertical-${index}`"
          :x1="LEFT_WIDTH + (index - 1) * SLOT_WIDTH"
          :x2="LEFT_WIDTH + (index - 1) * SLOT_WIDTH"
          y1="0"
          :y2="PAIN_HEIGHT"
          :class="(index - 1) % TEMPERATURE_SHEET_TIMES.length === 0 ? 'day-divider' : 'grid-minor'"
        />
        <text x="8" :y="PAIN_HEIGHT / 2 + 4" class="pain-heading">疼痛评分</text>
        <text v-for="label in painAxisLabels" :key="`pain-label-${label.value}`" x="92" :y="Math.min(PAIN_HEIGHT - 4, label.y + 4)" text-anchor="end" class="pain-axis-value">{{ label.value }}</text>
        <polyline v-if="painPoints.length > 1" :points="polyline(painPoints)" class="pain-line" />
        <circle v-for="point in painPoints" :key="`pain-${point.slot.key}`" :cx="point.x" :cy="point.y" r="3.5" class="pain-point"><title>{{ slotTitle(point.slot) }} 疼痛 {{ point.value }}分</title></circle>
      </svg>

      <div v-for="row in detailRows" :key="row.key" class="temperature-sheet-grid detail-row" :style="gridStyle">
        <div class="row-label">{{ row.label }}</div>
        <template v-if="row.granularity === 'slot'">
          <div v-for="slot in model.slots" :key="`${row.key}-${slot.key}`" class="slot-cell" :class="cellClasses(slot)" :title="slot.details[row.key]">{{ slot.details[row.key] }}</div>
        </template>
        <template v-else>
          <div
            v-for="(day, dayIndex) in model.days"
            :key="`${row.key}-${day.date}`"
            class="detail-day-cell"
            :class="dayCellClasses(dayIndex)"
            :style="{gridColumn: `span ${TEMPERATURE_SHEET_TIMES.length}`}"
            :title="dayDetail(day.slots, row.key)"
          >{{ dayDetail(day.slots, row.key) }}</div>
        </template>
      </div>

      <footer class="temperature-sheet-legend">
        <span>标注:</span>
        <span>口温 <i class="legend-dot blue-dot" /></span>
        <span>腋温 <i class="legend-cross">×</i></span>
        <span>肛温 <i class="legend-rectal">⊙</i></span>
        <span>耳温 <i class="legend-triangle">▲</i></span>
        <span>心率 <i class="legend-heart">○</i></span>
        <span>脉搏 <i class="legend-dot red-dot" /></span>
      </footer>
    </article>
  </div>
</template>

<style scoped>
.temperature-sheet-scroll { max-width: 100%; overflow: auto; padding-bottom: 6px; }
.temperature-sheet-paper { box-sizing: border-box; margin-inline: auto; color: #111; background: #fff; font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif; font-size: 11px; }
.temperature-sheet-patient { display: flex; min-height: 34px; align-items: center; gap: 8px 24px; flex-wrap: wrap; padding: 0 8px; border-bottom: 1px solid #60656a; font-size: 12px; }
.temperature-sheet-patient span { white-space: nowrap; }
.temperature-sheet-patient strong { margin-left: 3px; font-weight: 500; }
.temperature-sheet-grid { display: grid; box-sizing: border-box; }
.row-label, .day-cell, .slot-cell { box-sizing: border-box; min-width: 0; border-right: 1px solid #c9cdd1; border-bottom: 1px solid #777d82; text-align: center; }
.row-label { display: flex; min-height: 24px; align-items: center; justify-content: center; padding: 2px 4px; border-left: 1px solid #777d82; font-weight: 600; }
.day-cell { display: grid; min-height: 24px; place-items: center; border-right-color: #ef4c4c; font-size: 12px; }
.header-row .row-label, .header-row .day-cell { border-top: 0; }
.time-row .row-label, .time-row .slot-cell { min-height: 26px; }
.slot-cell { display: grid; min-height: 24px; place-items: center; overflow: hidden; padding: 1px; font-variant-numeric: tabular-nums; line-height: 1.15; text-overflow: ellipsis; white-space: nowrap; }
.slot-cell.is-day-start { border-left: 1px solid #ef4c4c; }
.slot-cell.is-focus { background: #eef6ff; }
.temperature-main-chart, .temperature-pain-chart { display: block; border-left: 1px solid #777d82; border-bottom: 1px solid #777d82; background: #fff; }
.grid-minor { stroke: #c9cdd1; stroke-width: .65; }
.grid-major, .axis-line { stroke: #6e7479; stroke-width: 1; }
.day-divider { stroke: #ef4c4c; stroke-width: 1; }
.focus-column { fill: #0c68d6; opacity: .055; }
.axis-heading { font-size: 10px; font-weight: 600; }
.axis-value, .pain-axis-value { font-size: 10px; font-variant-numeric: tabular-nums; }
.pulse-text, .pain-heading, .pain-axis-value { fill: #f01818; }
.temperature-text { fill: #173fff; }
.temperature-line { fill: none; stroke: #173fff; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.pulse-line, .heart-rate-line { fill: none; stroke: #f01818; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.2; }
.heart-rate-line { opacity: .72; }
.pulse-point { fill: #f01818; stroke: #f01818; }
.heart-rate-point { fill: #fff; stroke: #f01818; stroke-width: 1.2; }
.temperature-oral { fill: #173fff; stroke: #173fff; }
.temperature-axillary line { stroke: #173fff; stroke-width: 1.5; }
.temperature-rectal { fill: #fff; stroke: #173fff; stroke-width: 1.2; }
.temperature-rectal-dot { fill: #173fff; }
.temperature-ear { fill: #173fff; }
.event-text { fill: #f01818; font-size: 11px; writing-mode: vertical-rl; }
.pain-heading { font-size: 11px; font-weight: 600; }
.pain-line { fill: none; stroke: #f01818; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.2; }
.pain-point { fill: #f01818; stroke: #f01818; }
.detail-row .row-label, .detail-row .slot-cell { min-height: 25px; }
.detail-row .row-label { justify-content: flex-start; padding-left: 8px; font-weight: 500; }
.detail-day-cell { display: grid; min-width: 0; min-height: 25px; place-items: center; overflow: hidden; padding: 1px 4px; border-right: 1px solid #ef4c4c; border-bottom: 1px solid #777d82; font-variant-numeric: tabular-nums; text-overflow: ellipsis; white-space: nowrap; }
.detail-day-cell.is-focus { background: #eef6ff; }
.temperature-sheet-legend { display: flex; min-height: 34px; align-items: center; gap: 18px; padding: 0 8px; border-top: 1px solid #777d82; border-bottom: 1px solid #777d82; font-size: 11px; }
.temperature-sheet-legend span { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.temperature-sheet-legend i { display: inline-grid; width: 12px; height: 12px; place-items: center; font-style: normal; line-height: 1; }
.legend-dot { width: 8px !important; height: 8px !important; border-radius: 50%; }
.blue-dot { background: #173fff; }
.red-dot { background: #f01818; }
.legend-cross, .legend-rectal, .legend-triangle { color: #173fff; font-size: 14px; }
.legend-heart { color: #f01818; font-size: 16px; }

@media print {
  .temperature-sheet-scroll { overflow: visible; }
  .temperature-sheet-paper { width: 100% !important; break-inside: avoid; }
}
</style>
