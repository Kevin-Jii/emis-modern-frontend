<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {Plus, Printer} from '@element-plus/icons-vue';
import {ElAlert, ElButton, ElDatePicker, ElEmpty, ElInput, ElMessage, ElMessageBox, ElPagination, ElSkeleton, ElTable, ElTableColumn} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import NursingPatientContextMenu from './components/NursingPatientContextMenu.vue';
import NursingRecordCreateDialog from './NursingRecordCreateDialog.vue';
import {
  createConditionRecord,
  createDrugRegistration,
  createHandoverRecord,
  deleteConditionRecord,
  deleteDrugRegistration,
  deleteHandoverRecord,
  updateConditionRecord,
  updateDrugRegistration,
  updateHandoverRecord,
  listConditionRecords,
  listDrugRegistrations,
  listHandoverRecords,
  NursingApiError,
  type NursingApiContext,
  type NursingRecord
} from './nursing-api';
import {
  nursingCreateOccurredAt,
  nursingCreatePayloadFields,
  nursingRecordId,
  nursingRecordVersion,
  nursingUpdatePayloadFields,
  validateNursingCreateForm
} from './nursing-record-create';
import {printNursingRecord} from './nursing-print';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
type RecordMode = 'condition' | 'drug' | 'handover';

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const context = computed<NursingApiContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken}));
const currentPath = computed(() => route.path.toLowerCase());
const mode = computed<RecordMode>(() => {
  if (currentPath.value.includes('drug-registration') || currentPath.value.includes('drug_registration')) return 'drug';
  if (currentPath.value.includes('condition-record-sheet') || currentPath.value.includes('condition_record_sheet')) return 'condition';
  return 'handover';
});
const title = computed(() => ({condition: '病情护理记录单', drug: '毒麻药品登记', handover: '交接单与告知书'}[mode.value]));
const description = computed(() => ({
  condition: '按时间记录生命体征和护理观察，支持新增、编辑和删除',
  drug: '登记毒麻药品的处方、执行和核对信息，支持新增、编辑和删除',
  handover: '维护当前患者的交接单与告知书，支持新增、编辑和删除'
}[mode.value]));
const emptyDescription = computed(() => ({condition: '暂无病情护理记录', drug: '暂无毒麻药品登记', handover: '暂无交接单或告知书记录'}[mode.value]));
const emgSeq = computed(() => String(route.query.emgSeq || '').trim());
function dateString(date: Date) { return date.toISOString().slice(0, 10); }
const defaultDrugDateRange = [dateString(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)), dateString(new Date())];
const query = reactive({
  pageNum: 1,
  pageSize: 50,
  tempno: String(route.query.tempno || ''),
  patientName: '',
  drugName: '',
  dateRange: defaultDrugDateRange
});
const rows = ref<NursingRecord[]>([]);
const total = ref(0);
const isLoading = ref(false);
const deletingKey = ref<string | null>(null);
const errorMessage = ref('');
const createError = ref('');
const createVisible = ref(false);
const isSaving = ref(false);
const editingRecord = ref<NursingRecord | null>(null);
const printingKey = ref<string | null>(null);
const createTitle = computed(() => editingRecord.value ? `编辑${title.value}` : `新增${title.value}`);

const columns = computed(() => {
  if (mode.value === 'drug') return [
    {key: 'fillDate', label: '日期', minWidth: 140}, {key: 'cstNam', label: '患者姓名', minWidth: 100}, {key: 'mzh', label: '住院/门诊号', minWidth: 120},
    {key: 'jbmc', label: '疾病/手术名称', minWidth: 150}, {key: 'ypmc', label: '药品名称', minWidth: 130}, {key: 'ypgg', label: '规格', minWidth: 100},
    {key: 'ypNum', label: '数量', minWidth: 72}, {key: 'drugOcc', label: '用法与用量', minWidth: 130}, {key: 'physicianName', label: '处方医师', minWidth: 100},
    {key: 'confirmOperName', label: '执行人', minWidth: 100}, {key: 'checkName', label: '核对人', minWidth: 100}
  ];
  if (mode.value === 'condition') return [
    {key: 'hlDate', label: '记录时间', minWidth: 150}, {key: 'tmpNbr', label: '体温', minWidth: 80}, {key: 'hrtRte', label: '心率', minWidth: 80},
    {key: 'breNbr', label: '呼吸', minWidth: 80}, {key: 'sbpupNbr', label: '收缩压', minWidth: 90}, {key: 'sbpdownNbr', label: '舒张压', minWidth: 90},
    {key: 'xy', label: '血氧', minWidth: 80}, {key: 'senRctCod', label: '意识', minWidth: 100}, {key: 'bqgc', label: '护理观察', minWidth: 220}, {key: 'hsUsrname', label: '护士', minWidth: 110}
  ];
  return [
    {key: 'hlDate', label: '填写时间', minWidth: 150}, {key: 'tempname', label: '表单名称', minWidth: 180}, {key: 'deptname', label: '转入科室', minWidth: 130},
    {key: 'hsUsrname', label: '护士', minWidth: 110}, {key: 'createTime', label: '创建时间', minWidth: 150}, {key: 'statusName', label: '状态', minWidth: 90}
  ];
});

