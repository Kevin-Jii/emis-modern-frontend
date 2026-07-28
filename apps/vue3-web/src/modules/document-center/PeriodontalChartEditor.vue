<script setup lang="ts">
import { computed, ref } from 'vue';
import PeriodontalArchPlot from './PeriodontalArchPlot.vue';
import {
  clonePeriodontalChartPayload,
  PERIODONTAL_LOWER_TEETH,
  PERIODONTAL_UPPER_TEETH,
  PERIODONTAL_TOOTH_WIDTHS,
  periodontalAttachmentLevel,
  periodontalChartSummary,
  periodontalSiteShortLabel,
  type PeriodontalChartPayload,
  type PeriodontalSiteCode,
  type PeriodontalToothCode,
  type PeriodontalToothEntry
} from './periodontal-chart';

type NumberField = 'gingivalMargin' | 'probingDepth';
type MarkerField = 'bleeding' | 'plaque';
type ChartSide = 'facial' | 'oral';
type ChartRow = {
  key: string;
  label: string;
  kind: 'tooth' | 'mobility' | 'implant' | 'furcation' | 'marker' | 'number' | 'attachment' | 'note';
  side?: ChartSide;
  field?: NumberField | MarkerField;
};

const props = withDefaults(defineProps<{
  modelValue: PeriodontalChartPayload;
  patientName?: string;
}>(), { patientName: '' });

const emit = defineEmits<{
  'update:modelValue': [value: PeriodontalChartPayload];
}>();

const chartRoot = ref<HTMLElement>();
const entriesByTooth = computed(() => new Map(props.modelValue.teeth.map(entry => [entry.tooth, entry] as const)));
const summary = computed(() => periodontalChartSummary(props.modelValue));

const upperTopRows = [
  { key: 'tooth', label: '', kind: 'tooth' },
  { key: 'mobility', label: '松动度', kind: 'mobility' },
  { key: 'implant', label: '种植体', kind: 'implant' },
  { key: 'furcation-facial', label: '根分叉', kind: 'furcation', side: 'facial' },
  { key: 'bop-facial', label: '探诊出血', kind: 'marker', side: 'facial', field: 'bleeding' },
  { key: 'plaque-facial', label: '菌斑', kind: 'marker', side: 'facial', field: 'plaque' },
  { key: 'gm-facial', label: '龈缘', kind: 'number', side: 'facial', field: 'gingivalMargin' },
  { key: 'pd-facial', label: '探诊深度', kind: 'number', side: 'facial', field: 'probingDepth' },
  { key: 'al-facial', label: '附着水平', kind: 'attachment', side: 'facial' }
] as const satisfies readonly ChartRow[];

const upperBottomRows = [
  { key: 'gm-oral', label: '龈缘', kind: 'number', side: 'oral', field: 'gingivalMargin' },
  { key: 'pd-oral', label: '探诊深度', kind: 'number', side: 'oral', field: 'probingDepth' },
  { key: 'al-oral', label: '附着水平', kind: 'attachment', side: 'oral' },
  { key: 'plaque-oral', label: '菌斑', kind: 'marker', side: 'oral', field: 'plaque' },
  { key: 'bop-oral', label: '探诊出血', kind: 'marker', side: 'oral', field: 'bleeding' },
  { key: 'furcation-oral', label: '根分叉', kind: 'furcation', side: 'oral' },
  { key: 'note', label: '备注', kind: 'note' }
] as const satisfies readonly ChartRow[];

const lowerTopRows = [
  { key: 'note', label: '备注', kind: 'note' },
  { key: 'furcation-oral', label: '根分叉', kind: 'furcation', side: 'oral' },
  { key: 'bop-oral', label: '探诊出血', kind: 'marker', side: 'oral', field: 'bleeding' },
  { key: 'plaque-oral', label: '菌斑', kind: 'marker', side: 'oral', field: 'plaque' },
  { key: 'gm-oral', label: '龈缘', kind: 'number', side: 'oral', field: 'gingivalMargin' },
  { key: 'pd-oral', label: '探诊深度', kind: 'number', side: 'oral', field: 'probingDepth' },
  { key: 'al-oral', label: '附着水平', kind: 'attachment', side: 'oral' }
] as const satisfies readonly ChartRow[];

