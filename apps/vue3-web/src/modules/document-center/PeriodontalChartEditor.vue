<script setup lang="ts">
import {computed, ref} from 'vue';
import {ElCheckbox, ElIcon, ElInput, ElInputNumber} from 'element-plus';
import {CloseBold, Connection} from '@element-plus/icons-vue';
import PeriodontalArchPlot from './PeriodontalArchPlot.vue';
import PeriodontalToothIcon from './PeriodontalToothIcon.vue';
import {
  clonePeriodontalChartPayload,
  PERIODONTAL_FACIAL_SITES,
  PERIODONTAL_LOWER_TEETH,
  PERIODONTAL_ORAL_SITES,
  PERIODONTAL_UPPER_TEETH,
  periodontalAttachmentLevel,
  periodontalChartSummary,
  periodontalSiteShortLabel,
  type PeriodontalChartPayload,
  type PeriodontalSiteCode,
  type PeriodontalSiteMeasurement,
  type PeriodontalToothCode,
  type PeriodontalToothEntry
} from './periodontal-chart';

type NumberField = 'gingivalMargin' | 'probingDepth';
type MarkerField = 'bleeding' | 'plaque';
type ChartRow = {
  key: string;
  kind: 'number' | 'attachment' | 'marker' | 'plot';
  label: string;
  field?: NumberField | MarkerField;
  sites?: readonly PeriodontalSiteCode[];
  band?: boolean;
};

const props = withDefaults(defineProps<{
  modelValue: PeriodontalChartPayload;
  patientName?: string;
}>(), {patientName: ''});

const emit = defineEmits<{
  'update:modelValue': [value: PeriodontalChartPayload];
}>();

const chartRoot = ref<HTMLElement>();
const activeTooth = ref<PeriodontalToothCode>('18');
const entriesByTooth = computed(() => new Map(props.modelValue.teeth.map(entry => [entry.tooth, entry] as const)));
const activeEntry = computed(() => entriesByTooth.value.get(activeTooth.value) || props.modelValue.teeth[0]);
const summary = computed(() => periodontalChartSummary(props.modelValue));
const arches = [
  {key: 'upper', label: '上颌', oralLabel: '腭', teeth: PERIODONTAL_UPPER_TEETH, quadrants: '第 1 象限｜中线｜第 2 象限'},
  {key: 'lower', label: '下颌', oralLabel: '舌', teeth: PERIODONTAL_LOWER_TEETH, quadrants: '第 4 象限｜中线｜第 3 象限'}
] as const;
const chartRows: readonly ChartRow[] = [
  {key: 'gm-facial', kind: 'number', label: '龈缘 · 颊', field: 'gingivalMargin', sites: PERIODONTAL_FACIAL_SITES},
  {key: 'pd-facial', kind: 'number', label: '探诊深度 · 颊', field: 'probingDepth', sites: PERIODONTAL_FACIAL_SITES, band: true},
  {key: 'al-facial', kind: 'attachment', label: '附着水平 · 颊', sites: PERIODONTAL_FACIAL_SITES},
  {key: 'bop-facial', kind: 'marker', label: '探诊出血 · 颊', field: 'bleeding', sites: PERIODONTAL_FACIAL_SITES, band: true},
  {key: 'pi-facial', kind: 'marker', label: '菌斑 · 颊', field: 'plaque', sites: PERIODONTAL_FACIAL_SITES},
  {key: 'plot', kind: 'plot', label: '曲线', band: true},
  {key: 'gm-oral', kind: 'number', label: '龈缘 · {oral}', field: 'gingivalMargin', sites: PERIODONTAL_ORAL_SITES},
  {key: 'pd-oral', kind: 'number', label: '探诊深度 · {oral}', field: 'probingDepth', sites: PERIODONTAL_ORAL_SITES, band: true},
  {key: 'al-oral', kind: 'attachment', label: '附着水平 · {oral}', sites: PERIODONTAL_ORAL_SITES},
  {key: 'pi-oral', kind: 'marker', label: '菌斑 · {oral}', field: 'plaque', sites: PERIODONTAL_ORAL_SITES, band: true},
  {key: 'bop-oral', kind: 'marker', label: '探诊出血 · {oral}', field: 'bleeding', sites: PERIODONTAL_ORAL_SITES}
];

