<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {ElAlert, ElButton, ElCard, ElTag, ElText} from 'element-plus';
import {EmisDrawer} from '@emis/ui-vue';
import PeriodontalChartEditor from './PeriodontalChartEditor.vue';
import PermanentDentitionChart from './PermanentDentitionChart.vue';
import type {PermanentDentitionValue} from '@emis/permanent-dentition';
import {
  createEmptyPeriodontalChartPayload,
  createPeriodontalChartPayload,
  DEFAULT_PERIODONTAL_CONTENT_WIDTH_MM,
  renderPeriodontalChartHtml,
  type PeriodontalChartMode,
} from './periodontal-chart';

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
const dentition = ref<PermanentDentitionValue>({selections: {}, selectedTeeth: []});
const clinicalPayload = ref(createEmptyPeriodontalChartPayload('periodontal'));
const markedTeethCount = computed(() => dentition.value.selectedTeeth.length);
const markedSurfacesCount = computed(() => Object.values(dentition.value.selections).reduce((total, surfaces) => total + (surfaces?.length || 0), 0));
const canInsert = computed(() => props.mode === 'periodontal' || markedTeethCount.value > 0);
const drawerTitle = computed(() => props.mode === 'permanent-dentition' ? '添加恒牙牙位图' : '添加牙周检查表');

function resetChart() {
  clinicalPayload.value = createEmptyPeriodontalChartPayload('periodontal');
  dentition.value = {selections: {}, selectedTeeth: []};
}

function printableHtml() {
  if (props.mode === 'periodontal') return renderPeriodontalChartHtml(clinicalPayload.value, {
    contentWidthMm: props.paperContentWidthMm
  });
  return renderPeriodontalChartHtml(createPeriodontalChartPayload(
    dentition.value.selections,
    dentition.value.selectedTeeth,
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

    <div v-else class="periodontal-chart-drawer">
      <ElAlert type="info" :closable="false" show-icon
        :title="`${props.patientName.trim() || '未关联患者'} · 已标记 ${markedTeethCount} 颗牙 · 已选 ${markedSurfacesCount} 个牙面`" />

      <ElCard shadow="never" class="teeth-card">
        <template #header>
          <div class="teeth-header">
            <ElText tag="strong">恒牙牙位图</ElText>
            <ElTag type="info">牙面：P 腭侧 · L 舌侧 · B 颊侧 · D 远中 · O 咬合 · M 近中</ElTag>
          </div>
        </template>

        <!-- 原生 JS/HTML 牙位图（Shadow DOM 隔离样式），Vue 只做薄封装 -->
        <PermanentDentitionChart v-model="dentition" />
      </ElCard>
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
.periodontal-chart-drawer { display: grid; min-width: 0; gap: 14px; }
.teeth-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.drawer-footer { display: flex; justify-content: flex-end; gap: 12px; }
.drawer-footer :deep(.el-button + .el-button) { margin-left: 0; }
</style>
