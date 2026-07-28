<script setup lang="ts">
import {computed, nextTick, reactive, ref, useId, watch} from 'vue';
import {ElButton, ElCheckbox, ElCheckboxGroup} from 'element-plus';
import {EmisDrawer} from '@emis/ui-vue';
import PeriodontalChartEditor from './PeriodontalChartEditor.vue';
import PeriodontalToothIcon from './PeriodontalToothIcon.vue';
import {
  createEmptyPeriodontalChartPayload,
  createPeriodontalChartPayload,
  DEFAULT_PERIODONTAL_CONTENT_WIDTH_MM,
  PERIODONTAL_LOWER_TEETH as LOWER_TEETH,
  PERIODONTAL_SURFACES as SURFACES,
  PERIODONTAL_TEETH as ALL_TEETH,
  PERIODONTAL_UPPER_TEETH as UPPER_TEETH,
  renderPeriodontalChartHtml,
  type PeriodontalChartMode,
  type PeriodontalSurfaceCode as SurfaceCode,
  type PeriodontalToothCode as ToothCode
} from './periodontal-chart';

type Arch = 'upper' | 'lower';
const SURFACE_CODES = new Set<SurfaceCode>(SURFACES.map(item => item.code));
const SURFACE_ORDER = new Map<SurfaceCode, number>(SURFACES.map((item, index) => [item.code, index]));

const props = withDefaults(defineProps<{
  modelValue: boolean;
  patientName?: string;
  mode?: PeriodontalChartMode;
  paperContentWidthMm?: number;
}>(), {
  patientName: '',
  mode: 'periodontal',
  paperContentWidthMm: DEFAULT_PERIODONTAL_CONTENT_WIDTH_MM
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  insert: [html: string];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
});
const componentId = useId().replaceAll(':', '');
const upperLabelId = `periodontal-upper-${componentId}`;
const lowerLabelId = `periodontal-lower-${componentId}`;
const chartRoot = ref<HTMLElement>();
const activeTooth = ref<ToothCode>('18');
const selections = reactive(createEmptySelections());
const selectedTeeth = reactive(createEmptyToothSelection());
const clinicalPayload = ref(createEmptyPeriodontalChartPayload('periodontal'));
const activeSurfaces = computed<SurfaceCode[]>({
  get: () => selections[activeTooth.value],
  set: value => {
    const normalized = Array.from(new Set(value))
      .filter((surface): surface is SurfaceCode => SURFACE_CODES.has(surface))
      .sort((left, right) => (SURFACE_ORDER.get(left) || 0) - (SURFACE_ORDER.get(right) || 0));
    selections[activeTooth.value] = normalized;
    if (normalized.length) selectedTeeth[activeTooth.value] = true;
  }
});
const markedTeethCount = computed(() => ALL_TEETH.filter(tooth => selectedTeeth[tooth]).length);
const markedSurfacesCount = computed(() => ALL_TEETH.reduce((total, tooth) => total + selections[tooth].length, 0));
const canInsert = computed(() => props.mode === 'periodontal' || markedTeethCount.value > 0);
const drawerTitle = computed(() => props.mode === 'permanent-dentition' ? '添加恒牙牙位图' : '添加牙周检查表');

function createEmptySelections() {
  return Object.fromEntries(ALL_TEETH.map(tooth => [tooth, [] as SurfaceCode[]])) as Record<ToothCode, SurfaceCode[]>;
}
function createEmptyToothSelection() {
  return Object.fromEntries(ALL_TEETH.map(tooth => [tooth, false])) as Record<ToothCode, boolean>;
}

function resetChart() {
  clinicalPayload.value = createEmptyPeriodontalChartPayload('periodontal');
  for (const tooth of ALL_TEETH) {
    selections[tooth] = [];
    selectedTeeth[tooth] = false;
  }
  activeTooth.value = '18';
}

function setToothSelected(tooth: ToothCode, selected: boolean) {
  selectedTeeth[tooth] = selected;
  if (!selected) selections[tooth] = [];
}

function toothLabel(tooth: ToothCode) {
  const surfaces = selections[tooth];
  return `牙位 ${tooth}${activeTooth.value === tooth ? '，当前编辑' : ''}${selectedTeeth[tooth] ? '，已标记牙位' : ''}${surfaces.length ? `，已选 ${surfaces.join('、')}` : '，未选择牙面'}`;
}

function focusTooth(tooth: ToothCode) {
  activeTooth.value = tooth;
  void nextTick(() => chartRoot.value?.querySelector<HTMLButtonElement>(`[data-periodontal-tooth="${tooth}"]`)?.focus());
}

