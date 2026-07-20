<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElCard,
  ElDatePicker,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {EmisDialog, EmisDrawer, Pagination, type PaginationModel} from '@emis/ui-vue';
import type {AuthUser} from '@emis/shared-store';
import {
  completeRepair,
  createLoan,
  createRepair,
  EquipmentApiError,
  listDevices,
  listLoans,
  listRepairs,
  lookupBorrower,
  returnLoan,
  type EquipmentApiContext,
  type EquipmentDevice,
  type EquipmentLoan,
  type EquipmentRepair
} from './equipment-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
type DialogKind = 'loan' | 'return' | 'repair' | 'complete-repair' | null;
type HistoryKind = 'loans' | 'repairs' | null;

const props = defineProps<Props>();
const apiContext = computed<EquipmentApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const deviceStateOptions = [
  {label: '全部状态', value: ''},
  {label: '空闲', value: 'AVAILABLE'},
  {label: '租借中', value: 'LOANED'},
  {label: '维修中', value: 'REPAIRING'}
];
const filters = reactive({deviceTypeCode: '', deviceState: ''});
const devices = ref<EquipmentDevice[]>([]);
const loading = ref(false);
const errorMessage = ref('');
const dialog = ref<DialogKind>(null);
const historyDrawer = ref<HistoryKind>(null);
const selectedDevice = ref<EquipmentDevice | null>(null);
const saving = ref(false);
const formError = ref('');
const borrowerLoading = ref(false);
const loanRows = ref<EquipmentLoan[]>([]);
const repairRows = ref<EquipmentRepair[]>([]);
const historyLoading = ref(false);
const historyError = ref('');
const historyPage = reactive({currentPage: 1, pageSize: 20, total: 0});
const historyDateRange = ref<[string, string]>(['', '']);
const loanState = ref('');
const repairState = ref('');

const form = reactive({
  borrowerVisitCard: '',
  borrowerName: '',
  borrowerPhone: '',
  lentAt: '',
  lenderEmployeeNo: '',
  returnedAt: '',
  receiverEmployeeNo: '',
  sentAt: '',
  completedAt: ''
});

const userEmployeeNo = computed(() => String(props.user?.employeeNo || props.user?.userName || ''));
const userName = computed(() => String(props.user?.empName || props.user?.userName || '当前用户'));
const dialogTitle = computed(() => ({
  loan: '借出设备', return: '归还设备', repair: '送修设备', 'complete-repair': '维修完成'
}[dialog.value || 'loan']));
const historyTitle = computed(() => historyDrawer.value === 'loans' ? '设备租借记录' : '设备维修记录');
const historyPageConfig = computed<PaginationModel>(() => ({
  total: historyPage.total,
  currentPage: historyPage.currentPage,
  pageSize: historyPage.pageSize
}));
const dialogOpen = computed({
  get: () => dialog.value !== null,
  set: (value: boolean) => {
    if (!value) closeDialog();
  }
});
const historyOpen = computed({
  get: () => historyDrawer.value !== null,
  set: (value: boolean) => {
    if (!value) historyDrawer.value = null;
  }
});

function formatNow() {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function stateLabel(state: string) {
  return {AVAILABLE: '空闲', LOANED: '租借中', REPAIRING: '维修中'}[state] || state;
}

function stateType(state: string) {
  return ({AVAILABLE: 'success', LOANED: 'warning', REPAIRING: 'danger'} as Record<string, 'success' | 'warning' | 'danger'>)[state] || 'info';
}

function errorText(error: unknown, fallback: string) {
  if (error instanceof EquipmentApiError && error.status === 409) return '设备状态已变化，请刷新后重试';
  return error instanceof Error ? error.message : fallback;
}

async function loadDevices() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const page = await listDevices(apiContext.value, filters);
    devices.value = page.rows;
  } catch (error) {
    devices.value = [];
    errorMessage.value = errorText(error, '设备列表加载失败');
  } finally {
    loading.value = false;
  }
}

function resetForm() {
  Object.assign(form, {
    borrowerVisitCard: '', borrowerName: '', borrowerPhone: '', lentAt: '', lenderEmployeeNo: userEmployeeNo.value,
    returnedAt: '', receiverEmployeeNo: userEmployeeNo.value, sentAt: '', completedAt: ''
  });
  formError.value = '';
}

function openAction(kind: Exclude<DialogKind, null>, device: EquipmentDevice) {
  selectedDevice.value = device;
  resetForm();
  if (kind === 'loan') form.lentAt = formatNow();
  if (kind === 'return') form.returnedAt = formatNow();
  if (kind === 'repair') form.sentAt = formatNow();
  if (kind === 'complete-repair') form.completedAt = formatNow();
  dialog.value = kind;
}

