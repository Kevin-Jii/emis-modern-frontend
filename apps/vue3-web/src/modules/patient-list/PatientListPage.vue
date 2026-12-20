<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElInput,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn
} from 'element-plus';
import {Pagination, type PaginationModel} from '@emis/ui-vue';
import type {AuthUser} from '@emis/shared-store';
import PatientDetailDrawer from '../patient-detail/PatientDetailDrawer.vue';
import {patientGreenChannelFlag, patientListVersion} from '../patient-detail/patient-detail-write-api';
import PatientListStatistics from './PatientListStatistics.vue';
import {getPatientListStatistics, type PatientStatistics} from './patient-list-statistics-api';

type PatientRow = Record<string, unknown> & {
  emgSeq?: string | number;
  emgDepCod?: string;
  emgDepCodName?: string;
  cstAge?: string;
  cstAgeCodeNam?: string;
};

type PatientField = {
  key: string;
  label: string;
  type: string;
  queryable: boolean;
  sensitive: boolean;
  options?: unknown[];
  values?: unknown[];
};

type PatientResponse = {
  code?: number;
  message?: string;
  msg?: string;
  data?: unknown;
  page?: {pageNum?: number; pageSize?: number; total?: number};
  total?: number;
};

type PatientRowsPayload = {
  rows?: unknown;
  list?: unknown;
  total?: number;
  pageNum?: number;
  pageSize?: number;
};

type PatientFieldsResponse = PatientResponse & {
  data?: {
    fields?: PatientField[];
    options?: Record<string, unknown>;
    filterOptions?: Record<string, unknown>;
  };
};

type FilterOption = {label: string; value: string};

type PatientColumn = {
  key: string;
  label: string;
  minWidth?: number;
  width?: number;
};

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
}>();

const emit = defineEmits<{
  'patient-selected': [patient: PatientRow];
}>();

const sensitiveKeys = new Set(['idNbr', 'pheNbr', 'cstAdr', 'bthDat']);
const columns: PatientColumn[] = [
  {key: 'hlNum', label: '护', width: 44},
  {key: 'wsNum', label: '文', width: 44},
  {key: 'emgDat', label: '预检日期', minWidth: 142},
  {key: 'vstCad', label: '就诊卡号', minWidth: 96},
  {key: 'mzh', label: '门诊号码', minWidth: 96},
  {key: 'cstNam', label: '姓名', width: 72},
  {key: 'cstSexCodName', label: '性别', width: 52},
  {key: 'age', label: '年龄', width: 60},
  {key: 'emgDepCod', label: '分级', minWidth: 72},
  {key: 'emgFkCodName', label: '分科', minWidth: 88},
  {key: 'cstDspCodNameNew', label: '转归', minWidth: 88},
  {key: 'sqlDat', label: '转归时间', minWidth: 142},
  {key: 'preDgnCod', label: '初步印象', minWidth: 140},
  {key: 'lgZlsjStr', label: '留观滞留', minWidth: 92},
  {key: 'lqZlsjStr', label: '留抢滞留', minWidth: 92},
  {key: 'rqDate', label: '入抢时间', minWidth: 142},
  {key: 'lqBedNam', label: '抢-床', width: 62},
  {key: 'fssBedNam', label: '复-床', width: 62},
  {key: 'rgDate', label: '入观时间', minWidth: 142},
  {key: 'lgBedNam', label: '留-床', width: 62},
  {key: 'cyBed', label: '出-床', width: 62},
  {key: 'cstDspCodName', label: '首诊', minWidth: 78},
  {key: 'hisYsZd', label: '医生诊断', minWidth: 120},
  {key: 'preUsrNam', label: '分诊护士', minWidth: 88},
  {key: 'doctorName', label: '负责医生', minWidth: 88},
  {key: 'modUsrNam', label: '修改人', minWidth: 88}
];

const formatDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const dateFromNow = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return formatDate(date);
};

const defaultDateRange = (): [string, string] => [dateFromNow(-2), dateFromNow(0)];
const dateRange = ref<[string, string]>(defaultDateRange());
const filters = reactive({
  condition: '',
  cstNam: '',
  vstCad: '',
  emgDepCod: '',
  cstDspCod: '',
  emgFkCode: '',
  usingBed: false,
  noWriteWs: false,
  lssyFlag: false,
  pageNum: 1,
  pageSize: 20
});