function valueOf(record: NursingRecord, key: string) { const value = record[key]; return value === undefined || value === null || value === '' ? '未填写' : String(value); }
function rowKey(record: NursingRecord) { return String(record.drugId ?? record.bqhiSeq ?? record.seqno ?? record.nrsConsentId ?? record.id ?? JSON.stringify(record)); }
function errorText(error: unknown, fallback: string) { return error instanceof NursingApiError ? error.message : error instanceof Error ? error.message : fallback; }
function isCancel(error: unknown) { return error === 'cancel' || error === 'close'; }

function openNurseWorkstation() {
  void router.push({path: '/nurse/order-execution', query: route.query});
}

function openCreate() {
  editingRecord.value = null;
  createError.value = '';
  createVisible.value = true;
}

function openEdit(record: NursingRecord) {
  editingRecord.value = record;
  createError.value = '';
  createVisible.value = true;
}

async function loadRecords() {
  errorMessage.value = '';
  if (!emgSeq.value.trim()) { rows.value = []; total.value = 0; return; }
  isLoading.value = true;
  try {
    if (mode.value === 'condition') {
      const page = await listConditionRecords(context.value, {emgSeq: emgSeq.value, pageNum: query.pageNum, pageSize: query.pageSize});
      rows.value = page.rows; total.value = page.total;
    } else if (mode.value === 'drug') {
      const page = await listDrugRegistrations(context.value, {emgSeq: emgSeq.value, startTime: query.dateRange[0], endTime: query.dateRange[1], patientName: query.patientName, drugName: query.drugName, pageNum: query.pageNum, pageSize: query.pageSize});
      rows.value = page.rows; total.value = page.total;
    } else {
      const page = await listHandoverRecords(context.value, {emgSeq: emgSeq.value, tempno: query.tempno || undefined, pageNum: query.pageNum, pageSize: query.pageSize});
      rows.value = page.rows; total.value = page.total;
    }
  } catch (error) { rows.value = []; total.value = 0; errorMessage.value = errorText(error, `${title.value}加载失败`); }
  finally { isLoading.value = false; }
}