const lowerBottomRows = [
  { key: 'gm-facial', label: '龈缘', kind: 'number', side: 'facial', field: 'gingivalMargin' },
  { key: 'pd-facial', label: '探诊深度', kind: 'number', side: 'facial', field: 'probingDepth' },
  { key: 'al-facial', label: '附着水平', kind: 'attachment', side: 'facial' },
  { key: 'plaque-facial', label: '菌斑', kind: 'marker', side: 'facial', field: 'plaque' },
  { key: 'bop-facial', label: '探诊出血', kind: 'marker', side: 'facial', field: 'bleeding' },
  { key: 'furcation-facial', label: '根分叉', kind: 'furcation', side: 'facial' },
  { key: 'implant', label: '种植体', kind: 'implant' },
  { key: 'mobility', label: '松动度', kind: 'mobility' },
  { key: 'tooth', label: '', kind: 'tooth' }
] as const satisfies readonly ChartRow[];

function entryFor(tooth: PeriodontalToothCode) {
  return entriesByTooth.value.get(tooth)!;
}

function quadrants(teeth: readonly PeriodontalToothCode[]) {
  return [teeth.slice(0, 8), teeth.slice(8)] as const;
}

function quadrantStyle(teeth: readonly PeriodontalToothCode[]) {
  return { gridTemplateColumns: teeth.map(tooth => `${PERIODONTAL_TOOTH_WIDTHS[tooth]}px`).join(' ') };
}

function sitesFor(tooth: PeriodontalToothCode, side: ChartSide): readonly PeriodontalSiteCode[] {
  const patientRight = tooth[0] === '1' || tooth[0] === '4';
  if (side === 'facial') return patientRight ? ['DB', 'B', 'MB'] : ['MB', 'B', 'DB'];
  return patientRight ? ['DO', 'O', 'MO'] : ['MO', 'O', 'DO'];
}

function mutatePayload(mutator: (payload: PeriodontalChartPayload) => void) {
  const next = clonePeriodontalChartPayload(props.modelValue);
  mutator(next);
  emit('update:modelValue', next);
}

function mutateTooth(tooth: PeriodontalToothCode, mutator: (entry: PeriodontalToothEntry) => void) {
  mutatePayload(payload => {
    const entry = payload.teeth.find(item => item.tooth === tooth);
    if (entry) mutator(entry);
  });
}

function boundedInteger(value: unknown, minimum: number, maximum: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(minimum, Math.min(maximum, Math.round(parsed)));
}

function eventNumber(event: Event, minimum: number, maximum: number) {
  return boundedInteger((event.target as HTMLInputElement).value, minimum, maximum);
}

function toggleToothStatus(tooth: PeriodontalToothCode) {
  mutateTooth(tooth, entry => {
    entry.status = entry.status === 'missing' ? 'present' : 'missing';
    if (entry.status === 'missing') entry.implant = false;
  });
}

function toggleImplant(tooth: PeriodontalToothCode) {
  mutateTooth(tooth, entry => {
    entry.implant = !entry.implant;
    if (entry.implant) entry.status = 'present';
  });
}

function setMobility(tooth: PeriodontalToothCode, value: unknown) {
  mutateTooth(tooth, entry => { entry.mobility = boundedInteger(value, 0, 3); });
}

function cycleFurcation(tooth: PeriodontalToothCode, side: ChartSide) {
  mutateTooth(tooth, entry => {
    const key = side === 'facial' ? 'facial' : 'oral';
    entry.furcation[key] = (entry.furcation[key] + 1) % 4;
  });
}

function updateSiteNumber(tooth: PeriodontalToothCode, site: PeriodontalSiteCode, field: NumberField, value: number) {
  mutateTooth(tooth, entry => {
    entry.sites[site][field] = field === 'gingivalMargin'
      ? boundedInteger(value, -20, 20)
      : boundedInteger(value, 0, 20);
  });
}

