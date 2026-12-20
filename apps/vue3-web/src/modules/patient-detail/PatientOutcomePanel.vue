<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElSelect, ElTable, ElTableColumn} from 'element-plus';
import type {PatientDetailApiContext, PatientDetailRow} from './patient-detail-api';
import {
  createPatientOutcome,
  listPatientOutcomeBeds,
  type PatientOutcomeBed
} from './patient-detail-write-api';

const props = defineProps<{
  context: PatientDetailApiContext;
  emgSeq: string | number;
  patientVersion: number;
  rows: PatientDetailRow[];
}>();

const emit = defineEmits<{
  reload: [];
  updated: [];
}>();

const saving = ref(false);
const bedError = ref('');
const beds = ref<PatientOutcomeBed[]>([]);
const form = reactive({
  sqlDat: '',
  cstDspCod: '',
  ksdm: '',
  sqlDes: '',
  bedKey: '',
  bedId: '',
  bedVersion: '',
  remark: ''
});

const destinationOptions = [
  {value: '1', label: '复苏'},
  {value: '6', label: '抢救'},
  {value: '11', label: '留观'},
  {value: '19', label: '发热留观'},
  {value: '2', label: '住院'},
  {value: '13', label: '转院'},
  {value: '5', label: '离院'}
];

const bedTypeByStatus: Record<string, string> = {
  '1': '292',
  '6': '291',
  '11': '290',
  '19': '293'
};

const requiresBed = computed(() => Boolean(bedTypeByStatus[form.cstDspCod]));
const requiresDepartment = computed(() => ['2', '20', '21'].includes(form.cstDspCod));
const requiresHospital = computed(() => form.cstDspCod === '13');
const availableBeds = computed(() => {
  const expectedType = bedTypeByStatus[form.cstDspCod];
  if (!expectedType) return [];
  const currentSeq = String(props.emgSeq).trim();
  return beds.value.filter(bed => {
    if (String(bed.type || '') !== expectedType) return false;
    const occupiedSeq = String(bed.emgSeq ?? '').trim();
    return occupiedSeq === '' || occupiedSeq === '0' || occupiedSeq === currentSeq;
  });
});
const useManualBed = computed(() => requiresBed.value && (Boolean(bedError.value) || availableBeds.value.length === 0));

function cell(row: PatientDetailRow, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && String(value) !== '') return String(value);
  }
  return '';
}

function nowText() {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function bedValue(bed: PatientOutcomeBed) {
  return String(bed.bedid ?? bed.bedId ?? '');
}

async function loadBeds() {
  bedError.value = '';
  try {
    beds.value = await listPatientOutcomeBeds(props.context);
  } catch (error) {
    beds.value = [];
    bedError.value = error instanceof Error ? error.message : '床位列表加载失败';
  }
}

function selectedBedAssignment() {
  if (!requiresBed.value) return {bedId: 0, bedVersion: 0};
  if (useManualBed.value) {
    return {bedId: Number(form.bedId), bedVersion: Number(form.bedVersion)};
  }
  const selectedBed = availableBeds.value.find(bed => bedValue(bed) === form.bedKey);
  return {
    bedId: selectedBed ? Number(bedValue(selectedBed)) : 0,
    bedVersion: selectedBed ? Number(selectedBed.version || 0) : 0
  };
}

async function saveOutcome() {
  if (!Number.isInteger(props.patientVersion) || props.patientVersion <= 0) {
    ElMessage.error('当前患者缺少 version，无法登记转归');
    return;
  }
  if (!String(form.sqlDat || '').trim() || !String(form.cstDspCod || '').trim()) {
    ElMessage.error('转归时间和转归编码不能为空');
    return;
  }
  if (requiresDepartment.value && !form.ksdm.trim()) {
    ElMessage.error('住院转归必须填写科室编码');
    return;
  }
  if (requiresHospital.value && !form.sqlDes.trim()) {
    ElMessage.error('转院时必须填写医院');
    return;
  }
  const assignment = selectedBedAssignment();
  if (requiresBed.value && (!Number.isInteger(assignment.bedId) || assignment.bedId <= 0 || !Number.isInteger(assignment.bedVersion) || assignment.bedVersion <= 0)) {
    ElMessage.error('当前转归必须选择床位，并提交 bedId 与 bedVersion');
    return;
  }
  saving.value = true;
  try {
    await createPatientOutcome(props.context, props.emgSeq, {
      version: props.patientVersion,
      sqlDat: form.sqlDat || nowText(),
      cstDspCod: form.cstDspCod,
      ksdm: form.ksdm,
      cstHzqxCod: '',
      emgDepCod: '',
      bedId: assignment.bedId,
      bedVersion: assignment.bedVersion,
      sqlInpatientNum: '',
      binganhao: '',
      sqlDes: form.sqlDes,
      zyCode: '',
      abnId: '',
      sqlRemark: '',
      remark: form.remark,
      jbzdDes: '',
      ryzdXy: '',
      sqlNurNbr: '',
      receiveNur: '',
      doctorQm: '',
      czqkFlag: 0,
      czqkInfo: '',
      cstRosc: '',
      qgcg: ''
    });
    ElMessage.success('转归已登记');
    Object.assign(form, {sqlDat: nowText(), cstDspCod: '', ksdm: '', sqlDes: '', bedKey: '', bedId: '', bedVersion: '', remark: ''});
    emit('reload');
    emit('updated');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '转归登记失败');
  } finally {
    saving.value = false;
  }
}

