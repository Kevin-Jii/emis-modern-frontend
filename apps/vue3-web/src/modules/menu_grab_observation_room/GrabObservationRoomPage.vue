<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {ElAlert, ElButton, ElCheckbox, ElDatePicker, ElInput, ElOption, ElSelect, ElTable, ElTableColumn} from 'element-plus';
import {Pagination, type PaginationModel} from '@emis/ui-vue';
import type {AuthUser} from '@emis/shared-store';
import PatientDetailDrawer from '../patient-detail/PatientDetailDrawer.vue';
import {patientGreenChannelFlag, patientListVersion} from '../patient-detail/patient-detail-write-api';
import {listGrabPatients, type GrabObservationRoomApiContext, type GrabPatient, type GrabPatientListQuery} from './grab-observation-room-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
type FilterOption = {label: string; value: string};
type TableColumn = {key: string; label: string; minWidth?: number; width?: number};

const props = defineProps<Props>();
const TABLE_COLUMNS: TableColumn[] = [
  {key: 'emgDat', label: '预检日期', minWidth: 142}, {key: 'vstCad', label: '就诊卡号', minWidth: 96},
  {key: 'cstNam', label: '姓名', width: 72}, {key: 'cstSexCodName', label: '性别', width: 52}, {key: 'age', label: '年龄', width: 60},
  {key: 'emgDepCodName', label: '分级', minWidth: 72}, {key: 'rqDate', label: '入抢时间', minWidth: 142},
  {key: 'lqBedNam', label: '抢救床', width: 68}, {key: 'fssBedNam', label: '复苏床', width: 68},
  {key: 'rgDate', label: '入观时间', minWidth: 142}, {key: 'lgBedNam', label: '留观床', width: 68},
  {key: 'cstDspCodNameNew', label: '转归', minWidth: 92}, {key: 'lgZlsjStr', label: '留观滞留', minWidth: 92},
  {key: 'lqZlsjStr', label: '留抢滞留', minWidth: 92}, {key: 'emgFkCodName', label: '分科', minWidth: 88},
  {key: 'preDgnCod', label: '初步印象', minWidth: 140}, {key: 'hisYsZd', label: '医生诊断', minWidth: 120},
  {key: 'preUsrNam', label: '分诊护士', minWidth: 88}, {key: 'doctorName', label: '负责医生', minWidth: 88}
];
const ROOM_OPTIONS: FilterOption[] = [
  {label: '全部状态', value: ''}, {label: '留观患者', value: '11'}, {label: '留抢患者', value: '6'},
  {label: '出抢患者', value: '22'}, {label: '出观患者', value: '0'}
];
const GRADE_OPTIONS: FilterOption[] = [
  {label: '全部分级', value: ''}, {label: '一级', value: '0'}, {label: '二级', value: '1'},
  {label: '三级', value: '2'}, {label: '四级', value: '3'}
];

function formatDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function defaultDateRange(): [string, string] {
  const start = new Date();
  start.setDate(start.getDate() - 2);
  return [formatDate(start), formatDate(new Date())];
}

const filters = reactive({
  dateRange: defaultDateRange() as [string, string], condition: '', cstNam: '', vstCad: '', cstDspCod: '', emgDepCod: '',
  usingBed: false, noWriteWs: false, pageNum: 1, pageSize: 20
});
const rows = ref<GrabPatient[]>([]);
const total = ref(0);
const loading = ref(false);
const errorMessage = ref('');
const selectedEmgSeq = ref<string | number>('');
const selectedPatientName = ref('');
const selectedPatientVersion = ref(0);
const selectedGreenChannel = ref('');
const detailOpen = ref(false);
let requestSequence = 0;

const apiContext = computed<GrabObservationRoomApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken, user: props.user
}));
const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: value => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize;
  }
});

