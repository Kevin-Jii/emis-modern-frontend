<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {ElAlert, ElButton, ElEmpty, ElSkeleton, ElTable, ElTableColumn, ElTag, ElMessage} from 'element-plus';
import {
  ConsultationRegistrationApiError,
  listConsultationRegistrations,
  signConsultationRegistrations,
  type ConsultationRegistrationApiContext,
  type ConsultationRegistrationRow
} from './consultation-registration-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
const props = defineProps<Props>();
const query = new URLSearchParams(window.location.search);
const employeeNo = query.get('empid') || query.get('workID') || query.get('userName') || '';
const state = ref<'idle' | 'loading' | 'ready' | 'empty' | 'forbidden' | 'error' | 'unavailable'>('idle');
const rows = ref<ConsultationRegistrationRow[]>([]);
const selected = ref<ConsultationRegistrationRow | null>(null);
const errorMessage = ref('');
const actionMessage = ref('');
const actionLoading = ref(false);
let requestSequence = 0;

const filters = reactive({signTime: query.get('checkTime') || formatDateTime(new Date()), departmentCode: ''});
const apiContext = computed<ConsultationRegistrationApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken
}));
const statusTitle = computed(() => ({
  idle: '等待查询', loading: '正在查询会诊队列', ready: '待审签会诊', empty: '暂无待审签会诊',
  forbidden: '无权访问会诊登记', error: '会诊登记请求失败', unavailable: '会诊登记暂不可用'
}[state.value]));
const canSign = computed(() => Boolean(selected.value && state.value === 'ready' && !actionLoading.value));

function formatDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function errorText(error: unknown) {
  if (error instanceof ConsultationRegistrationApiError) return error.message;
  return error instanceof Error ? error.message : '会诊登记请求失败';
}

async function loadRows() {
  const requestId = ++requestSequence;
  state.value = 'loading';
  errorMessage.value = '';
  actionMessage.value = '';
  selected.value = null;
  if (!props.projectId) {
    state.value = 'error';
    errorMessage.value = '当前菜单未提供项目 ID，无法查询会诊登记';
    return;
  }
  try {
    const result = await listConsultationRegistrations(apiContext.value, employeeNo);
    if (requestId !== requestSequence) return;
    rows.value = result;
    state.value = result.length ? 'ready' : 'empty';
  } catch (error) {
    if (requestId !== requestSequence) return;
    rows.value = [];
    const apiError = error as ConsultationRegistrationApiError;
    state.value = apiError?.status === 403 ? 'forbidden' : apiError?.status === 501 || apiError?.errorCode === 'NOT_IMPLEMENTED' ? 'unavailable' : 'error';
    errorMessage.value = errorText(error);
  }
}

function selectRow(row: ConsultationRegistrationRow) {
  selected.value = row;
  actionMessage.value = '';
}

async function signSelected() {
  if (!selected.value?.cstSeq) return;
  actionLoading.value = true;
  actionMessage.value = '';
  try {
    await signConsultationRegistrations(apiContext.value, {
      employeeNo,
      signTime: filters.signTime,
      consultationSequenceCsv: String(selected.value.cstSeq),
      departmentCode: filters.departmentCode
    });
    ElMessage.success('会诊审签成功');
    await loadRows();
  } catch (error) {
    actionMessage.value = errorText(error);
  } finally {
    actionLoading.value = false;
  }
}

function closePage() {
  const bridge = (window as Window & {WebViewJavascriptBridge?: {callHandler?: (name: string, payload: string) => void}}).WebViewJavascriptBridge;
  bridge?.callHandler?.('finish', '');
}

watch(() => [props.projectId, props.accessToken], () => void loadRows());
onMounted(() => void loadRows());
</script>