async function removeRecord(record: NursingRecord) {
  const key = rowKey(record);
  const primaryKey = mode.value === 'drug' ? record.drugId : mode.value === 'condition' ? (record.bqhiSeq ?? record.hljldSeq) : (record.seqno ?? record.nrsConsentId ?? record.id);
  if (primaryKey === undefined || primaryKey === null || deletingKey.value) { errorMessage.value = '记录缺少可删除的主键，未发送删除请求。'; return; }
  try { await ElMessageBox.confirm(`确认删除这条${title.value}吗？`, '删除记录', {type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'}); }
  catch (error) { if (!isCancel(error)) errorMessage.value = errorText(error, '删除确认失败'); return; }
  deletingKey.value = key;
  try {
    if (mode.value === 'drug') await deleteDrugRegistration(context.value, primaryKey);
    else if (mode.value === 'condition') await deleteConditionRecord(context.value, primaryKey);
    else await deleteHandoverRecord(context.value, primaryKey);
    ElMessage.success(`${title.value}已删除`);
    await loadRecords();
  } catch (error) { errorMessage.value = errorText(error, `${title.value}删除失败`); }
  finally { deletingKey.value = null; }
}

async function submitCreate(form: Record<string, string>) {
  if (!emgSeq.value.trim()) { createError.value = '当前页面缺少患者就诊序号 emgSeq，请从患者详情进入。'; return; }
  const validationError = validateNursingCreateForm(mode.value, form);
  if (validationError) { createError.value = validationError; return; }
  if (isSaving.value) return;
  createError.value = '';
  const input = {
    emgSeq: Number(emgSeq.value),
    patientName: String(route.query.patientName || route.query.cstNam || '').trim() || undefined,
    vstCad: String(route.query.vstCad || route.query.visitCard || '').trim() || undefined,
    businessNo: String(route.query.mzh || route.query.businessNo || '').trim() || undefined,
    occurredAt: nursingCreateOccurredAt(mode.value, form) || undefined,
    fields: editingRecord.value ? nursingUpdatePayloadFields(form) : nursingCreatePayloadFields(form)
  };
  if (editingRecord.value) {
    const recordId = nursingRecordId(mode.value, editingRecord.value);
    const version = nursingRecordVersion(editingRecord.value);
    if (recordId === undefined || recordId === null || !version) {
      createError.value = '记录缺少主键或 version，未发送更新请求。';
      return;
    }
  }
  isSaving.value = true;
  try {
    if (editingRecord.value) {
      const recordId = nursingRecordId(mode.value, editingRecord.value);
      const version = nursingRecordVersion(editingRecord.value);
      const updateInput = {...input, version};
      if (mode.value === 'condition') await updateConditionRecord(context.value, recordId, updateInput);
      else if (mode.value === 'drug') await updateDrugRegistration(context.value, recordId, updateInput);
      else await updateHandoverRecord(context.value, recordId, updateInput);
    } else if (mode.value === 'condition') await createConditionRecord(context.value, input);
    else if (mode.value === 'drug') await createDrugRegistration(context.value, input);
    else await createHandoverRecord(context.value, input);
    ElMessage.success(`${title.value}已保存`);
    createVisible.value = false;
    editingRecord.value = null;
    query.pageNum = 1;
    await loadRecords();
  } catch (error) {
    createError.value = errorText(error, `${title.value}保存失败`);
  } finally {
    isSaving.value = false;
  }
}

async function printRecord(record: NursingRecord) {
  if (mode.value === 'drug' || printingKey.value) return;
  printingKey.value = rowKey(record);
  try {
    await printNursingRecord(context.value, {
      kind: mode.value,
      recordId: mode.value === 'condition' ? (record.bqhiSeq ?? record.hljldSeq ?? record.id) : (record.seqno ?? record.nrsConsentId ?? record.id),
      emgSeq: emgSeq.value,
      title: title.value
    });
  } finally { printingKey.value = null; }
}

function searchRecords() { query.pageNum = 1; void loadRecords(); }
function changePage(page: number) { query.pageNum = page; void loadRecords(); }
function changePageSize(size: number) { query.pageSize = size; query.pageNum = 1; void loadRecords(); }
watch(() => [props.projectId, props.accessToken, route.query.emgSeq], () => { void loadRecords(); });
onMounted(loadRecords);
</script>

<template>
  <section class="nursing-records-page">
    <NursingPatientContextMenu />
    <header class="nursing-records-header">
      <div>
        <h1>{{ title }}</h1>
        <p>{{ description }}</p>
      </div>
      <ElButton type="primary" :icon="Plus" :disabled="!emgSeq" @click="openCreate">新增</ElButton>
    </header>

    <section v-if="!emgSeq" class="nursing-records-missing">
      <strong>请先选择患者</strong>
      <span>护理记录必须携带患者就诊序号，请从护士工作站或患者详情进入。</span>
      <ElButton type="primary" @click="openNurseWorkstation">进入护士工作站</ElButton>
    </section>

    <template v-else>
      <div class="nursing-records-toolbar">
        <template v-if="mode === 'drug'">
          <ElDatePicker v-model="query.dateRange" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" />
          <ElInput v-model="query.patientName" class="nursing-records-filter" clearable placeholder="患者姓名" @keyup.enter="searchRecords" />
          <ElInput v-model="query.drugName" class="nursing-records-filter" clearable placeholder="药品名称" @keyup.enter="searchRecords" />
        </template>
        <ElInput v-else-if="mode === 'handover'" v-model="query.tempno" class="nursing-records-filter" clearable placeholder="表单类型编码（可选）" @keyup.enter="searchRecords" />
        <div class="nursing-records-toolbar__actions">
          <ElButton v-if="mode !== 'condition'" type="primary" @click="searchRecords">查询</ElButton>
          <ElButton :loading="isLoading" @click="loadRecords">刷新</ElButton>
        </div>
      </div>
      <ElAlert v-if="errorMessage" class="nursing-records-alert" type="error" :closable="false" :title="errorMessage" />
      <section class="nursing-records-table" :aria-busy="isLoading">
        <ElSkeleton v-if="isLoading" :rows="7" animated />
        <ElTable v-else-if="rows.length" :data="rows" :row-key="rowKey" border stripe>
          <ElTableColumn type="index" label="#" width="52" />
          <ElTableColumn v-for="column in columns" :key="column.key" :label="column.label" :min-width="column.minWidth" show-overflow-tooltip><template #default="{row}">{{ valueOf(row, column.key) }}</template></ElTableColumn>
          <ElTableColumn label="操作" :width="mode === 'drug' ? 128 : 188" fixed="right">
            <template #default="{row}">
              <ElButton v-if="mode !== 'drug'" link type="primary" :icon="Printer" :loading="printingKey === rowKey(row)" @click="printRecord(row)">打印</ElButton>
              <ElButton link type="primary" @click="openEdit(row)">编辑</ElButton>
              <ElButton link type="danger" :loading="deletingKey === rowKey(row)" @click="removeRecord(row)">删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
        <ElEmpty v-else :description="emptyDescription">
          <ElButton type="primary" :icon="Plus" @click="openCreate">新增{{ title }}</ElButton>
        </ElEmpty>
      </section>
      <ElPagination v-if="total" v-model:current-page="query.pageNum" v-model:page-size="query.pageSize" :total="total" :page-sizes="[50, 100]" layout="total, sizes, prev, pager, next" @current-change="changePage" @size-change="changePageSize" />
    </template>

    <NursingRecordCreateDialog
      v-model="createVisible"
      :mode="mode"
      :title="createTitle"
      :saving="isSaving"
      :error="createError"
      :initial-values="editingRecord"
      @submit="submitCreate"
    />
  </section>
</template>

<style scoped>
.nursing-records-page { display: grid; min-width: 0; min-height: 100%; grid-template-rows: auto auto minmax(0, 1fr); overflow: hidden; background: #fff; color: #172b36; }
.nursing-records-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 22px;
  border-bottom: 1px solid #dbe4e8;
}
.nursing-records-header h1 { margin: 0; font-size: 17px; }
.nursing-records-header p { margin: 4px 0 0; color: #6b7c84; font-size: 12px; }
.nursing-records-missing {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 72px 24px;
  color: #687981;
  text-align: center;
}
.nursing-records-missing strong { color: #294752; font-size: 15px; }
.nursing-records-missing span { max-width: 420px; font-size: 12px; line-height: 1.6; }
.nursing-records-toolbar { display: flex; min-width: 0; align-items: center; gap: 10px; flex-wrap: wrap; padding: 12px 22px; border-bottom: 1px solid #dbe4e8; background: #f6f9fa; }
.nursing-records-toolbar :deep(.el-date-editor) { max-width: 100%; }
.nursing-records-toolbar :deep(.el-range-editor) { padding: 0 8px; }
.nursing-records-toolbar :deep(.el-range-input) { font-size: 12px; }
.nursing-records-toolbar__actions { display: flex; gap: 8px; margin-left: auto; }
.nursing-records-filter { width: min(190px, 100%); }
.nursing-records-alert { box-sizing: border-box; width: calc(100% - 44px); max-width: calc(100% - 44px); margin: 14px 22px 0; overflow-wrap: anywhere; }
.nursing-records-table { min-height: 300px; padding: 0 22px 14px; overflow: auto; }
.nursing-records-table :deep(.el-table) { margin-top: 14px; }
.nursing-records-table :deep(.el-skeleton) { padding-top: 20px; }
.nursing-records-page > :deep(.el-pagination) { padding: 12px 22px 18px; }
@media (max-width: 900px) {
  .nursing-records-header, .nursing-records-toolbar, .nursing-records-table { padding-right: 12px; padding-left: 12px; }
  .nursing-records-header { align-items: stretch; flex-direction: column; }
  .nursing-records-header :deep(.el-button),
  .nursing-records-toolbar :deep(.el-date-editor),
  .nursing-records-filter { width: 100%; }
  .nursing-records-alert { width: calc(100% - 24px); max-width: calc(100% - 24px); margin-right: 12px; margin-left: 12px; }
  .nursing-records-toolbar__actions { width: 100%; margin-left: 0; }
  .nursing-records-toolbar__actions :deep(.el-button) { flex: 1; }
}
</style>