function buildQuery(): GrabPatientListQuery {
  return {
    pageNum: filters.pageNum, pageSize: filters.pageSize, startTime: filters.dateRange[0], endTime: filters.dateRange[1],
    condition: filters.condition, cstNam: filters.cstNam, vstCad: filters.vstCad, cstDspCod: filters.cstDspCod,
    emgDepCod: filters.emgDepCod, usingBed: filters.usingBed, noWriteWs: filters.noWriteWs
  };
}

async function loadGrabPatients() {
  const requestId = ++requestSequence;
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listGrabPatients(apiContext.value, buildQuery());
    if (requestId !== requestSequence) return;
    rows.value = result.rows;
    total.value = result.total;
    if (selectedEmgSeq.value && !rows.value.some(row => String(row.emgSeq) === String(selectedEmgSeq.value))) selectedEmgSeq.value = '';
  } catch (error) {
    if (requestId !== requestSequence) return;
    rows.value = [];
    total.value = 0;
    errorMessage.value = error instanceof Error ? error.message : '抢救与留观患者请求失败';
  } finally {
    if (requestId === requestSequence) loading.value = false;
  }
}

function queryPatients() {
  filters.pageNum = 1;
  void loadGrabPatients();
}

function resetFilters() {
  Object.assign(filters, {
    dateRange: defaultDateRange(), condition: '', cstNam: '', vstCad: '', cstDspCod: '', emgDepCod: '',
    usingBed: false, noWriteWs: false, pageNum: 1, pageSize: 20
  });
  void loadGrabPatients();
}

function updateDateRange(value: string | string[] | null) {
  filters.dateRange = Array.isArray(value) && value.length === 2 ? [value[0], value[1]] : ['', ''];
}

function handlePageChange(page: number) {
  filters.pageNum = page;
  void loadGrabPatients();
}

function handlePageSizeChange(size: number) {
  filters.pageSize = size;
  filters.pageNum = 1;
  void loadGrabPatients();
}

function rowNumber(index: number) { return (filters.pageNum - 1) * filters.pageSize + index + 1; }

function readValue(row: GrabPatient, key: string) {
  if (key === 'age') return row.cstAge ? `${row.cstAge}${row.cstAgeCodeNam || '岁'}` : '';
  const value = row[key];
  return value === null || value === undefined ? '' : String(value);
}

function gradeTitle(row: GrabPatient) { return row.emgDepCodName || row.emgDepCod || '未分级'; }
function rowClassName({row}: {row: GrabPatient}) { return String(row.emgSeq) === String(selectedEmgSeq.value) ? 'is-selected-patient' : ''; }
function handleRowClick(row: GrabPatient) { selectedEmgSeq.value = row.emgSeq ?? ''; }
function openPatientDetail(row: GrabPatient) {
  selectedEmgSeq.value = row.emgSeq ?? '';
  selectedPatientName.value = String(row.cstNam || '');
  selectedPatientVersion.value = patientListVersion(row);
  selectedGreenChannel.value = patientGreenChannelFlag(row);
  if (selectedEmgSeq.value) detailOpen.value = true;
}

watch(() => [props.projectId, props.accessToken], () => {
  rows.value = [];
  total.value = 0;
  selectedEmgSeq.value = '';
  void loadGrabPatients();
});

onMounted(loadGrabPatients);
</script>

