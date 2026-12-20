<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {ElAlert, ElButton, ElTable, ElTableColumn, ElTabPane, ElTabs} from 'element-plus';
import {EmisDrawer} from '@emis/ui-vue';
import type {AuthUser} from '@emis/shared-store';
import PatientConsultationPanel from './PatientConsultationPanel.vue';
import PatientHealthEducationPanel from './PatientHealthEducationPanel.vue';
import PatientOperationActions from './PatientOperationActions.vue';
import PatientNursingLinks from './PatientNursingLinks.vue';
import PatientOutcomePanel from './PatientOutcomePanel.vue';
import {
  PatientDetailApiError,
  listPatientConsultations,
  listPatientExamResults,
  listPatientHealthEducation,
  listPatientOrders,
  listPatientOutcomes,
  listPatientVisitHistory,
  listPatientVitalSigns,
  type PatientDetailApiContext,
  type PatientDetailRow
} from './patient-detail-api';

const props = defineProps<{
  modelValue: boolean;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  emgSeq: string | number;
  patientName?: string;
  patientVersion?: number;
  greenChannel?: string;
  user?: AuthUser | null;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  changed: [];
}>();

const activeTab = ref('history');
const isLoading = ref(false);
const errorMessage = ref('');
const historyRows = ref<PatientDetailRow[]>([]);
const orderRows = ref<PatientDetailRow[]>([]);
const vitalRows = ref<PatientDetailRow[]>([]);
const examRows = ref<PatientDetailRow[]>([]);
const outcomeRows = ref<PatientDetailRow[]>([]);
const consultationRows = ref<PatientDetailRow[]>([]);
const educationRows = ref<PatientDetailRow[]>([]);
const currentVersion = ref(props.patientVersion || 0);
const currentGreenChannel = ref(props.greenChannel || '');

const apiContext = computed<PatientDetailApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const title = computed(() => props.patientName ? `${props.patientName} 详情` : '患者详情');

function errorText(error: unknown, fallback: string) {
  if (error instanceof PatientDetailApiError && error.status === 403) return error.message || '当前账号没有患者详情权限';
  return error instanceof Error ? error.message : fallback;
}

function cell(row: PatientDetailRow, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && String(value) !== '') return String(value);
  }
  return '';
}

async function loadDetail() {
  if (!props.modelValue || !props.emgSeq) return;
  isLoading.value = true;
  errorMessage.value = '';
  const loaders: Array<[string, () => Promise<PatientDetailRow[]>, (rows: PatientDetailRow[]) => void]> = [
    ['历史就诊', () => listPatientVisitHistory(apiContext.value, props.emgSeq), rows => { historyRows.value = rows; }],
    ['医嘱', () => listPatientOrders(apiContext.value, props.emgSeq), rows => { orderRows.value = rows; }],
    ['体温单', () => listPatientVitalSigns(apiContext.value, props.emgSeq), rows => { vitalRows.value = rows; }],
    ['检查检验', () => listPatientExamResults(apiContext.value, props.emgSeq), rows => { examRows.value = rows; }],
    ['转归', () => listPatientOutcomes(apiContext.value, props.emgSeq), rows => { outcomeRows.value = rows; }],
    ['会诊', () => listPatientConsultations(apiContext.value, props.emgSeq), rows => { consultationRows.value = rows; }],
    ['健康宣教', () => listPatientHealthEducation(apiContext.value, props.emgSeq), rows => { educationRows.value = rows; }]
  ];
  const failures: string[] = [];
  await Promise.all(loaders.map(async ([label, load, assign]) => {
    try {
      assign(await load());
    } catch (error) {
      assign([]);
      failures.push(`${label}：${errorText(error, '加载失败')}`);
    }
  }));
  errorMessage.value = failures.join('；');
  isLoading.value = false;
}

function handlePatientUpdated(patient: PatientDetailRow) {
  const nextVersion = Number(patient.version);
  if (Number.isInteger(nextVersion) && nextVersion > 0) currentVersion.value = nextVersion;
  if (patient.grnChl !== undefined && patient.grnChl !== null) currentGreenChannel.value = String(patient.grnChl);
  emit('changed');
}

function handleOutcomeCreated() {
  if (currentVersion.value > 0) currentVersion.value += 1;
  emit('changed');
}

function handlePatientDeleted() {
  emit('changed');
  emit('update:modelValue', false);
}

watch(() => [props.modelValue, props.emgSeq, props.projectId, props.patientVersion, props.greenChannel], () => {
  currentVersion.value = props.patientVersion || 0;
  currentGreenChannel.value = props.greenChannel || '';
  void loadDetail();
});
</script>

