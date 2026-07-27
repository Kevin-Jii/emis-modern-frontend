<script setup lang="ts">
import {computed} from 'vue';
import type {
  WorkstationPatientDirectoryRow,
  WorkstationPatientVitalSign
} from './workstation-patient-controller';
import {
  buildNewbornTemperatureSheetModel,
  type NewbornTemperatureSheetSlot
} from './newborn-temperature-sheet-model';
import {
  TEMPERATURE_SHEET_TIMES,
  type TemperatureSheetDetailKey,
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

const LEFT_WIDTH = 128;
const SLOT_WIDTH = 21;
const MAIN_HEIGHT = 840;
const BLANK_ROW_COUNT = 5;
const model = computed(() => buildNewbornTemperatureSheetModel(props.patient, props.records, props.startDate, props.endDate));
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
const axisLabels = Array.from({length: 8}, (_, index) => ({
  weight: 4500 - index * 500,
  temperature: 41 - index,
  y: (index + 1) / 8 * MAIN_HEIGHT
}));
const detailRows: Array<{key: TemperatureSheetDetailKey; label: string; granularity: 'slot' | 'day'}> = [
  {key: 'respiratory', label: '呼吸(次/分)', granularity: 'slot'},
  {key: 'bloodPressure', label: '血压(mmHg)', granularity: 'day'},
  {key: 'intake', label: '入水量(ml)', granularity: 'day'},
  {key: 'output', label: '出水量(ml)', granularity: 'day'},
  {key: 'stool', label: '大便(次)', granularity: 'day'},
  {key: 'urine', label: '小便(次)', granularity: 'day'}
];

type ChartPoint = {
  slot: NewbornTemperatureSheetSlot;
  x: number;
  y: number;
  value: number;
  kind?: TemperatureSheetTemperatureKind;
};

function slotX(slot: NewbornTemperatureSheetSlot) {
  return LEFT_WIDTH + (slot.index + 0.5) * SLOT_WIDTH;
}

function temperatureY(value: number) {
  return (42 - value) / 8 * MAIN_HEIGHT;
}

function weightY(value: number) {
  return (5000 - value) / 4000 * MAIN_HEIGHT;
}

function metricPoints(
  getter: (slot: NewbornTemperatureSheetSlot) => number | undefined,
  y: (value: number) => number,
  kind?: (slot: NewbornTemperatureSheetSlot) => TemperatureSheetTemperatureKind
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
const weightPoints = computed(() => metricPoints(
  slot => slot.weightGrams !== undefined && slot.weightGrams >= 1000 && slot.weightGrams <= 5000 ? slot.weightGrams : undefined,
  weightY
));
const focusSlotIndex = computed(() => props.focusRecord
  ? model.value.slots.findIndex(slot => slot.records.includes(props.focusRecord!))
  : -1);

function polyline(points: ChartPoint[]) {
  return points.map(point => `${point.x},${point.y}`).join(' ');
}

function trianglePoints(point: ChartPoint) {
  return `${point.x},${point.y - 5} ${point.x - 4.5},${point.y + 4} ${point.x + 4.5},${point.y + 4}`;
}

function cellClasses(slot: NewbornTemperatureSheetSlot) {
  return {'is-day-start': slot.timeIndex === 0, 'is-focus': slot.index === focusSlotIndex.value};
}

function slotTitle(slot: NewbornTemperatureSheetSlot) {
  return `${slot.date} ${String(slot.hour).padStart(2, '0')}:00`;
}

function dayDetail(slots: NewbornTemperatureSheetSlot[], key: TemperatureSheetDetailKey) {
  return Array.from(new Set(slots.map(slot => slot.details[key]).filter(Boolean))).join(' / ');
}

function dayCellClasses(dayIndex: number) {
  return {'is-focus': focusSlotIndex.value >= dayIndex * TEMPERATURE_SHEET_TIMES.length
    && focusSlotIndex.value < (dayIndex + 1) * TEMPERATURE_SHEET_TIMES.length};
}
</script>

<template>
  <div class="newborn-temperature-sheet-scroll">
    <article class="newborn-temperature-sheet-paper" :style="{width: `${paperWidth}px`}" aria-label="新生儿体温单">
      <header class="newborn-temperature-sheet-patient">
        <span>母亲姓名:<strong>{{ model.meta.motherName }}</strong></span>
        <span>出生日期:<strong>{{ model.meta.birthDate }}</strong></span>
        <span>科室:<strong>{{ model.meta.department }}</strong></span>
        <span>床位号:<strong>{{ model.meta.bedNumber }}</strong></span>
        <span>病案号:<strong>{{ model.meta.medicalRecordNumber }}</strong></span>
      </header>

      <div class="newborn-temperature-sheet-grid header-row" :style="gridStyle">
        <div class="row-label">住院日期</div>
        <div v-for="day in model.days" :key="`date-${day.date}`" class="day-cell" :style="{gridColumn: `span ${TEMPERATURE_SHEET_TIMES.length}`}">{{ day.dateLabel }}</div>
      </div>
      <div class="newborn-temperature-sheet-grid header-row" :style="gridStyle">
        <div class="row-label">出生天数</div>
        <div v-for="day in model.days" :key="`birth-${day.date}`" class="day-cell" :style="{gridColumn: `span ${TEMPERATURE_SHEET_TIMES.length}`}">{{ day.birthDay }}</div>
      </div>
      <div class="newborn-temperature-sheet-grid time-row" :style="gridStyle">
        <div class="row-label">时间</div>
        <div v-for="slot in model.slots" :key="`time-${slot.key}`" class="slot-cell" :class="cellClasses(slot)">{{ slot.hour }}</div>
      </div>

      <svg class="newborn-main-chart" :width="paperWidth" :height="MAIN_HEIGHT" :viewBox="`0 0 ${paperWidth} ${MAIN_HEIGHT}`" role="img" aria-label="新生儿体重与体温曲线">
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
        <text x="22" y="20" class="weight-text axis-heading">体重</text>
        <text x="28" y="40" class="weight-text axis-heading">(g)</text>
        <text x="86" y="20" class="temperature-text axis-heading">体温</text>
        <text x="84" y="40" class="temperature-text axis-heading">(℃)</text>
        <g v-for="label in axisLabels" :key="`axis-${label.temperature}`">
          <text x="57" :y="Math.min(MAIN_HEIGHT - 5, label.y + 5)" text-anchor="end" class="weight-text axis-value">{{ label.weight }}</text>
          <text x="102" :y="Math.min(MAIN_HEIGHT - 5, label.y + 5)" text-anchor="end" class="temperature-text axis-value">{{ label.temperature }}</text>
        </g>

        <polyline v-if="weightPoints.length > 1" :points="polyline(weightPoints)" class="weight-line" />
        <polyline v-if="temperaturePoints.length > 1" :points="polyline(temperaturePoints)" class="temperature-line" />

        <circle v-for="point in weightPoints" :key="`weight-${point.slot.key}`" :cx="point.x" :cy="point.y" r="4" class="weight-point">
          <title>{{ slotTitle(point.slot) }} 体重 {{ point.value }}g</title>
        </circle>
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
          :x="slotX(slot) - 6"
          y="12"
          class="event-text"
        >{{ slot.eventText }}</text>
      </svg>

      <div v-for="row in detailRows" :key="row.key" class="newborn-temperature-sheet-grid detail-row" :style="gridStyle">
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

      <div v-for="rowIndex in BLANK_ROW_COUNT" :key="`blank-${rowIndex}`" class="newborn-temperature-sheet-grid blank-row" :style="gridStyle">
        <div class="row-label" />
        <div v-for="slot in model.slots" :key="`blank-${rowIndex}-${slot.key}`" class="slot-cell" :class="cellClasses(slot)" />
      </div>

      <footer class="newborn-temperature-sheet-legend">
        <span>标注:</span>
        <span>口温 <i class="legend-dot blue-dot" /></span>
        <span>腋温 <i class="legend-cross">×</i></span>
        <span>肛温 <i class="legend-rectal">⊙</i></span>
        <span>耳温 <i class="legend-triangle">▲</i></span>
        <span>心率 <i class="legend-heart">○</i></span>
        <span>体重 <i class="legend-dot red-dot" /></span>
      </footer>
    </article>
  </div>
</template>

<style scoped>
.newborn-temperature-sheet-scroll { max-width: 100%; overflow: auto; padding-bottom: 6px; }
.newborn-temperature-sheet-paper { box-sizing: border-box; margin-inline: auto; color: #111; background: #fff; font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif; font-size: 13px; }
.newborn-temperature-sheet-patient { display: flex; min-height: 54px; align-items: flex-end; justify-content: space-between; gap: 12px; padding: 0 2px 8px; border-bottom: 1px solid #777d82; font-size: 16px; }
.newborn-temperature-sheet-patient span { min-width: 0; white-space: nowrap; }
.newborn-temperature-sheet-patient strong { margin-left: 3px; font-weight: 500; }
.newborn-temperature-sheet-grid { display: grid; box-sizing: border-box; }
.row-label, .day-cell, .slot-cell { box-sizing: border-box; min-width: 0; border-right: 1px solid #c8c8c8; border-bottom: 1px solid #777d82; text-align: center; }
.row-label { display: flex; min-height: 22px; align-items: center; justify-content: center; padding: 1px 4px; border-left: 1px solid #777d82; font-weight: 500; }
.day-cell { display: grid; min-height: 22px; place-items: center; border-right-color: #f01818; font-size: 14px; }
.time-row .row-label, .time-row .slot-cell { min-height: 24px; }
.slot-cell { display: grid; min-height: 22px; place-items: center; overflow: hidden; padding: 1px; font-variant-numeric: tabular-nums; line-height: 1.1; text-overflow: ellipsis; white-space: nowrap; }
.time-row .slot-cell { color: #111; font-size: 13px; }
.time-row .slot-cell:nth-child(6n + 2), .slot-cell.is-day-start { border-left: 1px solid #f01818; }
.time-row .slot-cell:nth-child(6n + 2), .time-row .slot-cell:nth-child(6n + 7) { color: #f01818; }
.slot-cell.is-focus, .detail-day-cell.is-focus { background: #eef6ff; }
.newborn-main-chart { display: block; border-left: 1px solid #777d82; border-bottom: 1px solid #777d82; background: #fff; }
.grid-minor { stroke: #c8c8c8; stroke-width: .65; }
.grid-major, .axis-line { stroke: #666; stroke-width: 1; }
.day-divider { stroke: #f01818; stroke-width: 1; }
.focus-column { fill: #0c68d6; opacity: .055; }
.axis-heading { font-size: 14px; }
.axis-value { font-size: 14px; font-variant-numeric: tabular-nums; }
.weight-text { fill: #f01818; }
.temperature-text { fill: #001eff; }
.weight-line { fill: none; stroke: #f01818; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.temperature-line { fill: none; stroke: #001eff; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.weight-point { fill: #f01818; stroke: #f01818; }
.temperature-oral { fill: #001eff; stroke: #001eff; }
.temperature-axillary line { stroke: #001eff; stroke-width: 1.7; }
.temperature-rectal { fill: #fff; stroke: #001eff; stroke-width: 1.3; }
.temperature-rectal-dot { fill: #001eff; }
.temperature-ear { fill: #001eff; }
.event-text { fill: #f01818; font-size: 14px; writing-mode: vertical-rl; }
.detail-row .row-label, .detail-row .slot-cell { min-height: 24px; }
.detail-row .row-label { justify-content: flex-start; padding-left: 4px; }
.detail-day-cell { display: grid; min-width: 0; min-height: 24px; place-items: center; overflow: hidden; padding: 1px 4px; border-right: 1px solid #f01818; border-bottom: 1px solid #c8c8c8; font-variant-numeric: tabular-nums; text-overflow: ellipsis; white-space: nowrap; }
.blank-row .row-label, .blank-row .slot-cell { min-height: 22px; border-bottom-color: #d8d8d8; }
.newborn-temperature-sheet-legend { display: flex; min-height: 58px; align-items: center; gap: 24px; padding: 0 10px; border-top: 1px solid #777d82; font-size: 14px; }
.newborn-temperature-sheet-legend span { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.newborn-temperature-sheet-legend i { display: inline-grid; width: 18px; height: 18px; place-items: center; font-style: normal; line-height: 1; }
.legend-dot { width: 10px !important; height: 10px !important; border-radius: 50%; }
.blue-dot { background: #001eff; }
.red-dot { background: #f01818; }
.legend-cross, .legend-rectal, .legend-triangle { color: #001eff; font-size: 16px; }
.legend-heart { color: #f01818; font-size: 18px; }

@media print {
  .newborn-temperature-sheet-scroll { overflow: visible; }
  .newborn-temperature-sheet-paper { width: 100% !important; break-inside: avoid; }
}
</style>
