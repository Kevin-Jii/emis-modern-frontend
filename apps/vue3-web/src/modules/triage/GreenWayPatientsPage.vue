<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElInput,
  ElTable,
  ElTableColumn
} from 'element-plus';
import type {PaginationModel} from '@emis/ui-vue';
import type {AuthUser} from '@emis/shared-store';
import PatientDetailDrawer from '../patient-detail/PatientDetailDrawer.vue';
import {patientGreenChannelFlag, patientListVersion} from '../patient-detail/patient-detail-write-api';
import RegistrationListFrame from '../registration/RegistrationListFrame.vue';

type PatientRow = Record<string, unknown> & {
  emgSeq?: string | number;
  cstAge?: string;
  cstAgeCodeNam?: string;
};

type ApiResponse = {
  code?: number;
  message?: string;
  msg?: string;
  data?: unknown;
  page?: {pageNum?: number; pageSize?: number; total?: number};
  total?: number;
};

type RowsPayload = {
  rows?: unknown;
  total?: number;
};

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

type TableColumn = {
  key: string;
  label: string;
  minWidth?: number;
  width?: number;
};

const props = defineProps<Props>();
const filters = reactive({cstNam: '', vstCad: '', pageNum: 1, pageSize: 20});
const dateRange = ref<[string, string]>(['', '']);
const rows = ref<PatientRow[]>([]);
const total = ref(0);
const loading = ref(false);
const errorMessage = ref('');
const selectedEmgSeq = ref<string | number>('');
const selectedPatientName = ref('');
const selectedPatientVersion = ref(0);
const selectedGreenChannel = ref('');
const detailOpen = ref(false);
let requestSequence = 0;

const columns: TableColumn[] = [
  {key: 'emgDat', label: '分诊时间', minWidth: 150},
  {key: 'vstCad', label: '就诊卡号', minWidth: 110},
  {key: 'binganhao', label: '病历号', minWidth: 110},
  {key: 'cstNam', label: '患者姓名', width: 92},
  {key: 'cstSexCodName', label: '性别', width: 64},
  {key: 'age', label: '年龄', width: 72},
  {key: 'grnChlName', label: '绿色通道', minWidth: 110},
  {key: 'cstDspCodNameNew', label: '转归', minWidth: 110},
  {key: 'preUsrNam', label: '分诊护士', minWidth: 100},
  {key: 'doctorName', label: '负责医生', minWidth: 100}
];

const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: value => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize;
  }
});