<template>
  <EmisDrawer :model-value="modelValue" :title="title" size="min(960px, 94vw)" @update:model-value="emit('update:modelValue', $event)">
    <p class="detail-meta">就诊序号 {{ emgSeq }}。查询和写操作都走患者操作接口，失败时显示真实错误。</p>
    <PatientOperationActions
      :context="apiContext"
      :emg-seq="emgSeq"
      :patient-version="currentVersion"
      :green-channel="currentGreenChannel"
      :user="user"
      @updated="handlePatientUpdated"
      @deleted="handlePatientDeleted"
    />
    <PatientNursingLinks :emg-seq="emgSeq" :patient-name="patientName" />
    <ElAlert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" />
    <div v-if="isLoading" class="detail-state" role="status">正在加载患者详情</div>
    <ElTabs v-else v-model="activeTab">
      <ElTabPane label="历史就诊" name="history">
        <ElTable :data="historyRows" stripe border empty-text="暂无历史就诊">
          <ElTableColumn label="就诊序号" min-width="110"><template #default="scope">{{ cell(scope.row, ['emgSeq', 'emg_seq']) }}</template></ElTableColumn>
          <ElTableColumn label="时间" min-width="150"><template #default="scope">{{ cell(scope.row, ['emgDat', 'visitTime', 'occurredAt']) }}</template></ElTableColumn>
          <ElTableColumn label="科室" min-width="120"><template #default="scope">{{ cell(scope.row, ['emgFkCodName', 'departmentName', 'ksmc']) }}</template></ElTableColumn>
          <ElTableColumn label="诊断" min-width="160"><template #default="scope">{{ cell(scope.row, ['preDgnCod', 'diagnosis', 'hisYsZd']) }}</template></ElTableColumn>
        </ElTable>
      </ElTabPane>
      <ElTabPane label="医嘱" name="orders">
        <ElTable :data="orderRows" stripe border empty-text="暂无医嘱">
          <ElTableColumn label="医嘱" min-width="180"><template #default="scope">{{ cell(scope.row, ['orderName', 'daInfo', 'title']) }}</template></ElTableColumn>
          <ElTableColumn label="状态" min-width="90"><template #default="scope">{{ cell(scope.row, ['status', 'orderStatus']) }}</template></ElTableColumn>
          <ElTableColumn label="开立时间" min-width="150"><template #default="scope">{{ cell(scope.row, ['startTime', 'createdAt', 'orderTime']) }}</template></ElTableColumn>
        </ElTable>
      </ElTabPane>
      <ElTabPane label="体温单" name="vitals">
        <ElTable :data="vitalRows" stripe border empty-text="暂无体温记录">
          <ElTableColumn label="时间" min-width="150"><template #default="scope">{{ cell(scope.row, ['recordedAt']) }}</template></ElTableColumn>
          <ElTableColumn label="体温" width="80"><template #default="scope">{{ cell(scope.row, ['temperature']) }}</template></ElTableColumn>
          <ElTableColumn label="脉搏" width="80"><template #default="scope">{{ cell(scope.row, ['pulse']) }}</template></ElTableColumn>
          <ElTableColumn label="血压" min-width="110"><template #default="scope">{{ cell(scope.row, ['systolicPressure']) }}/{{ cell(scope.row, ['diastolicPressure']) }}</template></ElTableColumn>
        </ElTable>
      </ElTabPane>
      <ElTabPane label="检查检验" name="exams">
        <ElTable :data="examRows" stripe border empty-text="暂无检查检验">
          <ElTableColumn label="项目" min-width="180"><template #default="scope">{{ cell(scope.row, ['itemName', 'examName', 'title']) }}</template></ElTableColumn>
          <ElTableColumn label="结果" min-width="140"><template #default="scope">{{ cell(scope.row, ['result', 'examResult', 'status']) }}</template></ElTableColumn>
          <ElTableColumn label="时间" min-width="150"><template #default="scope">{{ cell(scope.row, ['reportTime', 'createdAt']) }}</template></ElTableColumn>
        </ElTable>
      </ElTabPane>
      <ElTabPane label="转归" name="outcomes">
        <PatientOutcomePanel
          :context="apiContext"
          :emg-seq="emgSeq"
          :patient-version="currentVersion"
          :rows="outcomeRows"
          @reload="loadDetail"
          @updated="handleOutcomeCreated"
        />
      </ElTabPane>
      <ElTabPane label="会诊" name="consultations">
        <PatientConsultationPanel :context="apiContext" :emg-seq="emgSeq" :rows="consultationRows" @reload="loadDetail" />
      </ElTabPane>
      <ElTabPane label="健康宣教" name="education">
        <PatientHealthEducationPanel :context="apiContext" :emg-seq="emgSeq" :rows="educationRows" @reload="loadDetail" />
      </ElTabPane>
    </ElTabs>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">关闭</ElButton>
    </template>
  </EmisDrawer>
</template>

<style scoped>
.detail-meta { margin: 0 0 12px; color: #64748b; font-size: 12px; }
.detail-state { display: grid; min-height: 180px; place-items: center; color: #64748b; }
</style>