watch(() => [props.context.projectId, props.emgSeq], () => {
  form.sqlDat = nowText();
  void loadBeds();
}, {immediate: true});
</script>

<template>
  <section class="outcome-panel">
    <p v-if="patientVersion <= 0" class="panel-error">当前列表未返回患者 version，转归登记保持不可用。</p>
    <p v-if="bedError" class="panel-error">{{ bedError }}</p>
    <ElForm class="outcome-form" label-position="top" @submit.prevent="saveOutcome">
      <ElFormItem label="转归时间" required>
        <ElDatePicker v-model="form.sqlDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
      </ElFormItem>
      <ElFormItem label="转归" required>
        <ElSelect v-model="form.cstDspCod" filterable allow-create default-first-option>
          <ElOption v-for="option in destinationOptions" :key="option.value" :label="`${option.label} (${option.value})`" :value="option.value" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="requiresDepartment" label="住院科室编码" required>
        <ElInput v-model="form.ksdm" maxlength="64" />
      </ElFormItem>
      <ElFormItem v-if="requiresHospital" label="转院医院" required>
        <ElInput v-model="form.sqlDes" maxlength="200" />
      </ElFormItem>
      <ElFormItem v-if="requiresBed && !useManualBed" label="床位" required>
        <ElSelect v-model="form.bedKey" filterable>
          <ElOption v-for="bed in availableBeds" :key="bedValue(bed)" :label="String(bed.bedNum || bedValue(bed))" :value="bedValue(bed)" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="useManualBed" label="床位 ID" required>
        <ElInput v-model="form.bedId" maxlength="20" />
      </ElFormItem>
      <ElFormItem v-if="useManualBed" label="床位 version" required>
        <ElInput v-model="form.bedVersion" maxlength="20" />
      </ElFormItem>
      <ElFormItem label="备注">
        <ElInput v-model="form.remark" maxlength="200" />
      </ElFormItem>
      <ElButton type="primary" native-type="submit" :disabled="patientVersion <= 0" :loading="saving">登记转归</ElButton>
    </ElForm>
    <ElTable :data="rows" stripe border empty-text="暂无转归记录">
      <ElTableColumn label="时间" min-width="150"><template #default="scope">{{ cell(scope.row, ['sqlDat', 'outcomeAt']) }}</template></ElTableColumn>
      <ElTableColumn label="转归" min-width="120"><template #default="scope">{{ cell(scope.row, ['cstDspCodName', 'cstDspCod']) }}</template></ElTableColumn>
      <ElTableColumn label="去向" min-width="140"><template #default="scope">{{ cell(scope.row, ['cstHzqxCodName', 'sqlDes', 'remark']) }}</template></ElTableColumn>
    </ElTable>
  </section>
</template>

<style scoped>
.outcome-panel { display: grid; gap: 12px; }
.outcome-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; }
.panel-error { margin: 0; color: #b42318; font-size: 12px; }
@media (max-width: 720px) {
  .outcome-form { grid-template-columns: 1fr; }
}
</style>