function entryFor(tooth: PeriodontalToothCode) {
  return entriesByTooth.value.get(tooth)!;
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

function updateSiteNumber(tooth: PeriodontalToothCode, site: PeriodontalSiteCode, field: NumberField, value: number) {
  mutateTooth(tooth, entry => {
    entry.sites[site][field] = field === 'gingivalMargin'
      ? boundedInteger(value, -20, 20)
      : boundedInteger(value, 0, 20);
  });
}

function toggleSiteMarker(tooth: PeriodontalToothCode, site: PeriodontalSiteCode, field: MarkerField) {
  mutateTooth(tooth, entry => {
    if (entry.status === 'missing') return;
    entry.sites[site][field] = !entry.sites[site][field];
  });
}

function setArchMarkers(
  teeth: readonly PeriodontalToothCode[],
  sites: readonly PeriodontalSiteCode[],
  field: MarkerField,
  enabled: boolean
) {
  mutatePayload(payload => {
    for (const entry of payload.teeth) {
      if (!teeth.includes(entry.tooth) || entry.status === 'missing') continue;
      for (const site of sites) entry.sites[site][field] = enabled;
    }
  });
}

function setToothStatus(tooth: PeriodontalToothCode, missing: boolean) {
  mutateTooth(tooth, entry => {
    entry.status = missing ? 'missing' : 'present';
    if (missing) entry.implant = false;
  });
}

function setImplant(tooth: PeriodontalToothCode, implant: boolean) {
  mutateTooth(tooth, entry => {
    entry.implant = implant;
    if (implant) entry.status = 'present';
  });
}

function setMobility(tooth: PeriodontalToothCode, value: unknown) {
  mutateTooth(tooth, entry => { entry.mobility = boundedInteger(value, 0, 3); });
}

function setFurcation(tooth: PeriodontalToothCode, side: 'facial' | 'oral', value: unknown) {
  mutateTooth(tooth, entry => { entry.furcation[side] = boundedInteger(value, 0, 3); });
}

function setNote(tooth: PeriodontalToothCode, value: string) {
  mutateTooth(tooth, entry => { entry.note = value.slice(0, 160); });
}

function isFurcationEligible(tooth: PeriodontalToothCode) {
  const position = Number(tooth[1]);
  const upper = tooth[0] === '1' || tooth[0] === '2';
  return position >= 6 || (upper && position === 4);
}

function rowLabel(row: ChartRow, oralLabel: string) {
  return row.label.replace('{oral}', oralLabel);
}

function markerValue(entry: PeriodontalToothEntry, site: PeriodontalSiteCode, field: MarkerField) {
  return entry.sites[site][field];
}

function attachmentValue(entry: PeriodontalToothEntry, site: PeriodontalSiteCode) {
  return periodontalAttachmentLevel(entry.sites[site]);
}

function measurementValue(entry: PeriodontalToothEntry, site: PeriodontalSiteCode, field: NumberField) {
  return entry.sites[site][field];
}

function measurementTitle(tooth: PeriodontalToothCode, site: PeriodontalSiteCode, field: NumberField) {
  return `牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${field === 'gingivalMargin' ? '龈缘' : '探诊深度'}`;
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
    <header class="summary-band">
      <div class="patient-heading">
        <strong>{{ props.patientName.trim() || '未关联患者' }}</strong>
        <span>六点式牙周临床记录</span>
      </div>
      <dl class="summary-metrics">
        <div><dt>现存牙</dt><dd>{{ summary.toothCount }}</dd></div>
        <div><dt>平均探诊深度</dt><dd>{{ summary.averageProbingDepth.toFixed(1) }} mm</dd></div>
        <div><dt>平均附着水平</dt><dd>{{ summary.averageAttachmentLevel.toFixed(1) }} mm</dd></div>
        <div><dt>BOP</dt><dd>{{ summary.bleedingPercentage.toFixed(1) }}%</dd></div>
        <div><dt>PI</dt><dd>{{ summary.plaquePercentage.toFixed(1) }}%</dd></div>
        <div><dt>最深袋</dt><dd :class="{'is-alert': summary.deepestPocket >= 6}">{{ summary.deepestPocket }} mm</dd></div>
      </dl>
    </header>

    <div class="focused-tooth-band">
      <div class="focused-tooth-identity">
        <PeriodontalToothIcon
          v-if="activeEntry"
          :tooth="activeEntry.tooth"
          :selected="activeEntry.implant"
          active
        />
        <div><small>当前牙位</small><strong>{{ activeEntry?.tooth }}</strong></div>
      </div>
      <ElCheckbox
        :model-value="activeEntry?.status === 'missing'"
        @update:model-value="activeEntry && setToothStatus(activeEntry.tooth, Boolean($event))"
      >缺失牙</ElCheckbox>
      <ElCheckbox
        :model-value="Boolean(activeEntry?.implant)"
        :disabled="activeEntry?.status === 'missing'"
        @update:model-value="activeEntry && setImplant(activeEntry.tooth, Boolean($event))"
      >种植体</ElCheckbox>
      <label class="focused-number"><span>松动度</span><ElInputNumber :model-value="activeEntry?.mobility || 0" :min="0" :max="3" controls-position="right" size="small" @update:model-value="activeEntry && setMobility(activeEntry.tooth, $event)" /></label>
      <label class="focused-number"><span>颊侧分叉</span><ElInputNumber :model-value="activeEntry?.furcation.facial || 0" :min="0" :max="3" :disabled="!activeEntry || !isFurcationEligible(activeEntry.tooth)" controls-position="right" size="small" @update:model-value="activeEntry && setFurcation(activeEntry.tooth, 'facial', $event)" /></label>
      <label class="focused-number"><span>{{ activeEntry && (activeEntry.tooth[0] === '1' || activeEntry.tooth[0] === '2') ? '腭侧分叉' : '舌侧分叉' }}</span><ElInputNumber :model-value="activeEntry?.furcation.oral || 0" :min="0" :max="3" :disabled="!activeEntry || !isFurcationEligible(activeEntry.tooth)" controls-position="right" size="small" @update:model-value="activeEntry && setFurcation(activeEntry.tooth, 'oral', $event)" /></label>
      <label class="focused-note"><span>备注</span><ElInput :model-value="activeEntry?.note || ''" maxlength="160" clearable @update:model-value="activeEntry && setNote(activeEntry.tooth, $event)" /></label>
    </div>

    <div class="chart-legend" aria-label="牙周曲线图例">
      <span><i class="legend-line gingival"></i>龈缘</span>
      <span><i class="legend-line attachment"></i>附着水平</span>
      <span><i class="legend-dot moderate"></i>4–5 mm</span>
      <span><i class="legend-dot deep"></i>≥6 mm</span>
    </div>

    <section v-for="arch in arches" :key="arch.key" class="arch-section" :aria-label="arch.label">
      <div class="arch-heading">
        <strong>{{ arch.label }}</strong>
        <span>患者右侧 · {{ arch.quadrants }} · 患者左侧</span>
      </div>
      <div class="chart-scroll">
        <div class="chart-grid">
          <div class="grid-corner sticky-label">牙位</div>
          <button
            v-for="tooth in arch.teeth"
            :key="`heading-${tooth}`"
            type="button"
            class="tooth-heading"
            :class="{active: activeTooth === tooth, missing: entryFor(tooth).status === 'missing', implant: entryFor(tooth).implant}"
            :aria-pressed="activeTooth === tooth"
            :title="`编辑牙位 ${tooth}`"
            @click="activeTooth = tooth"
          >
            <PeriodontalToothIcon :tooth="tooth" :selected="entryFor(tooth).implant" :active="activeTooth === tooth" />
            <strong>{{ tooth }}</strong>
            <span v-if="entryFor(tooth).status === 'missing'" class="tooth-state">缺失</span>
            <span v-else-if="entryFor(tooth).implant" class="tooth-state">种植体</span>
          </button>

          <div class="row-label sticky-label band">状态</div>
          <div v-for="tooth in arch.teeth" :key="`status-${tooth}`" class="status-cell band">
            <button
              type="button"
              class="status-button missing-button"
              :class="{active: entryFor(tooth).status === 'missing'}"
              :aria-pressed="entryFor(tooth).status === 'missing'"
              :title="entryFor(tooth).status === 'missing' ? `恢复牙位 ${tooth}` : `标记牙位 ${tooth} 缺失`"
              @click="setToothStatus(tooth, entryFor(tooth).status !== 'missing')"
            ><ElIcon><CloseBold /></ElIcon></button>
            <button
              type="button"
              class="status-button implant-button"
              :class="{active: entryFor(tooth).implant}"
              :disabled="entryFor(tooth).status === 'missing'"
              :aria-pressed="entryFor(tooth).implant"
              :title="entryFor(tooth).implant ? `取消牙位 ${tooth} 种植体` : `标记牙位 ${tooth} 种植体`"
              @click="setImplant(tooth, !entryFor(tooth).implant)"
            ><ElIcon><Connection /></ElIcon></button>
          </div>

          <div class="row-label sticky-label">松动度</div>
          <div v-for="tooth in arch.teeth" :key="`mobility-${tooth}`" class="single-number-cell">
            <input
              class="measurement-input single"
              type="number"
              inputmode="numeric"
              min="0"
              max="3"
              :disabled="entryFor(tooth).status === 'missing'"
              :value="entryFor(tooth).mobility"
              :aria-label="`牙位 ${tooth} 松动度`"
              @input="setMobility(tooth, eventNumber($event, 0, 3))"
              @keydown.enter="focusNextMeasurement"
            />
          </div>

          <div class="row-label sticky-label band">根分叉</div>
          <div v-for="tooth in arch.teeth" :key="`furcation-${tooth}`" class="furcation-cell band">
            <template v-if="isFurcationEligible(tooth)">
              <input class="measurement-input" type="number" inputmode="numeric" min="0" max="3" :disabled="entryFor(tooth).status === 'missing'" :value="entryFor(tooth).furcation.facial" :aria-label="`牙位 ${tooth} 颊侧根分叉`" title="颊侧根分叉" @input="setFurcation(tooth, 'facial', eventNumber($event, 0, 3))" @keydown.enter="focusNextMeasurement" />
              <input class="measurement-input" type="number" inputmode="numeric" min="0" max="3" :disabled="entryFor(tooth).status === 'missing'" :value="entryFor(tooth).furcation.oral" :aria-label="`牙位 ${tooth} ${arch.oralLabel}侧根分叉`" :title="`${arch.oralLabel}侧根分叉`" @input="setFurcation(tooth, 'oral', eventNumber($event, 0, 3))" @keydown.enter="focusNextMeasurement" />
            </template>
            <span v-else>—</span>
          </div>

          <template v-for="row in chartRows" :key="`${arch.key}-${row.key}`">
            <button
              v-if="row.kind === 'marker'"
              type="button"
              class="row-label sticky-label marker-row-label"
              :class="{band: row.band}"
              :title="`点击标记整行，按住 Shift 点击清除${rowLabel(row, arch.oralLabel)}`"
              @click="setArchMarkers(arch.teeth, row.sites!, row.field as MarkerField, !$event.shiftKey)"
            >{{ rowLabel(row, arch.oralLabel) }}</button>
            <div v-else class="row-label sticky-label" :class="{band: row.band}">{{ rowLabel(row, arch.oralLabel) }}</div>

            <div v-if="row.kind === 'plot'" class="plot-cell band">
              <PeriodontalArchPlot :teeth="arch.teeth" :entries="props.modelValue.teeth" />
            </div>
            <template v-else>
              <div
                v-for="tooth in arch.teeth"
                :key="`${row.key}-${tooth}`"
                class="metric-cell"
                :class="[{band: row.band, disabled: entryFor(tooth).status === 'missing'}, `is-${row.kind}`]"
              >
              <template v-if="row.kind === 'number'">
                <input
                  v-for="site in row.sites"
                  :key="site"
                  class="measurement-input"
                  :class="{'is-alert': row.field === 'probingDepth' && measurementValue(entryFor(tooth), site, row.field) >= 4}"
                  type="number"
                  inputmode="numeric"
                  :min="row.field === 'gingivalMargin' ? -20 : 0"
                  max="20"
                  :disabled="entryFor(tooth).status === 'missing'"
                  :value="measurementValue(entryFor(tooth), site, row.field as NumberField)"
                  :aria-label="measurementTitle(tooth, site, row.field as NumberField)"
                  :title="periodontalSiteShortLabel(tooth, site)"
                  @input="updateSiteNumber(tooth, site, row.field as NumberField, eventNumber($event, row.field === 'gingivalMargin' ? -20 : 0, 20))"
                  @keydown.enter="focusNextMeasurement"
                />
              </template>
              <template v-else-if="row.kind === 'attachment'">
                <output
                  v-for="site in row.sites"
                  :key="site"
                  :class="{'is-alert': attachmentValue(entryFor(tooth), site) >= 4}"
                  :title="periodontalSiteShortLabel(tooth, site)"
                >{{ attachmentValue(entryFor(tooth), site) }}</output>
              </template>
              <template v-else-if="row.kind === 'marker'">
                <button
                  v-for="site in row.sites"
                  :key="site"
                  type="button"
                  class="marker-button"
                  :class="[{active: markerValue(entryFor(tooth), site, row.field as MarkerField)}, `is-${row.field}`]"
                  :disabled="entryFor(tooth).status === 'missing'"
                  :aria-pressed="markerValue(entryFor(tooth), site, row.field as MarkerField)"
                  :aria-label="`牙位 ${tooth} ${periodontalSiteShortLabel(tooth, site)} ${row.field === 'bleeding' ? '探诊出血' : '菌斑'}`"
                  :title="periodontalSiteShortLabel(tooth, site)"
                  @click="toggleSiteMarker(tooth, site, row.field as MarkerField)"
                ><span></span></button>
              </template>
              </div>
            </template>
          </template>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.periodontal-chart-editor {
  display: grid;
  min-width: 0;
  gap: 12px;
  color: #2d3f4b;
}
.summary-band {
  display: grid;
  grid-template-columns: minmax(150px, .8fr) minmax(0, 2.4fr);
  align-items: center;
  gap: 18px;
  padding: 0 2px 10px;
  border-bottom: 1px solid #dce4e8;
}
.patient-heading { display: grid; gap: 2px; }
.patient-heading strong { font-size: 14px; }
.patient-heading span { color: #74858f; font-size: 11px; }
.summary-metrics {
  display: grid;
  min-width: 0;
  grid-template-columns: repeat(6, minmax(80px, 1fr));
  margin: 0;
}
.summary-metrics div {
  min-width: 0;
  padding: 0 8px;
  border-left: 1px solid #e1e7ea;
}
.summary-metrics dt { overflow: hidden; color: #75858e; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.summary-metrics dd { margin: 2px 0 0; color: #263b46; font-size: 13px; font-weight: 700; white-space: nowrap; }
.summary-metrics dd.is-alert { color: #b52330; }
.focused-tooth-band {
  display: grid;
  grid-template-columns: 108px auto auto 114px 122px 122px minmax(180px, 1fr);
  min-width: 0;
  align-items: end;
  gap: 12px;
  padding: 9px 10px;
  border-block: 1px solid #dfe6e9;
  background: #f7f9fa;
}
.focused-tooth-identity { display: flex; align-items: center; gap: 8px; }
.focused-tooth-identity :deep(.periodontal-tooth-icon) { width: 28px; height: 44px; }
.focused-tooth-identity div { display: grid; }
.focused-tooth-identity small,
.focused-number span,
.focused-note span { color: #6d7f89; font-size: 10px; }
.focused-tooth-identity strong { color: #1f596c; font-size: 18px; line-height: 1.1; }
.focused-number,
.focused-note { display: grid; min-width: 0; gap: 4px; }
.focused-number :deep(.el-input-number) { width: 100%; }
.chart-legend { display: flex; justify-content: flex-end; gap: 14px; color: #667983; font-size: 10px; }
.chart-legend span { display: inline-flex; align-items: center; gap: 5px; }
.legend-line { display: inline-block; width: 18px; border-top: 2px solid; }
.legend-line.gingival { border-color: #187d6d; }
.legend-line.attachment { border-color: #256c9e; }
.legend-dot { width: 7px; height: 7px; border-radius: 50%; }
.legend-dot.moderate { background: #d87816; }
.legend-dot.deep { background: #ba2732; }
.arch-section { min-width: 0; }
.arch-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 6px; }
.arch-heading strong { color: #314651; font-size: 12px; }
.arch-heading span { color: #7a8994; font-size: 10px; }
.chart-scroll {
  width: 100%;
  overflow: auto;
  border: 1px solid #cfd9de;
  background: #fff;
}
.chart-grid {
  display: grid;
  width: max-content;
  grid-template-columns: 96px repeat(16, 62px);
  grid-auto-rows: minmax(29px, auto);
  align-items: stretch;
}
.sticky-label {
  position: sticky;
  left: 0;
  z-index: 3;
  border-right: 1px solid #ccd7dc;
}
.grid-corner,
.row-label {
  display: flex;
  min-width: 0;
  align-items: center;
  padding: 4px 8px;
  border-bottom: 1px solid #dce4e8;
  color: #526873;
  background: #fff;
  font-size: 10px;
  font-weight: 650;
  line-height: 1.2;
}
.grid-corner { z-index: 4; background: #eaf1f4; }
.row-label.band,
.row-label.marker-row-label.band { background: #f4f7f8; }
.marker-row-label {
  width: 96px;
  border: 0;
  border-right: 1px solid #ccd7dc;
  border-bottom: 1px solid #dce4e8;
  border-radius: 0;
  cursor: pointer;
  text-align: left;
}
.marker-row-label:hover { color: #1c677c; background: #eaf4f6; }
.tooth-heading {
  position: relative;
  display: grid;
  width: 62px;
  height: 82px;
  place-items: center;
  align-content: center;
  grid-template-rows: 55px 13px 10px;
  padding: 2px 0;
  border: 0;
  border-right: 1px solid #dce4e8;
  border-bottom: 1px solid #ccd7dc;
  border-radius: 0;
  color: #43545f;
  background: #eaf1f4;
  cursor: pointer;
}
.tooth-heading :deep(.periodontal-tooth-icon) { width: 32px; height: 54px; }
.tooth-heading strong { font-size: 11px; line-height: 1; }
.tooth-heading.active { box-shadow: inset 0 3px #1779ad; color: #0d668e; background: #e4f1f5; }
.tooth-heading.missing { color: #9c6267; background: #f4f1f1; }
.tooth-heading.missing :deep(.periodontal-tooth-icon) { opacity: .38; }
.tooth-heading.implant { color: #2d6698; }
.tooth-state { overflow: hidden; width: 58px; color: currentColor; font-size: 8px; line-height: 10px; text-overflow: ellipsis; white-space: nowrap; }
.status-cell,
.single-number-cell,
.furcation-cell,
.metric-cell {
  display: grid;
  width: 62px;
  place-items: center;
  border-right: 1px solid #e1e7ea;
  border-bottom: 1px solid #dce4e8;
  background: #fff;
}
.band { background: #f7f9fa; }
.status-cell { grid-template-columns: repeat(2, 24px); gap: 3px; }
.status-button {
  display: inline-grid;
  width: 22px;
  height: 22px;
  place-items: center;
  padding: 0;
  border: 1px solid #cbd6db;
  border-radius: 3px;
  color: #819099;
  background: #fff;
  cursor: pointer;
}
.status-button:hover { border-color: #8ca6b3; color: #46636f; }
.status-button:disabled { cursor: not-allowed; opacity: .35; }
.missing-button.active { border-color: #c94852; color: #a51e29; background: #fff0f1; }
.implant-button.active { border-color: #4c86b7; color: #2d6698; background: #edf6ff; }
.furcation-cell { grid-template-columns: repeat(2, 23px); gap: 3px; color: #a0abb1; font-size: 11px; }
.metric-cell { grid-template-columns: repeat(3, 18px); gap: 2px; min-height: 29px; }
.metric-cell.disabled { color: #a8b1b6; background: #eef1f3; }
.measurement-input {
  width: 18px;
  height: 23px;
  min-width: 0;
  padding: 0;
  border: 1px solid #c9d4d9;
  border-radius: 2px;
  color: #314651;
  background: #fff;
  font: 600 10px/21px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  text-align: center;
  appearance: textfield;
}
.measurement-input::-webkit-inner-spin-button,
.measurement-input::-webkit-outer-spin-button { margin: 0; appearance: none; }
.measurement-input:focus { z-index: 1; border-color: #1779ad; outline: 2px solid rgb(23 121 173 / 18%); }
.measurement-input:disabled { border-color: transparent; color: #9ea8ad; background: transparent; }
.measurement-input.single { width: 28px; }
.measurement-input.is-alert { border-color: #d69a5f; color: #a94022; background: #fff8ef; }
.metric-cell output {
  display: grid;
  width: 18px;
  height: 22px;
  place-items: center;
  color: #2f668e;
  font-size: 10px;
  font-weight: 700;
}
.metric-cell output.is-alert { color: #ad2430; background: #fff1f2; }
.marker-button {
  display: grid;
  width: 18px;
  height: 22px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  cursor: pointer;
}
.marker-button span {
  width: 10px;
  height: 10px;
  border: 1px solid #aebbc1;
  border-radius: 50%;
  background: #fff;
}
.marker-button.is-bleeding.active span { border-color: #b82430; background: #cc3540; }
.marker-button.is-plaque.active span { border-color: #273941; background: #273941; }
.marker-button:focus-visible { outline: 2px solid rgb(23 121 173 / 28%); outline-offset: 1px; }
.marker-button:disabled { cursor: not-allowed; opacity: .35; }
.plot-cell {
  grid-column: 2 / span 16;
  width: 992px;
  height: 116px;
  overflow: hidden;
  border-bottom: 1px solid #dce4e8;
}
@media (max-width: 920px) {
  .summary-band { grid-template-columns: 1fr; gap: 10px; }
  .summary-metrics { overflow-x: auto; }
  .focused-tooth-band { grid-template-columns: 108px repeat(2, auto) repeat(3, minmax(108px, 1fr)); }
  .focused-note { grid-column: 1 / -1; }
}
@media (max-width: 620px) {
  .summary-metrics { grid-template-columns: repeat(3, minmax(96px, 1fr)); row-gap: 8px; }
  .focused-tooth-band { grid-template-columns: 1fr 1fr; align-items: center; }
  .focused-tooth-identity,
  .focused-note { grid-column: 1 / -1; }
  .chart-legend { justify-content: flex-start; overflow-x: auto; white-space: nowrap; }
  .arch-heading { align-items: flex-start; flex-direction: column; gap: 2px; }
}
</style>