<template>
  <section class="grab-observation-room-page">
    <header class="grab-page-header">
      <div class="grab-page-summary" aria-live="polite"><span class="summary-label">当前结果</span><strong>{{ total }}</strong><span>人</span></div>
    </header>

    <form class="grab-filters" @submit.prevent="queryPatients">
      <div class="filter-field filter-date"><label for="grab-date-range">预检日期</label><ElDatePicker id="grab-date-range" :model-value="filters.dateRange" size="small" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" @update:model-value="updateDateRange" /></div>
      <div class="filter-field filter-wide"><label for="grab-condition">快速检索</label><ElInput id="grab-condition" v-model="filters.condition" size="small" clearable placeholder="姓名 / 就诊卡号" /></div>
      <div class="filter-field"><label for="grab-room-status">患者状态</label><ElSelect id="grab-room-status" v-model="filters.cstDspCod" size="small" clearable><ElOption v-for="option in ROOM_OPTIONS" :key="option.value || 'all-room-status'" v-bind="option" /></ElSelect></div>
      <div class="filter-field"><label for="grab-grade">急诊分级</label><ElSelect id="grab-grade" v-model="filters.emgDepCod" size="small" clearable><ElOption v-for="option in GRADE_OPTIONS" :key="option.value || 'all-grade'" v-bind="option" /></ElSelect></div>
      <div class="filter-field"><label for="grab-name">患者姓名</label><ElInput id="grab-name" v-model="filters.cstNam" size="small" clearable /></div>
      <div class="filter-field"><label for="grab-card">就诊卡号</label><ElInput id="grab-card" v-model="filters.vstCad" size="small" clearable /></div>
      <div class="filter-checks"><ElCheckbox v-model="filters.usingBed">已占用床位</ElCheckbox><ElCheckbox v-model="filters.noWriteWs">未写病历</ElCheckbox></div>
      <div class="filter-actions"><ElButton native-type="button" size="small" @click="resetFilters">重置</ElButton><ElButton native-type="submit" size="small" type="primary" :loading="loading">查询</ElButton></div>
    </form>

    <ElAlert v-if="errorMessage" class="grab-alert" type="error" :closable="false" :title="errorMessage" />

    <section class="grab-table-section" aria-labelledby="grab-table-title">
      <div class="table-heading"><div><h2 id="grab-table-title">患者列表</h2><span>数据来自项目患者查询接口，权限和数据范围由服务端控制。</span></div><span v-if="loading" class="loading-label" role="status">正在加载</span></div>
      <div class="grab-table-wrap">
        <ElTable :data="rows" row-key="emgSeq" size="small" height="100%" :border="false" :empty-text="errorMessage ? '接口请求失败' : '当前日期范围暂无患者记录'" :row-class-name="rowClassName" @row-click="handleRowClick">
          <ElTableColumn type="index" label="#" width="48" align="center" :index="rowNumber" />
          <ElTableColumn label="分级" width="62" align="center"><template #default="{row}"><span class="grade-cell" :title="gradeTitle(row)"><i class="grade-dot" :class="`grade-${row.emgDepCod || 'unknown'}`" /><span class="sr-only">{{ gradeTitle(row) }}</span></span></template></ElTableColumn>
          <ElTableColumn v-for="column in TABLE_COLUMNS" :key="column.key" :prop="column.key" :label="column.label" :min-width="column.minWidth" :width="column.width" show-overflow-tooltip><template #default="{row}"><span>{{ readValue(row, column.key) }}</span></template></ElTableColumn>
          <ElTableColumn label="操作" width="88" fixed="right">
            <template #default="{row}">
              <ElButton link type="primary" @click.stop="openPatientDetail(row)">详情</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </div>
    </section>

    <footer class="grab-pagination"><Pagination v-model="pageConfig" :page-sizes="[20, 50, 100]" @turning-page="handlePageChange" @turning-size="handlePageSizeChange" /></footer>
    <PatientDetailDrawer
      v-model="detailOpen"
      :project-id="projectId"
      :api-base-url="apiBaseUrl"
      :access-token="accessToken"
      :emg-seq="selectedEmgSeq"
      :patient-name="selectedPatientName"
      :patient-version="selectedPatientVersion"
      :green-channel="selectedGreenChannel"
      :user="user"
      @changed="loadGrabPatients"
    />
  </section>
</template>