<template>
  <section class="consultation-page">
    <header class="consultation-header">
      <div class="header-status" aria-live="polite">
        <span>当前状态</span><ElTag :type="state === 'ready' ? 'success' : state === 'unavailable' ? 'warning' : 'info'" effect="plain">{{ statusTitle }}</ElTag>
      </div>
    </header>

    <ElAlert v-if="errorMessage" class="page-alert" :type="state === 'forbidden' ? 'warning' : 'error'" :title="errorMessage" :closable="false" show-icon />

    <section class="consultation-workspace" aria-labelledby="consultation-list-title">
      <div class="workspace-toolbar">
        <div><h2 id="consultation-list-title">待审签会诊</h2><span>数据由项目级会诊接口返回，服务端负责权限和数据范围。</span></div>
        <ElButton size="small" :loading="state === 'loading'" @click="loadRows">刷新</ElButton>
      </div>

      <ElSkeleton v-if="state === 'loading'" class="table-skeleton" :rows="6" animated />
      <ElEmpty v-else-if="state === 'empty'" description="当前没有待审签会诊记录" />
      <div v-else-if="state === 'ready'" class="table-wrap">
        <ElTable :data="rows" row-key="cstSeq" highlight-current-row :row-class-name="({row}) => row === selected ? 'is-selected' : ''" @row-click="selectRow">
          <ElTableColumn label="患者姓名" prop="cstNam" min-width="110" show-overflow-tooltip />
          <ElTableColumn label="诊断" prop="cstZd" min-width="150" show-overflow-tooltip />
          <ElTableColumn label="会诊目的" prop="hzTopic" min-width="220" show-overflow-tooltip />
          <ElTableColumn label="会诊科室" prop="cstDepName" min-width="120" show-overflow-tooltip />
          <ElTableColumn label="就诊卡号" prop="vstCad" min-width="130" show-overflow-tooltip />
          <ElTableColumn label="通知时间" prop="cstTzDat" min-width="160" show-overflow-tooltip />
        </ElTable>
      </div>
      <div v-else class="state-detail"><strong>{{ statusTitle }}</strong><p v-if="state === 'unavailable'">旧版会诊队列与审签事务的来源契约尚未在 Go 服务中确认，系统不会展示模拟患者数据。</p><p v-else-if="state === 'forbidden'">请联系项目管理员授予 `NOT_MENU_CONSULTATION_REG` 查询权限。</p></div>
    </section>

    <footer class="consultation-actions">
      <label for="sign-time">审签时间</label>
      <input id="sign-time" v-model="filters.signTime" type="text" aria-label="审签时间" />
      <label for="department-code">科室编码</label>
      <input id="department-code" v-model="filters.departmentCode" type="text" aria-label="科室编码" placeholder="按旧版契约填写" />
      <span v-if="actionMessage" class="action-error" role="alert">{{ actionMessage }}</span>
      <ElButton type="primary" :disabled="!canSign" :loading="actionLoading" @click="signSelected">确认审签</ElButton>
      <ElButton @click="closePage">取消</ElButton>
    </footer>
  </section>
</template>

<style scoped>
.consultation-page { min-height: 100%; padding: 24px 28px 20px; color: #253241; background: #f5f7f8; }
.consultation-header, .workspace-toolbar, .consultation-actions { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.consultation-header { padding: 4px 0 22px; }
h2, p { margin-top: 0; }
h2 { margin-bottom: 4px; font-size: 16px; }
.workspace-toolbar span, .state-detail p { margin-bottom: 0; color: #5b6875; font-size: 13px; }
.header-status { display: flex; align-items: center; gap: 10px; color: #687582; font-size: 12px; }
.page-alert { margin-bottom: 16px; }
.consultation-workspace { min-height: 360px; padding: 18px 20px 10px; background: #fff; border: 1px solid #dbe2e6; border-radius: 8px; }
.workspace-toolbar { padding-bottom: 14px; border-bottom: 1px solid #e8edef; }
.table-wrap { overflow: auto; }
.table-skeleton { padding: 18px 4px; }
.state-detail { display: grid; place-items: center; min-height: 270px; text-align: center; }
.state-detail strong { font-size: 16px; }
.state-detail p { max-width: 520px; line-height: 1.7; }
.consultation-actions { justify-content: flex-end; flex-wrap: wrap; padding-top: 16px; }
.consultation-actions label { color: #53616d; font-size: 13px; }
.consultation-actions input { width: 178px; height: 32px; padding: 0 9px; color: #253241; background: #fff; border: 1px solid #c9d3d9; border-radius: 4px; }
.consultation-actions input:focus { outline: 2px solid #78c4bf; outline-offset: 1px; border-color: #237f7c; }
.action-error { flex: 1 1 100%; color: #b42318; font-size: 13px; text-align: right; }
:deep(.el-table__row.is-selected > td) { background: #e8f4f2 !important; }
@media (max-width: 720px) {
  .consultation-page { padding: 18px 14px; }
  .consultation-header { align-items: flex-start; flex-direction: column; gap: 12px; }
  .consultation-workspace { padding: 14px 12px 8px; }
  .consultation-actions { align-items: flex-start; justify-content: flex-start; }
  .consultation-actions input { flex: 1 1 150px; }
  .action-error { text-align: left; }
}
@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; } }
</style>