const rows = ref<PatientRow[]>([]);
const fields = ref<PatientField[]>([]);
const filterOptions = ref<Record<string, unknown>>({});
const total = ref(0);
const loading = ref(false);
const errorMessage = ref('');
const fieldError = ref('');
const statistics = ref<PatientStatistics | null>(null);
const statisticsError = ref('');
const statisticsLoading = ref(false);
const selectedEmgSeq = ref<string | number>('');
const selectedPatientName = ref('');
const selectedPatientVersion = ref(0);
const selectedGreenChannel = ref('');
const detailOpen = ref(false);
let requestSequence = 0;

const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: (value) => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize;
  }
});

const fieldMap = computed(() => new Map(fields.value.map(field => [field.key, field])));
const gradeOptions: FilterOption[] = [
  {label: '全部', value: ''},
  {label: '一级', value: '0'},
  {label: '二级', value: '1'},
  {label: '三级', value: '2'},
  {label: '四级', value: '3'}
];

function normalizeOptions(value: unknown): FilterOption[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): FilterOption[] => {
    if (typeof item === 'string' || typeof item === 'number') {
      return [{label: String(item), value: String(item)}];
    }
    if (!item || typeof item !== 'object') return [];
    const source = item as Record<string, unknown>;
    const label = source.label ?? source.info ?? source.name ?? source.title ?? source.text;
    const optionValue = source.value ?? source.infocode ?? source.code ?? source.id;
    if (label === undefined || optionValue === undefined) return [];
    return [{label: String(label), value: String(optionValue)}];
  });
}

function getFilterOptions(key: string): FilterOption[] {
  const field = fieldMap.value.get(key);
  const metadataOptions = field?.options ?? field?.values ?? filterOptions.value[key];
  const options = normalizeOptions(metadataOptions).filter(option => option.value !== '');
  return [{label: '全部', value: ''}, ...options];
}

const outcomeOptions = computed(() => getFilterOptions('cstDspCod'));
const departmentOptions = computed(() => getFilterOptions('emgFkCode'));
const visibleColumns = computed(() => columns.filter(column => {
  const field = fieldMap.value.get(column.key);
  return !sensitiveKeys.has(column.key) && field?.sensitive !== true;
}));

const normalizedApiBase = computed(() => props.apiBaseUrl.replace(/\/$/, ''));
const patientUrl = computed(() => {
  if (!props.projectId) return '';
  return `${normalizedApiBase.value}/v1/projects/${encodeURIComponent(props.projectId)}/patients`;
});
const fieldsUrl = computed(() => {
  if (!props.projectId) return '';
  return `${normalizedApiBase.value}/v1/projects/${encodeURIComponent(props.projectId)}/patients/fields`;
});

function authHeaders(): HeadersInit {
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (props.accessToken) headers.Authorization = `Bearer ${props.accessToken}`;
  return headers;
}

function applyResponseError(payload: PatientResponse) {
  if (payload.code !== undefined && payload.code !== 200) {
    throw new Error(payload.message || payload.msg || `接口返回 code ${payload.code}`);
  }
}

function responseRows(payload: PatientResponse): PatientRow[] {
  if (Array.isArray(payload.data)) return payload.data as PatientRow[];
  if (!payload.data || typeof payload.data !== 'object') return [];
  const data = payload.data as PatientRowsPayload;
  const rows = data.rows ?? data.list;
  return Array.isArray(rows) ? rows as PatientRow[] : [];
}

function responseTotal(payload: PatientResponse): number {
  if (payload.page?.total !== undefined) return payload.page.total;
  if (payload.total !== undefined) return payload.total;
  if (payload.data && typeof payload.data === 'object') {
    const data = payload.data as PatientRowsPayload;
    if (data.total !== undefined) return data.total;
  }
  return 0;
}

function buildQuery() {
  const query = new URLSearchParams();
  const values: Record<string, string | number> = {
    pageNum: filters.pageNum,
    pageSize: filters.pageSize,
    startTime: dateRange.value[0],
    endTime: dateRange.value[1],
    condition: filters.condition,
    cstNam: filters.cstNam,
    vstCad: filters.vstCad,
    emgDepCod: filters.emgDepCod,
    cstDspCod: filters.cstDspCod,
    emgFkCode: filters.emgFkCode,
    usingBed: filters.usingBed ? '1' : '',
    noWriteWs: filters.noWriteWs ? '1' : '',
    lssyFlag: filters.lssyFlag ? '1' : ''
  };
  Object.entries(values).forEach(([key, value]) => {
    if (value !== '') query.set(key, String(value));
  });
  return query;
}