function toggleSiteMarker(tooth: PeriodontalToothCode, site: PeriodontalSiteCode, field: MarkerField) {
  mutateTooth(tooth, entry => {
    if (entry.status === 'present') entry.sites[site][field] = !entry.sites[site][field];
  });
}

function setRowMarkers(
  teeth: readonly PeriodontalToothCode[],
  side: ChartSide,
  field: MarkerField,
  enabled: boolean
) {
  mutatePayload(payload => {
    for (const entry of payload.teeth) {
      if (!teeth.includes(entry.tooth) || entry.status === 'missing') continue;
      for (const site of sitesFor(entry.tooth, side)) entry.sites[site][field] = enabled;
    }
  });
}

function setNote(tooth: PeriodontalToothCode, value: string) {
  mutateTooth(tooth, entry => { entry.note = value.slice(0, 160); });
}

function isFurcationEligible(tooth: PeriodontalToothCode) {
  const position = Number(tooth[1]);
  const upper = tooth[0] === '1' || tooth[0] === '2';
  return position >= 6 || (upper && position === 4);
}

function attachmentValue(entry: PeriodontalToothEntry, site: PeriodontalSiteCode) {
  return periodontalAttachmentLevel(entry.sites[site]);
}

function focusNextMeasurement(event: KeyboardEvent) {
  event.preventDefault();
  const inputs = Array.from(chartRoot.value?.querySelectorAll<HTMLInputElement>('.measurement-input:not(:disabled)') || []);
  const index = inputs.indexOf(event.currentTarget as HTMLInputElement);
  inputs[index + 1]?.focus();
  inputs[index + 1]?.select();
}
</script>