function closeDialog(force = false) {
  if (saving.value && !force) return;
  dialog.value = null;
  selectedDevice.value = null;
  formError.value = '';
}

function cancelDialog() {
  closeDialog();
}

async function searchBorrower() {
  if (!form.borrowerVisitCard.trim()) return;
  borrowerLoading.value = true;
  formError.value = '';
  try {
    const borrower = await lookupBorrower(apiContext.value, form.borrowerVisitCard.trim());
    Object.assign(form, {borrowerName: borrower.name, borrowerPhone: borrower.phoneNumber});
  } catch (error) {
    formError.value = errorText(error, 'MPI 租借人查询失败，可手工填写后继续');
  } finally {
    borrowerLoading.value = false;
  }
}

async function saveAction() {
  if (saving.value || !selectedDevice.value || !dialog.value) return;
  if (dialog.value === 'loan' && (!form.borrowerName.trim() || !form.lenderEmployeeNo.trim())) {
    formError.value = '请填写租借人和借出护士';
    return;
  }
  if (dialog.value === 'return' && !form.receiverEmployeeNo.trim()) {
    formError.value = '请填写归还接收人';
    return;
  }
  saving.value = true;
  formError.value = '';
  try {
    const device = selectedDevice.value;
    if (dialog.value === 'loan') {
      await createLoan(apiContext.value, device.id, {
        borrowerName: form.borrowerName,
        borrowerPhone: form.borrowerPhone,
        lentAt: form.lentAt,
        lenderEmployeeNo: form.lenderEmployeeNo,
        deviceVersion: device.version
      });
      ElMessage.success('设备已借出');
    } else if (dialog.value === 'return' && device.activeLoan) {
      await returnLoan(apiContext.value, device.id, device.activeLoan.id, {
        returnedAt: form.returnedAt,
        receiverEmployeeNo: form.receiverEmployeeNo,
        version: device.activeLoan.version,
        deviceVersion: device.version
      });
      ElMessage.success('设备已归还');
    } else if (dialog.value === 'repair') {
      await createRepair(apiContext.value, device.id, {sentAt: form.sentAt, deviceVersion: device.version});
      ElMessage.success('设备已送修');
    } else if (dialog.value === 'complete-repair' && device.activeRepair) {
      await completeRepair(apiContext.value, device.id, device.activeRepair.id, {
        completedAt: form.completedAt,
        version: device.activeRepair.version,
        deviceVersion: device.version
      });
      ElMessage.success('维修已完成');
    }
    closeDialog(true);
    await loadDevices();
  } catch (error) {
    formError.value = errorText(error, '设备操作失败');
  } finally {
    saving.value = false;
  }
}

async function loadHistory() {
  if (!historyDrawer.value) return;
  historyLoading.value = true;
  historyError.value = '';
  try {
    if (historyDrawer.value === 'loans') {
      const page = await listLoans(apiContext.value, {
        startDate: historyDateRange.value[0], endDate: historyDateRange.value[1], loanState: loanState.value,
        pageNum: historyPage.currentPage, pageSize: historyPage.pageSize
      });
      loanRows.value = page.rows;
      historyPage.total = page.total;
    } else {
      const page = await listRepairs(apiContext.value, {
        repairState: repairState.value, pageNum: historyPage.currentPage, pageSize: historyPage.pageSize
      });
      repairRows.value = page.rows;
      historyPage.total = page.total;
    }
  } catch (error) {
    historyError.value = errorText(error, '历史记录加载失败');
  } finally {
    historyLoading.value = false;
  }
}

function openHistory(kind: Exclude<HistoryKind, null>) {
  historyDrawer.value = kind;
  historyPage.currentPage = 1;
  historyPage.total = 0;
  void loadHistory();
}

function updateHistoryPage(value: PaginationModel) {
  historyPage.currentPage = value.currentPage ?? value.pageNum ?? 1;
  historyPage.pageSize = value.pageSize;
  void loadHistory();
}

function resetHistoryFilters() {
  historyDateRange.value = ['', ''];
  loanState.value = '';
  repairState.value = '';
  historyPage.currentPage = 1;
  void loadHistory();
}

watch(() => props.projectId, () => {
  devices.value = [];
  void loadDevices();
});

onMounted(() => {
  void loadDevices();
});
</script>