async function loadFields() {
  if (!fieldsUrl.value) return;
  fieldError.value = '';
  try {
    const response = await fetch(fieldsUrl.value, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders()
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json() as PatientFieldsResponse;
    applyResponseError(payload);
    fields.value = Array.isArray(payload.data?.fields) ? payload.data.fields : [];
    filterOptions.value = payload.data?.options || payload.data?.filterOptions || {};
  } catch (error) {
    fieldError.value = error instanceof Error ? error.message : '字段元数据请求失败';
  }
}

async function loadStatistics() {
  statisticsLoading.value = true;
  statisticsError.value = '';
  try {
    statistics.value = await getPatientListStatistics({
      apiBaseUrl: props.apiBaseUrl,
      projectId: props.projectId,
      accessToken: props.accessToken
    }, buildQuery());
  } catch (error) {
    statistics.value = null;
    statisticsError.value = error instanceof Error ? error.message : '患者统计请求失败';
  } finally {
    statisticsLoading.value = false;
  }
}

async function loadPatients() {
  if (!patientUrl.value) {
    errorMessage.value = '当前菜单未提供项目 ID，无法请求患者列表';
    rows.value = [];
    total.value = 0;
    return;
  }

  const requestId = ++requestSequence;
  loading.value = true;
  errorMessage.value = '';
  try {
    const response = await fetch(`${patientUrl.value}?${buildQuery().toString()}`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders()
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json() as PatientResponse;
    applyResponseError(payload);
    if (requestId !== requestSequence) return;
    rows.value = responseRows(payload);
    total.value = responseTotal(payload);
    if (selectedEmgSeq.value && !rows.value.some(row => String(row.emgSeq) === String(selectedEmgSeq.value))) {
      selectedEmgSeq.value = '';
    }
  } catch (error) {
    if (requestId !== requestSequence) return;
    rows.value = [];
    total.value = 0;
    errorMessage.value = error instanceof Error ? error.message : '患者列表请求失败';
  } finally {
    if (requestId === requestSequence) loading.value = false;
  }
}

function reloadPatientList() {
  void Promise.all([loadPatients(), loadStatistics()]);
}

function submitQuery() {
  filters.pageNum = 1;
  reloadPatientList();
}

function resetFilters() {
  Object.assign(filters, {
    condition: '', cstNam: '', vstCad: '', emgDepCod: '', cstDspCod: '', emgFkCode: '',
    usingBed: false, noWriteWs: false, lssyFlag: false, pageNum: 1, pageSize: 20
  });
  dateRange.value = defaultDateRange();
  void Promise.all([loadPatients(), loadStatistics()]);
}

function handleFormEnter(event: KeyboardEvent) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (target.closest('.el-select, .el-date-editor')) return;
  event.preventDefault();
  submitQuery();
}

function handleDateRangeChange(value: string | string[] | null) {
  if (Array.isArray(value) && value.length === 2) {
    dateRange.value = [value[0], value[1]];
  } else {
    dateRange.value = ['', ''];
  }
}

function handlePageChange(page: number) {
  filters.pageNum = page;
  void Promise.all([loadPatients(), loadStatistics()]);
}

function handlePageSizeChange(size: number) {
  filters.pageSize = size;
  filters.pageNum = 1;
  void Promise.all([loadPatients(), loadStatistics()]);
}

function rowNumber(index: number) {
  return (filters.pageNum - 1) * filters.pageSize + index + 1;
}

function readValue(row: PatientRow, key: string) {
  if (key === 'age') return row.cstAge ? `${row.cstAge}${row.cstAgeCodeNam || '岁'}` : '';
  const value = row[key];
  return value === null || value === undefined ? '' : String(value);
}

function gradeTitle(row: PatientRow) {
  return row.emgDepCodName || row.emgDepCod || '未分级';
}

function handleRowClick(row: PatientRow) {
  selectedEmgSeq.value = row.emgSeq ?? '';
  emit('patient-selected', row);
}

function openPatientDetail(row: PatientRow) {
  selectedEmgSeq.value = row.emgSeq ?? '';
  selectedPatientName.value = String(row.cstNam || '');
  selectedPatientVersion.value = patientListVersion(row);
  selectedGreenChannel.value = patientGreenChannelFlag(row);
  if (selectedEmgSeq.value) detailOpen.value = true;
}

function rowClassName({row}: {row: PatientRow}) {
  return String(row.emgSeq) === String(selectedEmgSeq.value) ? 'is-selected-patient' : '';
}

watch(() => props.projectId, () => {
  rows.value = [];
  total.value = 0;
  selectedEmgSeq.value = '';
  void Promise.all([loadFields(), loadPatients(), loadStatistics()]);
});

onMounted(() => {
  void Promise.all([loadFields(), loadPatients(), loadStatistics()]);
});
</script>

<template>
  <section class="patient-list-page">
    <form class="patient-filters" @submit.prevent="submitQuery" @keydown.enter="handleFormEnter">
      <div class="filter-field filter-date">
        <ElDatePicker
          :model-value="dateRange"
          size="small"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          aria-label="预检日期"
          start-placeholder="预检开始日期"
          end-placeholder="预检结束日期"
          @update:model-value="handleDateRangeChange"
        />
      </div>
      <div class="filter-field filter-wide">
        <ElInput
          v-model="filters.condition"
          size="small"
          clearable
          aria-label="快速检索"
          placeholder="快速检索：患者姓名 / 就诊卡号"
        />
      </div>
      <div class="filter-field">
        <ElInput v-model="filters.cstNam" size="small" clearable aria-label="患者姓名" placeholder="患者姓名" />
      </div>
      <div class="filter-field">
        <ElInput v-model="filters.vstCad" size="small" clearable aria-label="就诊卡号" placeholder="就诊卡号" />
      </div>
      <div class="filter-field filter-code">
        <ElSelect v-model="filters.emgDepCod" size="small" clearable aria-label="急诊分级" placeholder="急诊分级">
          <ElOption v-for="option in gradeOptions" :key="option.value || 'all-grade'" v-bind="option" />
        </ElSelect>
      </div>
      <div class="filter-field filter-code">
        <ElSelect v-model="filters.cstDspCod" size="small" clearable aria-label="转归" placeholder="转归">
          <ElOption v-for="option in outcomeOptions" :key="option.value || 'all-outcome'" v-bind="option" />
        </ElSelect>
      </div>
      <div class="filter-field filter-code">
        <ElSelect v-model="filters.emgFkCode" size="small" clearable aria-label="分科" placeholder="分科">
          <ElOption v-for="option in departmentOptions" :key="option.value || 'all-department'" v-bind="option" />
        </ElSelect>
      </div>
      <div class="filter-checks">
        <ElCheckbox v-model="filters.usingBed">已占用床位</ElCheckbox>
        <ElCheckbox v-model="filters.noWriteWs">未写病历</ElCheckbox>
        <ElCheckbox v-model="filters.lssyFlag">临时输液</ElCheckbox>
      </div>
      <div class="filter-actions">
        <ElButton native-type="button" size="small" @click="resetFilters">重置</ElButton>
        <ElButton native-type="submit" size="small" type="primary" :loading="loading">查询</ElButton>
      </div>
    </form>

    <ElAlert v-if="errorMessage" class="patient-alert" type="error" :closable="false" :title="errorMessage" />
    <ElAlert v-if="fieldError" class="patient-alert" type="warning" :closable="false" :title="`字段权限元数据请求失败：${fieldError}`" />
    <PatientListStatistics :statistics="statistics" :error-message="statisticsError" :loading="statisticsLoading" />

    <section class="patient-table-section">
      <div class="table-heading">
        <strong>患者记录</strong>
        <span v-if="fields.length">已按字段权限过滤隐私字段</span>
      </div>
      <div class="patient-table-wrap">
        <ElTable
          :data="rows"
          row-key="emgSeq"
          border
          stripe
          size="small"
          height="100%"
          :empty-text="errorMessage ? '接口请求失败' : '暂无患者记录'"
          :row-class-name="rowClassName"
          @row-click="handleRowClick"
        >
          <ElTableColumn type="index" label="#" width="48" align="center" :index="rowNumber" />
          <ElTableColumn label="分级" width="62" align="center">
            <template #default="{row}">
              <span class="grade-cell" :title="gradeTitle(row)">
                <i class="grade-dot" :class="`grade-${row.emgDepCod || 'unknown'}`" />
                <span class="sr-only">{{ gradeTitle(row) }}</span>
              </span>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-for="column in visibleColumns"
            :key="column.key"
            :prop="column.key"
            :label="column.label"
            :min-width="column.minWidth"
            :width="column.width"
            show-overflow-tooltip
          >
            <template #default="{row}">
              <span>{{ readValue(row, column.key) }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="88" fixed="right">
            <template #default="{row}">
              <ElButton link type="primary" @click.stop="openPatientDetail(row)">详情</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
        <div v-if="loading" class="table-loading" role="status">正在请求患者列表...</div>
      </div>
    </section>

    <footer class="patient-pagination">
      <Pagination
        v-model="pageConfig"
        :page-sizes="[20, 50, 100]"
        @turning-page="handlePageChange"
        @turning-size="handlePageSizeChange"
      />
    </footer>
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
      @changed="reloadPatientList"
    />
  </section>
</template>

<style scoped>
.patient-list-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  color: #303133;
  background: #f5f7fa;
}

.patient-filters,
.patient-pagination {
  flex: 0 0 auto;
  background: #fff;
}

.patient-filters {
  display: flex;
  align-items: flex-end;
  gap: 8px 12px;
  flex-wrap: wrap;
  padding: 10px 18px 12px;
  border-bottom: 1px solid #e4e7ed;
}

.filter-field { display: block; flex: 1 1 150px; min-width: 150px; }
.filter-field :deep(.el-input__wrapper),
.filter-field :deep(.el-range-editor.el-input__wrapper) { min-height: 30px; border-radius: 3px; }
.filter-field :deep(.el-input__wrapper) { min-height: 30px; }
.filter-field :deep(.el-select) { width: 100%; }
.filter-date { flex-basis: 200px; min-width: 200px; }
.filter-date :deep(.el-date-editor) { width: 100%; }
.filter-wide { flex-basis: 200px; min-width: 200px; }
.filter-code { flex-basis: 150px; }
.filter-checks { display: flex; flex: 1 1 280px; min-width: 280px; min-height: 30px; align-items: center; gap: 12px; padding-bottom: 1px; }
.filter-checks :deep(.el-checkbox) { height: 28px; margin-right: 0; color: #606266; }
.filter-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 8px; min-height: 30px; }

.patient-alert { flex: 0 0 auto; margin: 10px 18px 0; border-radius: 3px; }

.patient-table-section {
  display: flex;
  min-width: 0;
  min-height: 260px;
  flex: 1 1 auto;
  flex-direction: column;
  margin: 10px 18px 0;
  overflow: hidden;
  border: 1px solid #e4e7ed;
  background: #fff;
}

.table-heading {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  min-height: 36px;
  padding: 0 12px;
  border-bottom: 1px solid #e4e7ed;
  font-size: 12px;
}

.table-heading span { color: #909399; font-size: 11px; }
.patient-table-wrap { position: relative; min-width: 0; min-height: 0; flex: 1 1 auto; overflow: auto; }
.patient-table-wrap :deep(.el-table) { height: 100%; }
.patient-table-wrap :deep(.el-table th.el-table__cell) { height: 34px; padding: 5px 0; color: #606266; font-weight: 650; background: #f8fafc; }
.patient-table-wrap :deep(.el-table td.el-table__cell) { height: 34px; padding: 4px 0; }
.patient-table-wrap :deep(.el-table .cell) { padding: 0 8px; font-size: 12px; line-height: 24px; }
.patient-table-wrap :deep(.el-table__body tr.is-selected-patient > td.el-table__cell) { background: #fff4e8; }
.grade-cell { display: inline-flex; width: 100%; justify-content: center; }
.grade-dot { display: inline-block; width: 11px; height: 11px; border-radius: 50%; background: #c0c4cc; }
.grade-0 { background: #f56c6c; }
.grade-1 { background: #e6a23c; }
.grade-2 { background: #f2c037; }
.grade-3, .grade-4 { background: #67c23a; }
.table-loading { position: absolute; inset: 0; display: grid; place-items: center; color: #606266; background: rgba(255, 255, 255, .72); font-size: 12px; }

.patient-pagination {
  display: flex;
  flex: 0 0 42px;
  min-height: 42px;
  align-items: center;
  justify-content: flex-end;
  padding: 2px 18px;
  border-top: 1px solid #e4e7ed;
}

@media (max-width: 900px) {
  .filter-field, .filter-wide, .filter-date, .filter-date :deep(.el-date-editor) { min-width: 100%; width: 100%; }
  .filter-checks { width: 100%; flex-wrap: wrap; }
  .filter-actions { width: 100%; justify-content: flex-end; }
  .patient-table-section { margin-right: 10px; margin-left: 10px; }
  .patient-filters, .patient-pagination { padding-right: 10px; padding-left: 10px; }
  .patient-alert { margin-right: 10px; margin-left: 10px; }
  .patient-pagination { justify-content: flex-start; overflow-x: auto; }
}
</style>