function handleToothKeydown(event: KeyboardEvent, arch: Arch, index: number) {
  const teeth = arch === 'upper' ? UPPER_TEETH : LOWER_TEETH;
  const otherTeeth = arch === 'upper' ? LOWER_TEETH : UPPER_TEETH;
  let target: ToothCode | undefined;
  if (event.key === 'ArrowLeft') target = teeth[Math.max(0, index - 1)];
  else if (event.key === 'ArrowRight') target = teeth[Math.min(teeth.length - 1, index + 1)];
  else if (event.key === 'ArrowDown' && arch === 'upper') target = otherTeeth[index];
  else if (event.key === 'ArrowUp' && arch === 'lower') target = otherTeeth[index];
  else if (event.key === 'Home') target = teeth[0];
  else if (event.key === 'End') target = teeth[teeth.length - 1];
  if (!target) return;
  event.preventDefault();
  focusTooth(target);
}

function printableHtml() {
  if (props.mode === 'periodontal') return renderPeriodontalChartHtml(clinicalPayload.value, {
    contentWidthMm: props.paperContentWidthMm
  });
  return renderPeriodontalChartHtml(createPeriodontalChartPayload(
    selections,
    ALL_TEETH.filter(tooth => selectedTeeth[tooth]),
    'permanent-dentition'
  ));
}

function cancel() {
  visible.value = false;
}

function insertChart() {
  if (!canInsert.value) return;
  emit('insert', printableHtml());
  visible.value = false;
}

watch(() => props.modelValue, (value, previous) => {
  if (value && !previous) resetChart();
});
</script>

<template>
  <EmisDrawer v-model="visible" :title="drawerTitle" size="min(1240px, 98vw)" append-to-body destroy-on-close>
    <PeriodontalChartEditor
      v-if="props.mode === 'periodontal'"
      v-model="clinicalPayload"
      :patient-name="props.patientName"
    />

    <div v-else ref="chartRoot" class="periodontal-chart-drawer">
      <div class="chart-meta">
        <strong>{{ props.patientName.trim() || '未关联患者' }}</strong>
        <span>已标记 {{ markedTeethCount }} 颗牙 · 已选 {{ markedSurfacesCount }} 个牙面</span>
      </div>

      <section class="arch-section" :aria-labelledby="upperLabelId">
        <div class="arch-heading"><strong :id="upperLabelId">上颌</strong><span>患者右侧 · 第 1 象限｜中线｜第 2 象限 · 患者左侧</span></div>
        <div class="arch-scroll">
          <div class="arch-row" role="group" aria-label="上颌恒牙">
            <div v-for="(quadrant, quadrantIndex) in [UPPER_TEETH.slice(0, 8), UPPER_TEETH.slice(8)]" :key="quadrantIndex" class="tooth-quadrant">
              <div v-for="tooth in quadrant" :key="tooth" class="tooth-cell" :class="{active: activeTooth === tooth, marked: selectedTeeth[tooth], 'has-surfaces': selections[tooth].length > 0}">
                <button
                  type="button"
                  class="tooth-button"
                  :data-periodontal-tooth="tooth"
                  :aria-label="toothLabel(tooth)"
                  :aria-current="activeTooth === tooth ? 'true' : undefined"
                  :tabindex="activeTooth === tooth ? 0 : -1"
                  @click="activeTooth = tooth"
                  @keydown="handleToothKeydown($event, 'upper', UPPER_TEETH.indexOf(tooth))"
                >
                  <PeriodontalToothIcon :tooth="tooth" :selected="selectedTeeth[tooth]" :active="activeTooth === tooth" />
                  <strong>{{ tooth }}</strong><small>{{ selections[tooth].join('') || ' ' }}</small>
                </button>
                <ElCheckbox :model-value="selectedTeeth[tooth]" class="tooth-marker" :aria-label="`标记牙位 ${tooth}`" @update:model-value="setToothSelected(tooth, Boolean($event))" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="surface-section">
        <fieldset>
          <legend>牙位 {{ activeTooth }}</legend>
          <ElCheckboxGroup v-model="activeSurfaces" class="surface-grid" :aria-label="`牙位 ${activeTooth} 牙面`">
            <ElCheckbox v-for="surface in SURFACES" :key="surface.code" :value="surface.code" border>
              <span class="surface-label"><b>{{ surface.code }}</b><small>{{ surface.label }}</small></span>
            </ElCheckbox>
          </ElCheckboxGroup>
        </fieldset>
      </section>

      <section class="arch-section" :aria-labelledby="lowerLabelId">
        <div class="arch-heading"><strong :id="lowerLabelId">下颌</strong><span>患者右侧 · 第 4 象限｜中线｜第 3 象限 · 患者左侧</span></div>
        <div class="arch-scroll">
          <div class="arch-row" role="group" aria-label="下颌恒牙">
            <div v-for="(quadrant, quadrantIndex) in [LOWER_TEETH.slice(0, 8), LOWER_TEETH.slice(8)]" :key="quadrantIndex" class="tooth-quadrant">
              <div v-for="tooth in quadrant" :key="tooth" class="tooth-cell" :class="{active: activeTooth === tooth, marked: selectedTeeth[tooth], 'has-surfaces': selections[tooth].length > 0}">
                <button
                  type="button"
                  class="tooth-button"
                  :data-periodontal-tooth="tooth"
                  :aria-label="toothLabel(tooth)"
                  :aria-current="activeTooth === tooth ? 'true' : undefined"
                  :tabindex="activeTooth === tooth ? 0 : -1"
                  @click="activeTooth = tooth"
                  @keydown="handleToothKeydown($event, 'lower', LOWER_TEETH.indexOf(tooth))"
                >
                  <PeriodontalToothIcon :tooth="tooth" :selected="selectedTeeth[tooth]" :active="activeTooth === tooth" />
                  <strong>{{ tooth }}</strong><small>{{ selections[tooth].join('') || ' ' }}</small>
                </button>
                <ElCheckbox :model-value="selectedTeeth[tooth]" class="tooth-marker" :aria-label="`标记牙位 ${tooth}`" @update:model-value="setToothSelected(tooth, Boolean($event))" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <template #footer>
      <div class="drawer-footer">
        <ElButton :disabled="props.mode === 'permanent-dentition' && !canInsert" @click="resetChart">清空</ElButton>
        <ElButton @click="cancel">取消</ElButton>
        <ElButton type="primary" :disabled="!canInsert" @click="insertChart">插入</ElButton>
      </div>
    </template>
  </EmisDrawer>