<style scoped>
.grab-observation-room-page { display: flex; min-height: 100%; flex-direction: column; color: #253746; background: #f3f6f8; }
.grab-page-header { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 22px 14px; border-bottom: 1px solid #dce5e9; background: #fff; }
.grab-page-summary { display: flex; align-items: baseline; gap: 5px; color: #4d616b; font-size: 13px; white-space: nowrap; }
.grab-page-summary strong { color: #c66b22; font-size: 22px; line-height: 1; }
.summary-label { color: #61717a; }
.grab-filters { display: flex; flex: 0 0 auto; align-items: flex-end; gap: 12px 14px; flex-wrap: wrap; padding: 14px 22px; border-bottom: 1px solid #dce5e9; background: #fff; }
.filter-field { flex: 1 1 132px; min-width: 132px; }
.filter-field label { display: block; margin-bottom: 5px; color: #536873; font-size: 12px; line-height: 1; }
.filter-field :deep(.el-input), .filter-field :deep(.el-select) { width: 100%; }
.filter-field :deep(.el-input__wrapper), .filter-field :deep(.el-range-editor.el-input__wrapper) { min-height: 30px; border-radius: 3px; }
.filter-date { flex-basis: 220px; min-width: 220px; }
.filter-date :deep(.el-date-editor) { width: 100%; }
.filter-wide { flex-basis: 190px; }
.filter-checks { display: flex; min-height: 30px; align-items: center; gap: 12px; padding-bottom: 1px; }
.filter-checks :deep(.el-checkbox) { height: 28px; margin-right: 0; color: #536873; }
.filter-actions { display: flex; min-height: 30px; align-items: center; gap: 8px; }
.grab-alert { flex: 0 0 auto; margin: 12px 22px 0; border-radius: 3px; }
.grab-table-section { display: flex; min-width: 0; min-height: 280px; flex: 1 1 auto; flex-direction: column; margin: 14px 22px 0; overflow: hidden; border: 1px solid #dce5e9; background: #fff; }
.table-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 12px; min-height: 52px; padding: 8px 14px; border-bottom: 1px solid #e8eef0; }
.table-heading h2 { margin: 0; color: #264754; font-size: 14px; font-weight: 700; }
.table-heading span { display: block; margin-top: 3px; color: #71818a; font-size: 11px; }
.table-heading .loading-label { flex: 0 0 auto; margin: 0; color: #2f7c80; }
.grab-table-wrap { min-width: 0; min-height: 0; flex: 1 1 auto; overflow: auto; }
.grab-table-wrap :deep(.el-table) { height: 100%; }
.grab-table-wrap :deep(.el-table th.el-table__cell) { height: 36px; padding: 5px 0; color: #536873; font-weight: 700; background: #f7fafb; }
.grab-table-wrap :deep(.el-table td.el-table__cell) { height: 36px; padding: 4px 0; }
.grab-table-wrap :deep(.el-table .cell) { padding: 0 8px; font-size: 12px; line-height: 24px; }
.grab-table-wrap :deep(.el-table__body tr.is-selected-patient > td.el-table__cell) { background: #fff3e4; }
.grade-cell { display: inline-flex; width: 100%; justify-content: center; }
.grade-dot { display: inline-block; width: 11px; height: 11px; border-radius: 50%; background: #aab8bd; }
.grade-0 { background: #c94d45; } .grade-1 { background: #d9842f; } .grade-2 { background: #c5a231; } .grade-3, .grade-4 { background: #4c9a74; }
.grab-pagination { display: flex; flex: 0 0 48px; min-height: 48px; align-items: center; justify-content: flex-end; padding: 2px 22px; border-top: 1px solid #dce5e9; background: #fff; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
@media (max-width: 900px) {
  .grab-page-header, .grab-filters { padding-right: 12px; padding-left: 12px; }
  .grab-page-header { align-items: flex-start; }
  .filter-field, .filter-date, .filter-wide { width: 100%; min-width: 100%; }
  .filter-checks, .filter-actions { width: 100%; } .filter-actions { justify-content: flex-end; }
  .grab-alert { margin-right: 12px; margin-left: 12px; } .grab-table-section { margin-right: 12px; margin-left: 12px; }
  .grab-pagination { justify-content: flex-start; overflow-x: auto; padding-right: 12px; padding-left: 12px; }
}
</style>
