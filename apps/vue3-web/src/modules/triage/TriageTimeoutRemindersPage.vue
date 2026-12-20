<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElInput,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn
} from 'element-plus';
import type {PaginationModel} from '@emis/ui-vue';
import type {AuthUser} from '@emis/shared-store';
import PatientDetailDrawer from '../patient-detail/PatientDetailDrawer.vue';
import {patientGreenChannelFlag, patientListVersion} from '../patient-detail/patient-detail-write-api';
import RegistrationListFrame from '../registration/RegistrationListFrame.vue';
import {
  listTriageTimeoutReminders,
  type TriageApiContext,
  type TriageTimeoutReminder
} from './triage-api';

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

const props = defineProps<Props>();
const apiContext = computed<TriageApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const gradeOptions = [
  {label: '全部等级', value: ''},
  {label: '一级', value: '0'},
  {label: '二级', value: '1'},
  {label: '三级', value: '2'},
  {label: '四级', value: '3'},
  {label: '四级b', value: '4'}
];
const filters = reactive({cstNam: '', vstCad: '', emgDepCod: '', pageNum: 1, pageSize: 50});
const dateRange = ref<[string, string]>(['', '']);
const rows = ref<TriageTimeoutReminder[]>([]);
const total = ref(0);
const loading = ref(false);
const errorMessage = ref('');
const selectedEmgSeq = ref<string | number>('');
const selectedPatientName = ref('');
const selectedPatientVersion = ref(0);
const selectedGreenChannel = ref('');
const detailOpen = ref(false);

const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: value => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize;
  }
});

function errorText(error: unknown) {
  return error instanceof Error ? error.message : '候诊超时患者请求失败';
}

async function loadData() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listTriageTimeoutReminders(apiContext.value, {
      cstNam: filters.cstNam,
      vstCad: filters.vstCad,
      emgDepCod: filters.emgDepCod,
      startTime: dateRange.value[0],
      endTime: dateRange.value[1],
      pageNum: filters.pageNum,
      pageSize: filters.pageSize
    });
    rows.value = result.rows;
    total.value = result.total;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    errorMessage.value = errorText(error);
  } finally {
    loading.value = false;
  }
}

function query() {
  filters.pageNum = 1;
  void loadData();
}

function reset() {
  Object.assign(filters, {cstNam: '', vstCad: '', emgDepCod: '', pageNum: 1, pageSize: 50});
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

function rowGrade(row: unknown) {
  const value = row as Partial<TriageTimeoutReminder>;
  return `grade-${value.emgDepCod || 'unknown'}`;
}

function age(row: unknown) {
  const value = row as Partial<TriageTimeoutReminder>;
  return value.cstAge ? `${value.cstAge}${value.cstAgeCodeNam || '岁'}` : '';
}

function reminderFromRow(row: unknown) {
  return row as TriageTimeoutReminder;
}

function openPatientDetail(row: unknown) {
  const reminder = reminderFromRow(row);
  selectedEmgSeq.value = reminder.emgSeq ?? '';
  selectedPatientName.value = String(reminder.cstNam || '');
  selectedPatientVersion.value = patientListVersion(reminder);
  selectedGreenChannel.value = patientGreenChannelFlag(reminder);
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
    title="候诊超时提醒"
    description="查询已超过当前项目分诊等级阈值且尚未转归的患者。列表按当前规则实时计算，可打开详情抽屉查看患者操作。"
    :loading="loading"
    :error-message="errorMessage"
    :page-config="pageConfig"
    @update:page-config="updatePage"
  >
    <template #heading-actions>
      <ElButton :loading="loading" @click="loadData">刷新</ElButton>
    </template>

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
      <ElSelect v-model="filters.emgDepCod" clearable placeholder="分诊等级">
        <ElOption v-for="option in gradeOptions" :key="option.value || 'all'" v-bind="option" />
      </ElSelect>
      <ElButton type="primary" @click="query">查询</ElButton>
      <ElButton @click="reset">重置</ElButton>
    </template>

    <ElAlert
      class="timeout-reminder-scope-alert"
      type="info"
      :closable="false"
      title="提醒列表按项目级超时规则实时计算。当前没有可保存的确认字段或确认接口，页面保持只读查询；实时推送不可用，请手动刷新。"
    />

    <ElTable :data="rows" border stripe row-key="emgSeq" :empty-text="errorMessage ? '列表加载失败，请查看上方错误信息' : '暂无候诊超时患者'">
      <ElTableColumn type="index" label="#" width="52" />
      <ElTableColumn label="等级" width="66" align="center">
        <template #default="{row}"><span class="grade-dot" :class="rowGrade(row)" :title="row.emgDepCodName || row.emgDepCod" /></template>
      </ElTableColumn>
      <ElTableColumn prop="emgDat" label="收治日期" min-width="150" show-overflow-tooltip />
      <ElTableColumn prop="vstCad" label="就诊卡号" min-width="110" show-overflow-tooltip />
      <ElTableColumn prop="cstNam" label="患者姓名" width="92" show-overflow-tooltip />
      <ElTableColumn prop="cstSexCodName" label="性别" width="64" />
      <ElTableColumn label="年龄" width="72"><template #default="{row}">{{ age(row) }}</template></ElTableColumn>
      <ElTableColumn prop="preDgnCod" label="初步印象" min-width="160" show-overflow-tooltip />
      <ElTableColumn prop="emgDepCodName" label="分诊等级" width="100" />
      <ElTableColumn prop="emgFkCodName" label="分科" min-width="100" show-overflow-tooltip />
      <ElTableColumn prop="cstDspCodNameNew" label="转归" min-width="100" show-overflow-tooltip />
      <ElTableColumn prop="preUsrNam" label="分诊护士" min-width="100" show-overflow-tooltip />
      <ElTableColumn label="超时" width="120" align="center">
        <template #default="{row}"><span class="timeout-value">{{ row.outtime }} 分钟</span></template>
      </ElTableColumn>
      <ElTableColumn prop="timeoutMinutes" label="阈值" width="80" align="center" />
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
.timeout-reminder-scope-alert { margin: 12px 0 0; }
.grade-dot { display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #94a3b8; }
.grade-0 { background: #dc2626; }
.grade-1 { background: #f97316; }
.grade-2 { background: #eab308; }
.grade-3, .grade-4 { background: #22c55e; }
.timeout-value { color: #b42318; font-variant-numeric: tabular-nums; font-weight: 650; }

@media (max-width: 760px) {
  .timeout-reminder-scope-alert { margin-top: 10px; }
}
</style>