</template>

<style scoped>
.periodontal-chart-drawer {
  display: grid;
  min-width: 0;
  gap: 14px;
  color: #2d3f4b;
}
.chart-meta,
.arch-heading,
.drawer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.chart-meta {
  min-height: 34px;
  padding: 0 2px 10px;
  border-bottom: 1px solid #e1e7ea;
}
.chart-meta strong { font-size: 14px; }
.chart-meta span,
.arch-heading span { color: #7a8994; font-size: 11px; }
.arch-section { min-width: 0; }
.arch-heading { margin-bottom: 7px; }
.arch-heading strong { font-size: 12px; }
.arch-scroll {
  width: 100%;
  padding-bottom: 3px;
  overflow-x: auto;
}
.arch-row {
  display: flex;
  width: max-content;
  min-width: 100%;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.tooth-quadrant { display: grid; grid-template-columns: repeat(8, 44px); gap: 3px; }
.tooth-quadrant + .tooth-quadrant { padding-left: 8px; border-left: 2px solid #94a4ae; }
.tooth-cell {
  display: grid;
  width: 44px;
  grid-template-rows: 86px 24px;
  border: 1px solid #d5dee3;
  border-radius: 4px;
  overflow: hidden;
  background: #fff;
}
.tooth-cell.active { border-color: #1779ad; outline: 2px solid rgb(23 121 173 / 15%); outline-offset: 1px; }
.tooth-cell.marked { background: #f3fafb; box-shadow: inset 0 3px #1779ad; }
.tooth-cell.has-surfaces { border-bottom-color: #4b9a78; }
.tooth-marker {
  display: flex;
  width: 42px;
  height: 24px;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-top: 1px solid #e0e6e9;
  background: #f8fafb;
}
.tooth-marker :deep(.el-checkbox__label) { display: none; }
.tooth-button {
  display: grid;
  width: 42px;
  height: 85px;
  place-items: center;
  align-content: center;
  grid-template-rows: 58px 12px 10px;
  gap: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  color: #43545f;
  background: #fff;
  cursor: pointer;
  font: inherit;
}
.tooth-button:hover { border-color: #8db5c6; background: #f5fafb; }
.tooth-button:focus-visible { outline: 2px solid rgb(23 121 173 / 32%); outline-offset: -2px; }
.tooth-cell.active .tooth-button { color: #0d668e; background: #eaf5f8; }
.tooth-cell.has-surfaces .tooth-marker { box-shadow: inset 0 -3px #4b9a78; }
.tooth-button strong { font-size: 12px; line-height: 1; }
.tooth-button small {
  display: block;
  width: 38px;
  min-height: 10px;
  overflow: hidden;
  color: #66808d;
  font-size: 8px;
  line-height: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.surface-section {
  padding: 10px 12px 12px;
  border: 1px solid #dce4e8;
  background: #f8fafb;
}
.surface-section fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
.surface-section legend { margin-bottom: 9px; padding: 0; color: #314651; font-size: 13px; font-weight: 650; }
.surface-grid { display: grid; grid-template-columns: repeat(6, minmax(74px, 1fr)); gap: 6px; }
.surface-grid :deep(.el-checkbox) {
  width: 100%;
  height: 44px;
  margin: 0;
  padding: 0 9px;
  background: #fff;
}
.surface-grid :deep(.el-checkbox__label) { min-width: 0; padding-left: 6px; }
.surface-label { display: flex; min-width: 0; align-items: baseline; gap: 5px; }
.surface-label b { font-size: 12px; }
.surface-label small { color: #72828c; font-size: 10px; white-space: nowrap; }
.drawer-footer { justify-content: flex-end; }
.drawer-footer :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 620px) {
  .surface-grid { grid-template-columns: repeat(3, minmax(82px, 1fr)); }
  .arch-row { justify-content: flex-start; }
}
</style>