<template>
  <section class="equipment-page">
    <section class="equipment-toolbar" aria-label="设备筛选">
      <ElInput v-model="filters.deviceTypeCode" clearable placeholder="设备类型编码" @keyup.enter="loadDevices" />
      <ElSelect v-model="filters.deviceState" clearable placeholder="设备状态">
        <ElOption v-for="option in deviceStateOptions" :key="option.value || 'all'" v-bind="option" />
      </ElSelect>
      <ElButton type="primary" @click="loadDevices">查询</ElButton>
      <ElButton @click="filters.deviceTypeCode = ''; filters.deviceState = ''; loadDevices()">重置</ElButton>
      <ElButton @click="openHistory('loans')">租借记录</ElButton>
      <ElButton @click="openHistory('repairs')">维修记录</ElButton>
      <ElButton :loading="loading" @click="loadDevices">刷新</ElButton>
    </section>

    <ElAlert v-if="errorMessage" class="equipment-alert" type="error" :closable="false" :title="errorMessage" />
    <div v-if="loading" class="equipment-loading" role="status">正在加载设备</div>
    <div v-else-if="devices.length === 0" class="equipment-empty">暂无设备</div>
    <section v-else class="equipment-grid" aria-label="设备列表">
      <ElCard v-for="device in devices" :key="device.id" class="equipment-card" :class="`state-${device.deviceState.toLowerCase()}`" shadow="never">
        <template #header>
          <div class="equipment-card-heading">
            <strong>{{ device.deviceTypeName || device.deviceTypeCode }}-{{ device.deviceNumber }}</strong>
            <ElTag size="small" :type="stateType(device.deviceState)">{{ stateLabel(device.deviceState) }}</ElTag>
          </div>
        </template>
        <div v-if="device.deviceState === 'LOANED' && device.activeLoan" class="equipment-card-detail">
          <div>租借人：{{ device.activeLoan.borrowerName }}</div>
          <div>联系方式：{{ device.activeLoan.borrowerPhone || '未填写' }}</div>
          <div>借出时间：{{ device.activeLoan.lentAt }}</div>
        </div>
        <div v-else-if="device.deviceState === 'REPAIRING' && device.activeRepair" class="equipment-card-detail">
          <div>送修人：{{ device.activeRepair.senderName }}</div>
          <div>送修时间：{{ device.activeRepair.sentAt }}</div>
        </div>
        <div v-else class="equipment-card-available">设备当前可用</div>
        <div class="equipment-card-actions">
          <ElButton v-if="device.deviceState === 'AVAILABLE'" size="small" type="primary" @click="openAction('loan', device)">借出</ElButton>
          <ElButton v-if="device.deviceState === 'AVAILABLE'" size="small" type="warning" @click="openAction('repair', device)">送修</ElButton>
          <ElButton v-if="device.deviceState === 'LOANED'" size="small" type="primary" @click="openAction('return', device)">归还</ElButton>
          <ElButton v-if="device.deviceState === 'REPAIRING'" size="small" type="success" @click="openAction('complete-repair', device)">维修完成</ElButton>
        </div>
      </ElCard>
    </section>
  </section>

  <EmisDialog v-model="dialogOpen" :title="dialogTitle" width="440px" :close-on-click-modal="false">
    <ElAlert v-if="formError" class="equipment-form-error" type="error" :closable="false" :title="formError" />
    <ElForm label-position="top" class="equipment-form">
      <template v-if="dialog === 'loan'">
        <ElFormItem label="租借人">
          <div class="equipment-inline-field"><ElInput v-model="form.borrowerName" placeholder="姓名或就诊卡" /><ElButton :loading="borrowerLoading" @click="searchBorrower">MPI 查询</ElButton></div>
        </ElFormItem>
        <ElFormItem label="联系方式"><ElInput v-model="form.borrowerPhone" /></ElFormItem>
        <ElFormItem label="借出时间"><ElDatePicker v-model="form.lentAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" style="width: 100%" /></ElFormItem>
        <ElFormItem label="借出护士"><ElInput v-model="form.lenderEmployeeNo" placeholder="当前项目人员工号" /></ElFormItem>
      </template>
      <template v-else-if="dialog === 'return'">
        <ElFormItem label="归还时间"><ElDatePicker v-model="form.returnedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" style="width: 100%" /></ElFormItem>
        <ElFormItem label="接收人"><ElInput v-model="form.receiverEmployeeNo" placeholder="当前项目人员工号" /></ElFormItem>
      </template>
      <template v-else-if="dialog === 'repair'">
        <ElFormItem label="送修时间"><ElDatePicker v-model="form.sentAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" style="width: 100%" /></ElFormItem>
        <p class="equipment-form-note">送修人由当前登录用户记录。</p>
      </template>
      <template v-else>
        <ElFormItem label="维修完成时间"><ElDatePicker v-model="form.completedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" style="width: 100%" /></ElFormItem>
        <p class="equipment-form-note">确认人由当前登录用户记录。</p>
      </template>
    </ElForm>
    <template #footer><ElButton @click="cancelDialog">取消</ElButton><ElButton type="primary" :loading="saving" @click="saveAction">提交</ElButton></template>
  </EmisDialog>

  <EmisDrawer v-model="historyOpen" :title="historyTitle" size="760px">
    <div class="history-toolbar">
      <template v-if="historyDrawer === 'loans'">
        <ElDatePicker v-model="historyDateRange" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" />
        <ElSelect v-model="loanState" clearable placeholder="租借状态"><ElOption label="全部" value="" /><ElOption label="租借中" value="BORROWED" /><ElOption label="已归还" value="RETURNED" /></ElSelect>
      </template>
      <ElSelect v-else v-model="repairState" clearable placeholder="维修状态"><ElOption label="全部" value="" /><ElOption label="维修中" value="IN_PROGRESS" /><ElOption label="已完成" value="COMPLETED" /></ElSelect>
      <ElButton type="primary" @click="historyPage.currentPage = 1; loadHistory()">查询</ElButton>
      <ElButton @click="resetHistoryFilters">重置</ElButton>
    </div>
    <ElAlert v-if="historyError" class="equipment-alert" type="error" :closable="false" :title="historyError" />
    <ElTable v-if="historyDrawer === 'loans'" v-loading="historyLoading" :data="loanRows" border stripe empty-text="暂无租借记录">
      <ElTableColumn prop="deviceTypeName" label="设备类型" min-width="110" /><ElTableColumn prop="deviceNumber" label="设备编号" width="100" /><ElTableColumn prop="borrowerName" label="租借人" width="100" /><ElTableColumn prop="borrowerPhone" label="联系方式" width="120" /><ElTableColumn prop="lentAt" label="借出时间" min-width="150" /><ElTableColumn prop="returnedAt" label="归还时间" min-width="150" /><ElTableColumn prop="loanState" label="状态" width="90" />
    </ElTable>
    <ElTable v-else v-loading="historyLoading" :data="repairRows" border stripe empty-text="暂无维修记录">
      <ElTableColumn prop="deviceTypeName" label="设备类型" min-width="110" /><ElTableColumn prop="deviceNumber" label="设备编号" width="100" /><ElTableColumn prop="senderName" label="送修人" width="100" /><ElTableColumn prop="sentAt" label="送修时间" min-width="150" /><ElTableColumn prop="completedAt" label="完成时间" min-width="150" /><ElTableColumn prop="repairState" label="状态" width="100" />
    </ElTable>
    <footer class="history-footer"><Pagination :model-value="historyPageConfig" :hide-when-empty="false" @update:model-value="updateHistoryPage" /></footer>
  </EmisDrawer>