const listUrl = computed(() => {
  if (!props.projectId) return '';
  const base = props.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(props.projectId)}/triage-room/emg-inf-list-by-grn-chl`;
});

function authHeaders(): HeadersInit {
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (props.accessToken) headers.Authorization = `Bearer ${props.accessToken}`;
  return headers;
}

function buildQuery() {
  const query = new URLSearchParams({
    pageNum: String(filters.pageNum),
    pageSize: String(filters.pageSize)
  });
  if (filters.cstNam) query.set('cstNam', filters.cstNam);
  if (filters.vstCad) query.set('vstCad', filters.vstCad);
  if (dateRange.value[0]) query.set('startTime', dateRange.value[0]);
  if (dateRange.value[1]) query.set('endTime', dateRange.value[1]);
  return query;
}

function rowsFromResponse(payload: ApiResponse): PatientRow[] {
  if (Array.isArray(payload.data)) return payload.data as PatientRow[];
  if (!payload.data || typeof payload.data !== 'object') return [];
  const data = payload.data as RowsPayload;
  return Array.isArray(data.rows) ? data.rows as PatientRow[] : [];
}

function totalFromResponse(payload: ApiResponse): number {
  if (payload.page?.total !== undefined) return payload.page.total;
  if (payload.total !== undefined) return payload.total;
  if (payload.data && typeof payload.data === 'object') {
    const totalValue = (payload.data as RowsPayload).total;
    if (totalValue !== undefined) return totalValue;
  }
  return 0;
}

async function loadData() {
  if (!listUrl.value) {
    rows.value = [];
    total.value = 0;
    errorMessage.value = '当前菜单未提供项目 ID，无法请求绿色通道患者';
    return;
  }

  const requestId = ++requestSequence;
  loading.value = true;
  errorMessage.value = '';
  try {
    const response = await fetch(`${listUrl.value}?${buildQuery().toString()}`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders()
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json() as ApiResponse;
    if (payload.code !== undefined && payload.code !== 200) {
      throw new Error(payload.message || payload.msg || `接口返回 code ${payload.code}`);
    }
    if (requestId !== requestSequence) return;
    rows.value = rowsFromResponse(payload);
    total.value = totalFromResponse(payload);
  } catch (error) {
    if (requestId !== requestSequence) return;
    rows.value = [];
    total.value = 0;
    errorMessage.value = error instanceof Error ? error.message : '绿色通道患者请求失败';
  } finally {
    if (requestId === requestSequence) loading.value = false;
  }
}

function query() {
  filters.pageNum = 1;
  void loadData();
}

function reset() {
  Object.assign(filters, {cstNam: '', vstCad: '', pageNum: 1, pageSize: 20});
  dateRange.value = ['', ''];
  void loadData();
}

function updatePage(value: PaginationModel) {
  filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
  filters.pageSize = value.pageSize;
  void loadData();
}

function updateDateRange(value: string | string[] | null) {
  dateRange.value = Array.isArray(value) && value.length === 2
    ? [value[0], value[1]]
    : ['', ''];
}

function readValue(row: PatientRow, key: string) {
  if (key === 'age') return row.cstAge ? `${row.cstAge}${row.cstAgeCodeNam || '岁'}` : '';
  const value = row[key];
  return value === null || value === undefined ? '' : String(value);
}

function openPatientDetail(row: PatientRow) {
  selectedEmgSeq.value = row.emgSeq ?? '';
  selectedPatientName.value = String(row.cstNam || '');
  selectedPatientVersion.value = patientListVersion(row);
  selectedGreenChannel.value = patientGreenChannelFlag(row);
  if (selectedEmgSeq.value) detailOpen.value = true;
}

watch(() => props.projectId, () => {
  rows.value = [];
  total.value = 0;
  void loadData();
});

onMounted(() => {
  void loadData();
});
</script>

<template>
  <RegistrationListFrame
    title="绿色通道患者"
    description="查询当前项目已标记绿色通道的患者记录。"
    :loading="loading"
    :error-message="errorMessage"
    :page-config="pageConfig"
    @update:page-config="updatePage"
  >
    <template #filters>
      <ElDatePicker
        :model-value="dateRange"
        type="daterange"
        value-format="YYYY-MM-DD"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        @update:model-value="updateDateRange"
      />
      <ElInput v-model="filters.cstNam" clearable placeholder="患者姓名" @keyup.enter="query" />
      <ElInput v-model="filters.vstCad" clearable placeholder="就诊卡号" @keyup.enter="query" />
      <ElButton type="primary" @click="query">查询</ElButton>
      <ElButton @click="reset">重置</ElButton>
    </template>

    <ElAlert
      class="greenway-scope-alert"
      type="info"
      :closable="false"
      title="绿色通道开关通过患者操作接口提交 version 和 enabled；旧版其它通道字段仍未纳入统一写接口。"
    />

    <ElTable :data="rows" border stripe row-key="emgSeq" empty-text="暂无绿色通道患者">
      <ElTableColumn type="index" label="#" width="52" />
      <ElTableColumn
        v-for="column in columns"
        :key="column.key"
        :prop="column.key"
        :label="column.label"
        :min-width="column.minWidth"
        :width="column.width"
        show-overflow-tooltip
      >
        <template #default="{row}">{{ readValue(row, column.key) }}</template>
      </ElTableColumn>
      <ElTableColumn label="操作" width="88" fixed="right">
        <template #default="{row}">
          <ElButton link type="primary" @click.stop="openPatientDetail(row)">详情</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
  </RegistrationListFrame>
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
    @changed="loadData"
  />
</template>

<style scoped>
.greenway-scope-alert { margin: 12px 0 0; }

@media (max-width: 760px) {
  .greenway-scope-alert { margin-top: 10px; }
}
</style>