<template>
  <div ref="chartRoot" class="periodontal-chart-editor">
    <div class="periodontal-sheet" data-periodontal-sheet="true">
      <section class="jaw-section upper-jaw" aria-label="上颌牙周图">
        <template v-for="row in upperTopRows" :key="`upper-top-${row.key}`">
          <div class="sheet-row" :data-row-order="`upper-top:${row.key}`">
            <button v-if="row.kind === 'marker'" type="button" class="row-label marker-label"
              :title="`点击标记整行，按住 Shift 点击清除${row.label}`"
              @click="setRowMarkers(PERIODONTAL_UPPER_TEETH, row.side!, row.field as MarkerField, !$event.shiftKey)">{{
              row.label }}</button>
            <div v-else class="row-label">{{ row.label }}</div>

            <div class="quadrant-pair upper-pair">
              <div v-for="(quadrant, quadrantIndex) in quadrants(PERIODONTAL_UPPER_TEETH)" :key="quadrantIndex"
                class="quadrant-grid" :style="quadrantStyle(quadrant)">
                <div v-for="tooth in quadrant" :key="`${row.key}-${tooth}`" class="periodontal-cell"
                  :class="[`cell-${row.kind}`, { missing: entryFor(tooth).status === 'missing' }]">
                  <button v-if="row.kind === 'tooth'" type="button" class="tooth-number-button"
                    :class="{ missing: entryFor(tooth).status === 'missing' }" :title="`切换牙位 ${tooth} 缺失状态`"
                    @click="toggleToothStatus(tooth)"><span>{{ tooth }}</span></button>
                  <input v-else-if="row.kind === 'mobility'" class="measurement-input single-value" type="text"
                    inputmode="numeric" :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :value="entryFor(tooth).mobility" :aria-label="`牙位 ${tooth} 松动度`"
                    @input="setMobility(tooth, eventNumber($event, 0, 3))" @keydown.enter="focusNextMeasurement" />
                  <button v-else-if="row.kind === 'implant'" type="button" class="implant-button"
                    :class="{ active: entryFor(tooth).implant }" :disabled="entryFor(tooth).status === 'missing'"
                    :aria-label="`牙位 ${tooth} 种植体`" :aria-pressed="entryFor(tooth).implant"
                    @click="toggleImplant(tooth)"><span></span></button>
                  <button v-else-if="row.kind === 'furcation' && isFurcationEligible(tooth)" type="button"
                    class="furcation-button"
                    :class="`grade-${entryFor(tooth).furcation[row.side === 'facial' ? 'facial' : 'oral']}`"
                    :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :aria-label="`牙位 ${tooth} ${row.label}`"
                    @click="cycleFurcation(tooth, row.side!)"><span></span></button>
                  <div v-else-if="row.kind === 'marker'" class="three-part marker-parts">
                    <button v-for="site in sitesFor(tooth, row.side!)" :key="site" type="button" class="marker-button"
                      :class="[{ active: entryFor(tooth).sites[site][row.field as MarkerField] }, `marker-${row.field}`]"
                      :disabled="entryFor(tooth).status === 'missing'"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @click="toggleSiteMarker(tooth, site, row.field as MarkerField)"><span></span></button>
                  </div>
                  <div v-else-if="row.kind === 'number'" class="three-part number-parts">
                    <input v-for="site in sitesFor(tooth, row.side!)" :key="site" class="measurement-input"
                      :class="{ 'pd-high': row.field === 'probingDepth' && entryFor(tooth).sites[site].probingDepth >= 5 }"
                      type="text" inputmode="numeric" :disabled="entryFor(tooth).status === 'missing'"
                      :value="entryFor(tooth).sites[site][row.field as NumberField]"
                      :title="periodontalSiteShortLabel(tooth, site)"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @input="updateSiteNumber(tooth, site, row.field as NumberField, eventNumber($event, row.field === 'gingivalMargin' ? -20 : 0, 20))"
                      @keydown.enter="focusNextMeasurement" />
                  </div>
                  <div v-else-if="row.kind === 'attachment'" class="three-part attachment-parts">
                    <output v-for="site in sitesFor(tooth, row.side!)" :key="site"
                      :class="{ 'pd-high': attachmentValue(entryFor(tooth), site) >= 5 }">{{
                        attachmentValue(entryFor(tooth), site) }}</output>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>

        <div class="sheet-row plot-row" data-row-order="upper:plots">
          <div class="row-label"></div>
          <div class="plot-stack">
            <PeriodontalArchPlot view="upper-facial" :teeth="PERIODONTAL_UPPER_TEETH"
              :entries="props.modelValue.teeth" />
            <PeriodontalArchPlot view="upper-oral" :teeth="PERIODONTAL_UPPER_TEETH" :entries="props.modelValue.teeth" />
          </div>
        </div>

        <template v-for="row in upperBottomRows" :key="`upper-bottom-${row.key}`">
          <div class="sheet-row" :data-row-order="`upper-bottom:${row.key}`">
            <button v-if="row.kind === 'marker'" type="button" class="row-label marker-label"
              :title="`点击标记整行，按住 Shift 点击清除${row.label}`"
              @click="setRowMarkers(PERIODONTAL_UPPER_TEETH, row.side!, row.field as MarkerField, !$event.shiftKey)">{{
              row.label }}</button>
            <div v-else class="row-label">{{ row.label }}</div>
            <div class="quadrant-pair upper-pair">
              <div v-for="(quadrant, quadrantIndex) in quadrants(PERIODONTAL_UPPER_TEETH)" :key="quadrantIndex"
                class="quadrant-grid" :style="quadrantStyle(quadrant)">
                <div v-for="tooth in quadrant" :key="`${row.key}-${tooth}`" class="periodontal-cell"
                  :class="[`cell-${row.kind}`, { missing: entryFor(tooth).status === 'missing' }]">
                  <button v-if="row.kind === 'furcation' && isFurcationEligible(tooth)" type="button"
                    class="furcation-button" :class="`grade-${entryFor(tooth).furcation.oral}`"
                    :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :aria-label="`牙位 ${tooth} ${row.label}`"
                    @click="cycleFurcation(tooth, 'oral')"><span></span></button>
                  <div v-else-if="row.kind === 'marker'" class="three-part marker-parts"><button
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" type="button" class="marker-button"
                      :class="[{ active: entryFor(tooth).sites[site][row.field as MarkerField] }, `marker-${row.field}`]"
                      :disabled="entryFor(tooth).status === 'missing'"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @click="toggleSiteMarker(tooth, site, row.field as MarkerField)"><span></span></button></div>
                  <div v-else-if="row.kind === 'number'" class="three-part number-parts"><input
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" class="measurement-input"
                      :class="{ 'pd-high': row.field === 'probingDepth' && entryFor(tooth).sites[site].probingDepth >= 5 }"
                      type="text" inputmode="numeric" :disabled="entryFor(tooth).status === 'missing'"
                      :value="entryFor(tooth).sites[site][row.field as NumberField]"
                      :title="periodontalSiteShortLabel(tooth, site)"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @input="updateSiteNumber(tooth, site, row.field as NumberField, eventNumber($event, row.field === 'gingivalMargin' ? -20 : 0, 20))"
                      @keydown.enter="focusNextMeasurement" /></div>
                  <div v-else-if="row.kind === 'attachment'" class="three-part attachment-parts"><output
                      v-for="site in sitesFor(tooth, row.side!)" :key="site"
                      :class="{ 'pd-high': attachmentValue(entryFor(tooth), site) >= 5 }">{{
                        attachmentValue(entryFor(tooth), site) }}</output></div>
                  <input v-else-if="row.kind === 'note'" class="measurement-input note-input" type="text"
                    :disabled="entryFor(tooth).status === 'missing'" :value="entryFor(tooth).note"
                    :aria-label="`牙位 ${tooth} 备注`" @input="setNote(tooth, ($event.target as HTMLInputElement).value)"
                    @keydown.enter="focusNextMeasurement" />
                </div>
              </div>
            </div>
          </div>
        </template>
      </section>

      <div class="summary-rule" data-periodontal-summary="true">
        <div class="summary-metrics">
          <span><i>平均探诊深度：</i><b>{{ summary.averageProbingDepth.toFixed(1) }} mm</b></span>
          <span><i>平均附着水平：</i><b>{{ summary.averageAttachmentLevel.toFixed(1) }} mm</b></span>
          <span><i>BOP:</i><b>{{ summary.bleedingPercentage.toFixed(0) }}%</b></span>
          <span><i>PI:</i><b>{{ summary.plaquePercentage.toFixed(0) }}%</b></span>
        </div>
      </div>

      <section class="jaw-section lower-jaw" aria-label="下颌牙周图">
        <template v-for="row in lowerTopRows" :key="`lower-top-${row.key}`">
          <div class="sheet-row" :data-row-order="`lower-top:${row.key}`">
            <button v-if="row.kind === 'marker'" type="button" class="row-label marker-label"
              :title="`点击标记整行，按住 Shift 点击清除${row.label}`"
              @click="setRowMarkers(PERIODONTAL_LOWER_TEETH, row.side!, row.field as MarkerField, !$event.shiftKey)">{{
              row.label }}</button>
            <div v-else class="row-label">{{ row.label }}</div>
            <div class="quadrant-pair lower-pair">
              <div v-for="(quadrant, quadrantIndex) in quadrants(PERIODONTAL_LOWER_TEETH)" :key="quadrantIndex"
                class="quadrant-grid" :style="quadrantStyle(quadrant)">
                <div v-for="tooth in quadrant" :key="`${row.key}-${tooth}`" class="periodontal-cell"
                  :class="[`cell-${row.kind}`, { missing: entryFor(tooth).status === 'missing' }]">
                  <button v-if="row.kind === 'furcation' && isFurcationEligible(tooth)" type="button"
                    class="furcation-button" :class="`grade-${entryFor(tooth).furcation.oral}`"
                    :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :aria-label="`牙位 ${tooth} ${row.label}`"
                    @click="cycleFurcation(tooth, 'oral')"><span></span></button>
                  <div v-else-if="row.kind === 'marker'" class="three-part marker-parts"><button
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" type="button" class="marker-button"
                      :class="[{ active: entryFor(tooth).sites[site][row.field as MarkerField] }, `marker-${row.field}`]"
                      :disabled="entryFor(tooth).status === 'missing'"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @click="toggleSiteMarker(tooth, site, row.field as MarkerField)"><span></span></button></div>
                  <div v-else-if="row.kind === 'number'" class="three-part number-parts"><input
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" class="measurement-input"
                      :class="{ 'pd-high': row.field === 'probingDepth' && entryFor(tooth).sites[site].probingDepth >= 5 }"
                      type="text" inputmode="numeric" :disabled="entryFor(tooth).status === 'missing'"
                      :value="entryFor(tooth).sites[site][row.field as NumberField]"
                      :title="periodontalSiteShortLabel(tooth, site)"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @input="updateSiteNumber(tooth, site, row.field as NumberField, eventNumber($event, row.field === 'gingivalMargin' ? -20 : 0, 20))"
                      @keydown.enter="focusNextMeasurement" /></div>
                  <div v-else-if="row.kind === 'attachment'" class="three-part attachment-parts"><output
                      v-for="site in sitesFor(tooth, row.side!)" :key="site"
                      :class="{ 'pd-high': attachmentValue(entryFor(tooth), site) >= 5 }">{{
                        attachmentValue(entryFor(tooth), site) }}</output></div>
                  <input v-else-if="row.kind === 'note'" class="measurement-input note-input" type="text"
                    :disabled="entryFor(tooth).status === 'missing'" :value="entryFor(tooth).note"
                    :aria-label="`牙位 ${tooth} 备注`" @input="setNote(tooth, ($event.target as HTMLInputElement).value)"
                    @keydown.enter="focusNextMeasurement" />
                </div>
              </div>
            </div>
          </div>
        </template>

        <div class="sheet-row plot-row" data-row-order="lower:plots">
          <div class="row-label"></div>
          <div class="plot-stack">
            <PeriodontalArchPlot view="lower-oral" :teeth="PERIODONTAL_LOWER_TEETH" :entries="props.modelValue.teeth" />
            <PeriodontalArchPlot view="lower-facial" :teeth="PERIODONTAL_LOWER_TEETH"
              :entries="props.modelValue.teeth" />
          </div>
        </div>

        <template v-for="row in lowerBottomRows" :key="`lower-bottom-${row.key}`">
          <div class="sheet-row" :data-row-order="`lower-bottom:${row.key}`">
            <button v-if="row.kind === 'marker'" type="button" class="row-label marker-label"
              :title="`点击标记整行，按住 Shift 点击清除${row.label}`"
              @click="setRowMarkers(PERIODONTAL_LOWER_TEETH, row.side!, row.field as MarkerField, !$event.shiftKey)">{{
              row.label }}</button>
            <div v-else class="row-label">{{ row.label }}</div>
            <div class="quadrant-pair lower-pair">
              <div v-for="(quadrant, quadrantIndex) in quadrants(PERIODONTAL_LOWER_TEETH)" :key="quadrantIndex"
                class="quadrant-grid" :style="quadrantStyle(quadrant)">
                <div v-for="tooth in quadrant" :key="`${row.key}-${tooth}`" class="periodontal-cell"
                  :class="[`cell-${row.kind}`, { missing: entryFor(tooth).status === 'missing' }]">
                  <button v-if="row.kind === 'tooth'" type="button" class="tooth-number-button"
                    :class="{ missing: entryFor(tooth).status === 'missing' }" :title="`切换牙位 ${tooth} 缺失状态`"
                    @click="toggleToothStatus(tooth)"><span>{{ tooth }}</span></button>
                  <input v-else-if="row.kind === 'mobility'" class="measurement-input single-value" type="text"
                    inputmode="numeric" :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :value="entryFor(tooth).mobility" :aria-label="`牙位 ${tooth} 松动度`"
                    @input="setMobility(tooth, eventNumber($event, 0, 3))" @keydown.enter="focusNextMeasurement" />
                  <button v-else-if="row.kind === 'implant'" type="button" class="implant-button"
                    :class="{ active: entryFor(tooth).implant }" :disabled="entryFor(tooth).status === 'missing'"
                    :aria-label="`牙位 ${tooth} 种植体`" :aria-pressed="entryFor(tooth).implant"
                    @click="toggleImplant(tooth)"><span></span></button>
                  <button v-else-if="row.kind === 'furcation' && isFurcationEligible(tooth)" type="button"
                    class="furcation-button" :class="`grade-${entryFor(tooth).furcation.facial}`"
                    :disabled="entryFor(tooth).status === 'missing' || entryFor(tooth).implant"
                    :aria-label="`牙位 ${tooth} ${row.label}`"
                    @click="cycleFurcation(tooth, 'facial')"><span></span></button>
                  <div v-else-if="row.kind === 'marker'" class="three-part marker-parts"><button
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" type="button" class="marker-button"
                      :class="[{ active: entryFor(tooth).sites[site][row.field as MarkerField] }, `marker-${row.field}`]"
                      :disabled="entryFor(tooth).status === 'missing'"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @click="toggleSiteMarker(tooth, site, row.field as MarkerField)"><span></span></button></div>
                  <div v-else-if="row.kind === 'number'" class="three-part number-parts"><input
                      v-for="site in sitesFor(tooth, row.side!)" :key="site" class="measurement-input"
                      :class="{ 'pd-high': row.field === 'probingDepth' && entryFor(tooth).sites[site].probingDepth >= 5 }"
                      type="text" inputmode="numeric" :disabled="entryFor(tooth).status === 'missing'"
                      :value="entryFor(tooth).sites[site][row.field as NumberField]"
                      :title="periodontalSiteShortLabel(tooth, site)"
                      :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.label}`"
                      @input="updateSiteNumber(tooth, site, row.field as NumberField, eventNumber($event, row.field === 'gingivalMargin' ? -20 : 0, 20))"
                      @keydown.enter="focusNextMeasurement" /></div>
                  <div v-else-if="row.kind === 'attachment'" class="three-part attachment-parts"><output
                      v-for="site in sitesFor(tooth, row.side!)" :key="site"
                      :class="{ 'pd-high': attachmentValue(entryFor(tooth), site) >= 5 }">{{
                        attachmentValue(entryFor(tooth), site) }}</output></div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>

<style scoped>
.periodontal-chart-editor {
  width: 100%;
  min-width: 0;
  overflow-x: auto;
  padding: 4px 0 18px;
  color: #101010;
  background: #fff;
}

.periodontal-sheet {
  width: 1100px;
  margin: 0 auto;
  font-family: Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  user-select: none;
}

.sheet-row {
  display: grid;
  grid-template-columns: 130px max-content;
  justify-content: start;
  min-height: 20px;
}

.upper-jaw .sheet-row {
  padding-left: 32px;
  column-gap: 5px;
}

.lower-jaw .sheet-row {
  padding-left: 31px;
  column-gap: 8px;
}

.row-label {
  display: flex;
  height: 20px;
  box-sizing: border-box;
  align-items: center;
  justify-content: flex-end;
  padding: 2.4px 5px 2.4px 0;
  border: 0;
  color: #101010;
  background: transparent;
  font-family: 'Arial Narrow', Arial, sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 1;
  text-align: right;
  transform: scaleX(.85);
  transform-origin: right center;
}

button.row-label {
  cursor: pointer;
}

button.row-label:hover {
  background: #d3dfe7;
}

.quadrant-pair {
  display: flex;
  align-items: stretch;
}

.upper-pair {
  gap: 21px;
}

.lower-pair {
  gap: 11px;
}

.quadrant-grid {
  display: grid;
}

.periodontal-cell {
  display: flex;
  height: 20px;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 2.4px;
  border: .9px solid #101010;
  background: #fff;
}

.periodontal-cell.missing:not(.cell-tooth)>* {
  visibility: hidden;
}

.measurement-input,
.tooth-number-button,
.implant-button,
.furcation-button,
.marker-button {
  min-width: 0;
  border: 0;
  border-radius: 0;
  outline: 0;
  font: inherit;
}

.measurement-input {
  width: 100%;
  height: 18px;
  padding: 0;
  color: #101010;
  background: #fff;
  font-family: 'Arial Narrow', Arial, sans-serif;
  font-size: 14px;
  line-height: 18px;
  text-align: center;
}

.measurement-input:focus {
  background: #fff59d;
  border-radius: 2px;
}

.measurement-input:disabled {
  opacity: 1;
}

.measurement-input.pd-high,
.attachment-parts .pd-high {
  color: #f00;
}

.single-value {
  width: 100%;
}

.note-input {
  text-align: left;
}

.tooth-number-button {
  width: 100%;
  height: 100%;
  padding: 0;
  background: #fff;
  cursor: pointer;
}

.tooth-number-button span {
  display: flex;
  height: 14px;
  align-items: center;
  justify-content: center;
  background: #ececec;
  font-family: 'Arial Narrow', Arial, sans-serif;
  font-size: 14px;
  font-weight: 700;
  line-height: 14px;
}

.tooth-number-button.missing {
  opacity: .45;
}

.implant-button,
.furcation-button {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: #ececec;
  cursor: pointer;
}

.implant-button span {
  display: block;
  width: 20px;
  height: 100%;
  border-radius: 2px;
}

.implant-button.active span {
  background: #101010;
}

.furcation-button span {
  display: block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.furcation-button.grade-1 span {
  border: 2px solid #101010;
}

.furcation-button.grade-2 span {
  border: 2px solid #101010;
  background: linear-gradient(90deg, #101010 50%, transparent 50%);
}

.furcation-button.grade-3 span {
  background: #101010;
}

.furcation-button {
  height: 16px;
}

.three-part {
  display: grid;
  width: 100%;
  height: 18px;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.5px;
}

.marker-parts {
  height: 100%;
}

.marker-button {
  display: flex;
  height: 100%;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: #ececec;
  cursor: pointer;
}

.marker-button span {
  display: none;
  width: 80%;
  height: 100%;
  border-radius: 20% / 150%;
}

.marker-button.active span {
  display: block;
}

.marker-bleeding.active span {
  background: #f66;
}

.marker-plaque.active span {
  background: #09f;
}

.number-parts input {
  min-width: 0;
}

.attachment-parts output {
  display: flex;
  min-width: 0;
  height: 18px;
  align-items: center;
  justify-content: center;
  background: #f1f1f1;
  font-family: 'Arial Narrow', Arial, sans-serif;
  font-size: 14px;
  line-height: 18px;
}

.jaw-section .plot-row {
  min-height: 355px;
  box-sizing: border-box;
  padding-top: 15px;
  padding-right: 0;
  padding-bottom: 15px;
  padding-left: 31px;
  column-gap: 5px;
}

.plot-row>.row-label {
  height: 325px;
}

.plot-stack {
  display: flex;
  width: 787px;
  height: 325px;
  flex-direction: column;
}

.summary-rule {
  position: relative;
  display: flex;
  width: 789px;
  height: 4.5px;
  align-items: center;
  justify-content: center;
  margin: 18px 0 18px 166px;
  border-radius: 5px;
  background: #101010;
}

.summary-metrics {
  position: absolute;
  display: flex;
  width: 95%;
  height: 24px;
  box-sizing: border-box;
  align-items: center;
  justify-content: space-evenly;
  border: 2px solid #101010;
  background: #fff;
  font-size: 14px;
}

.summary-metrics span {
  display: flex;
  align-items: baseline;
  white-space: nowrap;
}

.summary-metrics i {
  margin-right: 5px;
  font-style: normal;
  font-weight: 400;
}

.summary-metrics b {
  font-weight: 700;
}

.chart-attribution {
  display: flex;
  width: 783px;
  justify-content: space-between;
  margin: 2px 0 0 169px;
  color: #333;
  font-family: Arial, sans-serif;
  font-size: 9px;
  font-weight: 300;
  letter-spacing: .5px;
}

@media (max-width: 900px) {
  .periodontal-sheet {
    margin-left: 0;
  }
}
</style>