</template>

<style scoped>
.equipment-page { display: flex; min-height: 100%; flex-direction: column; background: #f8fafc; color: #172033; }
.equipment-toolbar, .equipment-card-heading, .equipment-card-actions, .history-toolbar, .equipment-inline-field { display: flex; align-items: center; gap: 8px; }
.equipment-toolbar { flex-wrap: wrap; padding: 12px 22px; background: #fff; border-bottom: 1px solid #e2e8f0; }
.equipment-toolbar :deep(.el-input), .equipment-toolbar :deep(.el-select), .history-toolbar :deep(.el-select) { width: 180px; }
.equipment-toolbar :deep(.el-date-editor), .history-toolbar :deep(.el-date-editor) { width: 250px; }
.equipment-alert { margin: 12px 22px 0; }
.equipment-loading, .equipment-empty { display: grid; min-height: 260px; place-items: center; color: #64748b; }
.equipment-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; padding: 18px 22px; align-content: start; }
.equipment-card { border-top: 3px solid #94a3b8; }
.equipment-card.state-loaned { border-top-color: #f59e0b; background: #fffbeb; }
.equipment-card.state-repairing { border-top-color: #ef4444; background: #fef2f2; }
.equipment-card :deep(.el-card__header) { padding: 11px 14px; }
.equipment-card :deep(.el-card__body) { min-height: 134px; padding: 13px 14px; }
.equipment-card-heading { justify-content: space-between; gap: 8px; }
.equipment-card-heading strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.equipment-card-detail { min-height: 78px; color: #475569; font-size: 13px; line-height: 26px; }
.equipment-card-available { min-height: 78px; display: grid; place-items: center; color: #15803d; font-size: 13px; }
.equipment-card-actions { justify-content: flex-end; }
.equipment-form-error { margin-bottom: 14px; }
.equipment-form { padding: 2px 2px 4px; }
.equipment-inline-field :deep(.el-input) { flex: 1; }
.equipment-form-note { margin: -6px 0 12px; color: #64748b; font-size: 12px; }
.history-toolbar { flex-wrap: wrap; margin-bottom: 14px; }
.history-footer { display: flex; justify-content: flex-end; padding-top: 14px; }

@media (max-width: 760px) {
  .equipment-toolbar, .equipment-grid { padding-left: 16px; padding-right: 16px; }
  .equipment-toolbar :deep(.el-input), .equipment-toolbar :deep(.el-select) { width: min(100%, 240px); }
  .equipment-grid { grid-template-columns: 1fr; }
}
</style>
