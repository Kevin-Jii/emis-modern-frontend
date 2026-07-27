<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import type {BusinessApplicationProps} from '@emis/runtime-contract';
import {
  ElAlert, ElButton, ElDatePicker, ElEmpty, ElForm, ElFormItem, ElInput, ElInputNumber,
  ElLoading, ElMessage, ElMessageBox, ElOption, ElPagination, ElRadioButton, ElRadioGroup, ElSelect,
  ElSkeleton, ElTable, ElTableColumn, ElTag
} from 'element-plus';
import {Delete, Download, Edit, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {
  EmisDialog,
  WorkstationPatientList,
  type WorkstationPatient
} from '@emis/ui-vue';
import {
  createDoctorOrder, deleteDoctorOrder, getDoctorDictionaries, listDoctorPatients, listDoctorRecords, transitionDoctorRecord,
  updateDoctorOrder, type DoctorListQuery, type DoctorPatient, type DoctorPermissionSet,
  type DoctorDictionaryItem, type DoctorRecord, type DoctorRecordInput, type DoctorWorkstationApiContext
} from './doctor-workstation-api';
import {doctorWorkstationPageContracts, type DoctorWorkstationPageContract} from '@emis/runtime-contract';

type Props = BusinessApplicationProps;
type DisplayRow = DoctorRecord & Record<string, unknown>;

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const vLoading = ElLoading.directive;
const context = computed<DoctorWorkstationApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken
}));
const currentPage = computed<DoctorWorkstationPageContract>(() => {
  const path = route.path.replace(/\/+$/, '') || '/';
  return doctorWorkstationPageContracts.find(page => (
    page.routePath === path || `/${page.componentPath}` === path
    || `/src/${page.componentPath}` === path || `/${page.legacyRouteName}` === path
  )) || doctorWorkstationPageContracts[0];
});

const localDate = (date: Date) => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};
const today = () => localDate(new Date());
const weekAgo = () => {
  const date = new Date();
  date.setDate(date.getDate() - 6);
  return localDate(date);
};
const nowText = () => {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 19).replace('T', ' ');
};

const patients = ref<DoctorPatient[]>([]);
const rows = ref<DisplayRow[]>([]);
const total = ref(0);
const selectedEmgSeq = ref<number>();
const patientSearch = ref('');
const loadingPatients = ref(false);
const loadingRows = ref(false);
const initialLoading = ref(true);
const errorMessage = ref('');
const permissions = ref<DoctorPermissionSet>({query: false, create: false, update: false, delete: false, export: false});
const filters = reactive({condition: '', dateRange: [weekAgo(), today()] as [string, string], state: '', pageNum: 1, pageSize: 20});

const orderDialogVisible = ref(false);
const orderSaving = ref(false);
const orderMode = ref<'create' | 'edit'>('create');
const editingOrder = ref<DisplayRow>();
const orderForm = reactive({
  orderName: '', orderFlag: '5', yzlx: '0', ypgg: '', drugQuan: 1, zxdw: '',
  frequName: '', supplyCode: '', supplyName: '', tianshu: 1, startTime: nowText(), yizhums: '', physicianInstruction: ''
});
const supplyDictionaryCode = 'KSYZ_GYFS';
const supplyOptions = ref<Array<{value: string; label: string}>>([]);
const supplyLoading = ref(false);
const supplyDictionaryError = ref('');
const supplySelectionError = ref('');
const supplyFieldError = computed(() => supplyDictionaryError.value || supplySelectionError.value);
const supplySelectDisabled = computed(() => (
  supplyLoading.value || Boolean(supplyDictionaryError.value) || !supplyOptions.value.length
));
let supplyDictionaryRequestId = 0;

const actionDialogVisible = ref(false);
const actionSaving = ref(false);
const actionKind = ref<'stop' | 'revoke' | 'cancel'>('stop');
const actionTargets = ref<DisplayRow[]>([]);
const actionForm = reactive({reason: '', stopTime: nowText()});
const selectedRevocations = ref<DisplayRow[]>([]);

const selectedPatient = computed(() => patients.value.find(patient => Number(patient.emgSeq) === selectedEmgSeq.value));
const isOrderPage = computed(() => currentPage.value.key === 'doctor-orders');
const isRevocationPage = computed(() => currentPage.value.key === 'doctor-order-revocations');
const isChargePage = computed(() => currentPage.value.key === 'doctor-fee-cancellations');
const actionDialogTitle = computed(() => ({stop: '停止医嘱', revoke: '撤销医嘱', cancel: '撤销费用'}[actionKind.value]));
const stateOptions = computed(() => isChargePage.value
  ? [['PENDING', '待处理'], ['ACTIVE', '进行中'], ['CHARGED', '已收费'], ['CANCELLED', '已撤销']]
  : [['PENDING', '待处理'], ['ACTIVE', '进行中'], ['SPLIT', '已拆分'], ['EXECUTED', '已执行'], ['STOPPED', '已停止'], ['CANCELLED', '已撤销']]
);

const workstationAreas = ['290', '291', '292'] as const;

function listQuery(): DoctorListQuery {
  return {
    condition: filters.condition.trim(), emgSeq: selectedEmgSeq.value,
    startDate: filters.dateRange?.[0] || '', endDate: filters.dateRange?.[1] || '', state: filters.state,
    pageNum: filters.pageNum, pageSize: filters.pageSize
  };
}

async function loadPatients() {
  if (!props.projectId) return;
  loadingPatients.value = true;
  try {
    const pageSize = 100;
    const result = await listDoctorPatients(context.value, currentPage.value.permissionModule, {pageNum: 1, pageSize});
    const patientRows = [...result.rows];
    let pageNum = 2;
    while (patientRows.length < result.total && pageNum <= 100) {
      const next = await listDoctorPatients(context.value, currentPage.value.permissionModule, {pageNum, pageSize});
      patientRows.push(...next.rows);
      permissions.value = next.permissions;
      if (!next.rows.length) break;
      pageNum += 1;
    }
    patients.value = patientRows;
    permissions.value = result.permissions;
    const stillExists = selectedEmgSeq.value !== undefined
      && patients.value.some(patient => Number(patient.emgSeq) === selectedEmgSeq.value);
    if (!stillExists) {
      const firstPatient = workstationAreas
        .map(area => patients.value.find(patient => patientArea(patient) === area))
        .find(Boolean);
      selectedEmgSeq.value = firstPatient?.emgSeq ? Number(firstPatient.emgSeq) : undefined;
    }
  } catch (error) {
    patients.value = [];
    selectedEmgSeq.value = undefined;
    errorMessage.value = error instanceof Error ? error.message : '在床患者查询失败';
  } finally {
    loadingPatients.value = false;
  }
}

async function loadRows() {
  if (!props.projectId) {
    errorMessage.value = '缺少项目上下文';
    initialLoading.value = false;
    return;
  }
  if (!selectedEmgSeq.value) {
    rows.value = [];
    total.value = 0;
    initialLoading.value = false;
    return;
  }
  loadingRows.value = true;
  errorMessage.value = '';
  try {
    const result = await listDoctorRecords(
      context.value, currentPage.value.permissionModule, currentPage.value.resource, listQuery()
    );
    rows.value = result.rows.map(flattenRecord);
    total.value = result.total;
    permissions.value = result.permissions;
    selectedRevocations.value = [];
  } catch (error) {
    rows.value = [];
    total.value = 0;
    errorMessage.value = error instanceof Error ? error.message : `${currentPage.value.title}查询失败`;
  } finally {
    loadingRows.value = false;
    initialLoading.value = false;
  }
}

async function loadPage() {
  initialLoading.value = true;
  await loadPatients();
  await loadRows();
}

function normalizeSupplyOptions(items: DoctorDictionaryItem[] | undefined) {
  const seen = new Set<string>();
  return (Array.isArray(items) ? items : []).flatMap(item => {
    const value = text(item.infocode ?? item.value).trim();
    const label = text(item.info ?? item.label ?? value).trim();
    if (!value || !label || seen.has(value)) return [];
    seen.add(value);
    return [{value, label}];
  });
}

function hydrateSupplySelection(row: DisplayRow) {
  const savedCode = text(row.supplyCode).trim();
  const savedName = text(row.supplyName).trim();
  const option = savedCode
    ? supplyOptions.value.find(item => item.value === savedCode)
    : supplyOptions.value.find(item => item.label === savedName);
  if (option) {
    orderForm.supplyCode = option.value;
    orderForm.supplyName = option.label;
    supplySelectionError.value = '';
    return;
  }
  orderForm.supplyCode = '';
  orderForm.supplyName = '';
  supplySelectionError.value = savedCode || savedName
    ? `原给药方式“${savedName || savedCode}”不在字典 ${supplyDictionaryCode} 中，请重新选择`
    : '';
}

async function loadSupplyDictionary() {
  const requestId = ++supplyDictionaryRequestId;
  supplyLoading.value = true;
  supplyDictionaryError.value = '';
  supplyOptions.value = [];
  try {
    const groups = await getDoctorDictionaries(context.value, [supplyDictionaryCode]);
    if (requestId !== supplyDictionaryRequestId) return;
    supplyOptions.value = normalizeSupplyOptions(groups[supplyDictionaryCode]);
    if (!supplyOptions.value.length) {
      supplyDictionaryError.value = `项目字典 ${supplyDictionaryCode} 未配置有效数据`;
      return;
    }
    if (orderDialogVisible.value && orderMode.value === 'edit' && editingOrder.value) {
      hydrateSupplySelection(editingOrder.value);
    }
  } catch (error) {
    if (requestId !== supplyDictionaryRequestId) return;
    supplyDictionaryError.value = error instanceof Error
      ? `给药方式字典加载失败：${error.message}`
      : '给药方式字典加载失败';
  } finally {
    if (requestId === supplyDictionaryRequestId) supplyLoading.value = false;
  }
}

function changeSupplyCode(value: string) {
  const option = supplyOptions.value.find(item => item.value === value);
  orderForm.supplyName = option?.label || '';
  supplySelectionError.value = option ? '' : `请选择字典 ${supplyDictionaryCode} 中的给药方式`;
}

function flattenRecord(record: DoctorRecord): DisplayRow {
  return {...record, ...record.fields};
}

function selectPatient(patient: WorkstationPatient) {
  selectedEmgSeq.value = Number(patient.emgSeq);
  filters.pageNum = 1;
  void loadRows();
}

function submitFilters() {
  filters.pageNum = 1;
  void loadRows();
}

function resetFilters() {
  filters.condition = '';
  filters.dateRange = [weekAgo(), today()];
  filters.state = '';
  filters.pageNum = 1;
  void loadRows();
}

function openCreateOrder() {
  const patient = selectedPatient.value;
  if (!patient?.emgSeq) {
    ElMessage.warning('请先选择患者');
    return;
  }
  const href = router.resolve({
    path: '/doctor/order-entry',
    query: {
      ...route.query,
      emgSeq: String(patient.emgSeq),
      patientId: patient.patientId === undefined ? undefined : String(patient.patientId),
      patientName: patient.cstNam || undefined,
      vstCad: patient.vstCad || undefined,
      returnTo: route.path
    }
  }).href;
  window.open(href, '_blank', 'noopener,noreferrer');
}

function openEditOrder(source: unknown) {
  const row = source as DisplayRow;
  orderMode.value = 'edit';
  editingOrder.value = row;
  Object.assign(orderForm, {
    orderName: text(row.orderName), orderFlag: text(row.orderFlag || '5'), yzlx: text(row.yzlx || '0'),
    ypgg: text(row.ypgg), drugQuan: numeric(row.drugQuan, 1), zxdw: text(row.zxdw),
    frequName: text(row.frequName), supplyCode: '', supplyName: '', tianshu: numeric(row.tianshu, 1),
    startTime: text(row.startTime || row.occurredAt || nowText()), yizhums: text(row.yizhums),
    physicianInstruction: text(row.physicianInstruction)
  });
  supplySelectionError.value = '';
  orderDialogVisible.value = true;
  if (supplyOptions.value.length) hydrateSupplySelection(row);
  else if (!supplyLoading.value) void loadSupplyDictionary();
}

function orderInput(): DoctorRecordInput {
  const patient = selectedPatient.value;
  const editing = editingOrder.value;
  return {
    emgSeq: editing?.emgSeq || (patient?.emgSeq ? Number(patient.emgSeq) : undefined),
    patientId: editing?.patientId || (patient?.patientId ? Number(patient.patientId) : undefined),
    vstCad: editing?.vstCad || text(patient?.vstCad),
    patientName: editing?.patientName || text(patient?.cstNam),
    occurredAt: editing?.occurredAt || nowText(),
    version: editing?.version,
    fields: {
      orderName: orderForm.orderName.trim(), orderFlag: orderForm.orderFlag, yzlx: orderForm.yzlx,
      ypgg: orderForm.ypgg.trim(), drugQuan: orderForm.drugQuan, zxdw: orderForm.zxdw.trim(),
      frequName: orderForm.frequName.trim(), supplyCode: orderForm.supplyCode,
      supplyName: orderForm.supplyName.trim(), tianshu: orderForm.tianshu,
      startTime: orderForm.startTime, yizhums: orderForm.yizhums.trim(),
      physicianInstruction: orderForm.physicianInstruction.trim()
    }
  };
}

async function saveOrder() {
  if (!orderForm.orderName.trim()) {
    ElMessage.warning('请填写医嘱名称');
    return;
  }
  if (!orderForm.startTime) {
    ElMessage.warning('请选择开始时间');
    return;
  }
  if (supplyLoading.value) {
    ElMessage.warning('给药方式字典正在加载，请稍后保存');
    return;
  }
  if (supplyDictionaryError.value || !supplyOptions.value.length) {
    ElMessage.error(supplyDictionaryError.value || `项目字典 ${supplyDictionaryCode} 未配置有效数据`);
    return;
  }
  if (supplySelectionError.value) {
    ElMessage.warning(supplySelectionError.value);
    return;
  }
  if (orderForm.supplyCode) {
    const option = supplyOptions.value.find(item => item.value === orderForm.supplyCode);
    if (!option) {
      supplySelectionError.value = `请选择字典 ${supplyDictionaryCode} 中的给药方式`;
      ElMessage.warning(supplySelectionError.value);
      return;
    }
    orderForm.supplyName = option.label;
  } else {
    orderForm.supplyName = '';
  }
  orderSaving.value = true;
  try {
    if (orderMode.value === 'edit' && editingOrder.value) {
      await updateDoctorOrder(context.value, editingOrder.value.recordId, orderInput());
      ElMessage.success('医嘱保存成功');
    } else {
      await createDoctorOrder(context.value, orderInput());
      ElMessage.success('医嘱开立成功');
    }
    orderDialogVisible.value = false;
    await loadRows();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '医嘱保存失败');
  } finally {
    orderSaving.value = false;
  }
}

async function removeOrder(source: unknown) {
  const row = source as DisplayRow;
  try {
    await ElMessageBox.confirm(`确认删除医嘱“${text(row.orderName)}”吗？`, '删除医嘱', {
      type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消'
    });
    await deleteDoctorOrder(context.value, row.recordId, row.version);
    ElMessage.success('医嘱删除成功');
    await loadRows();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(error instanceof Error ? error.message : '医嘱删除失败');
  }
}

function openAction(kind: 'stop' | 'revoke' | 'cancel', sources: unknown[]) {
  const targets = sources as DisplayRow[];
  if (!targets.length) {
    ElMessage.warning('请选择需要操作的记录');
    return;
  }
  actionKind.value = kind;
  actionTargets.value = targets;
  actionForm.reason = '';
  actionForm.stopTime = nowText();
  actionDialogVisible.value = true;
}

async function submitAction() {
  if (!actionForm.reason.trim()) {
    ElMessage.warning(`请填写${actionKind.value === 'stop' ? '停止' : '撤销'}原因`);
    return;
  }
  actionSaving.value = true;
  let completed = 0;
  try {
    for (const row of actionTargets.value) {
      const fields = actionKind.value === 'stop'
        ? {stopReason: actionForm.reason.trim(), stopTime: actionForm.stopTime}
        : actionKind.value === 'revoke'
          ? {revokeReason: actionForm.reason.trim()}
          : {cancelReason: actionForm.reason.trim()};
      await transitionDoctorRecord(
        context.value, currentPage.value.permissionModule, currentPage.value.resource,
        row.recordId, actionKind.value, row.version, fields
      );
      completed += 1;
    }
    ElMessage.success(actionTargets.value.length > 1 ? `已完成 ${completed} 条记录` : `${actionDialogTitle.value}成功`);
    actionDialogVisible.value = false;
    await loadRows();
  } catch (error) {
    const prefix = completed ? `已完成 ${completed} 条，` : '';
    ElMessage.error(`${prefix}${error instanceof Error ? error.message : `${actionDialogTitle.value}失败`}`);
    await loadRows();
  } finally {
    actionSaving.value = false;
  }
}

function handleRevocationSelection(value: DisplayRow[]) {
  selectedRevocations.value = value;
}

function selectableForRevocation(source: unknown) {
  return canRevoke(source);
}

function canEdit(source: unknown) { const row = source as DisplayRow; return permissions.value.update && ['PENDING', 'ACTIVE'].includes(row.state); }
function canDelete(source: unknown) { const row = source as DisplayRow; return permissions.value.delete && ['PENDING', 'ACTIVE'].includes(row.state); }
function canStop(source: unknown) { const row = source as DisplayRow; return permissions.value.update && ['PENDING', 'ACTIVE', 'SPLIT'].includes(row.state); }
function canRevoke(source: unknown) { const row = source as DisplayRow; return permissions.value.update && ['PENDING', 'ACTIVE', 'SPLIT'].includes(row.state); }
function canCancelCharge(source: unknown) {
  const row = source as DisplayRow;
  return permissions.value.update && ['PENDING', 'ACTIVE', 'CHARGED'].includes(row.state)
    && numeric(row.fypb) <= 0 && numeric(row.sfbz) <= 0;
}

function exportCsv() {
  if (!rows.value.length) {
    ElMessage.warning('当前没有可导出的数据');
    return;
  }
  const columns = isChargePage.value
    ? [['businessNo', '费用编号'], ['xmmc', '项目名称'], ['fymc', '费用名称'], ['sl', '数量'], ['dw', '单位'], ['dj', '单价'], ['jine', '金额'], ['state', '状态']]
    : [['businessNo', '医嘱编号'], ['orderName', '医嘱名称'], ['ypgg', '规格'], ['drugQuan', '剂量'], ['zxdw', '单位'], ['frequName', '频次'], ['supplyName', '给药方式'], ['state', '状态']];
  const quote = (value: unknown) => `"${text(value).replace(/"/g, '""')}"`;
  const csv = [columns.map(column => column[1]), ...rows.value.map(row => columns.map(column => column[0] === 'state' ? stateLabel(row.state) : row[column[0]]))]
    .map(line => line.map(quote).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${currentPage.value.title}-${today()}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function patientBed(patient: DoctorPatient) {
  return text(patient.bedNum || patient.bedNumber || patient.lqBedNam || patient.lgBedNam || patient.fssBedNam || patient.frlgBedNam || patient.cyBed || '未分床');
}
function patientArea(patient: DoctorPatient) {
  const explicit = text(patient.bedPlace || patient.type);
  if (explicit === '290' || explicit === '291' || explicit === '292') return explicit;
  const bed = text(patient.bedNum || patient.bedNumber);
  const prefix = bed.match(/(?:^|[-_])(290|291|292)(?:[-_]|$)/)?.[1];
  if (prefix === '290' || prefix === '291' || prefix === '292') return prefix;
  if (patient.lqBedNam) return '291';
  if (patient.fssBedNam || patient.frlgBedNam) return '292';
  if (patient.lgBedNam) return '290';
  return '290';
}
function text(value: unknown) { return value === undefined || value === null ? '' : String(value); }
function numeric(value: unknown, fallback = 0) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback; }
function orderCategory(value: unknown) {
  return ({'1': '西药', '2': '成药', '4': '中药', '5': '医疗收费', '6': '检查', '7': '检验', '8': '文本'} as Record<string, string>)[text(value)] || text(value) || '-';
}
function orderType(value: unknown) { return text(value) === '1' ? '长期' : '临时'; }
function stateLabel(state: string) {
  return ({
    ACTIVE: '进行中', PENDING: '待处理', EXECUTED: '已执行', SPLIT: '已拆分', STOPPED: '已停止',
    CHARGED: '已收费', VERIFIED: '已核对', COMPLETED: '已完成', CANCELLED: '已撤销'
  } as Record<string, string>)[state] || state;
}
function stateTagType(state: string) {
  if (['EXECUTED', 'COMPLETED', 'VERIFIED'].includes(state)) return 'success';
  if (['CANCELLED', 'STOPPED'].includes(state)) return 'danger';
  if (['PENDING', 'CHARGED'].includes(state)) return 'warning';
  return 'info';
}
function money(value: unknown) { const number = Number(value); return Number.isFinite(number) ? number.toFixed(2) : '-'; }

watch(() => [props.projectId, props.accessToken, currentPage.value.key], () => {
  filters.pageNum = 1;
  filters.state = '';
  void loadPage();
});
watch(() => [props.projectId, props.accessToken], () => void loadSupplyDictionary());
onMounted(() => {
  void loadPage();
  void loadSupplyDictionary();
});
</script>

<template>
  <section class="doctor-page" :aria-busy="initialLoading || loadingRows">
    <WorkstationPatientList
      v-model:search="patientSearch"
      :patients="patients"
      :selected-emg-seq="selectedEmgSeq"
      :loading="loadingPatients"
      @patient-selected="selectPatient"
      @refresh="loadPage"
    />

    <main class="clinical-pane">
      <header class="clinical-header">
        <div class="clinical-title">
          <div>
            <h1>{{ currentPage.title }}</h1>
            <p v-if="selectedPatient">
              <strong>{{ selectedPatient.cstNam }}</strong>
              <span>{{ patientBed(selectedPatient) }}</span>
              <span>{{ selectedPatient.vstCad || '无就诊卡号' }}</span>
              <span v-if="selectedPatient.hisYsZd">{{ selectedPatient.hisYsZd }}</span>
            </p>
            <p v-else>请选择左侧患者</p>
          </div>
        </div>
        <div class="header-actions">
          <ElButton v-if="isRevocationPage && permissions.update" type="danger" plain :disabled="!selectedRevocations.length" @click="openAction('revoke', selectedRevocations)">
            撤销所选{{ selectedRevocations.length ? `（${selectedRevocations.length}）` : '' }}
          </ElButton>
          <ElButton v-if="permissions.export" :icon="Download" @click="exportCsv">导出</ElButton>
          <ElButton v-if="isOrderPage && permissions.create" type="primary" :icon="Plus" :disabled="!selectedPatient" @click="openCreateOrder">开立医嘱</ElButton>
        </div>
      </header>

      <section class="filter-bar" aria-label="查询条件">
        <ElInput v-model="filters.condition" class="filter-keyword" clearable :prefix-icon="Search" :placeholder="isChargePage ? '费用名称或编号' : '医嘱名称或编号'" @keyup.enter="submitFilters" />
        <ElDatePicker
          v-model="filters.dateRange" type="daterange" value-format="YYYY-MM-DD" unlink-panels
          range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期"
        />
        <ElSelect v-model="filters.state" class="filter-state" clearable placeholder="全部状态">
          <ElOption v-for="item in stateOptions" :key="item[0]" :label="item[1]" :value="item[0]" />
        </ElSelect>
        <ElButton type="primary" :icon="Search" @click="submitFilters">查询</ElButton>
        <ElButton :icon="Refresh" @click="resetFilters">重置</ElButton>
      </section>

      <ElAlert v-if="errorMessage" class="page-alert" type="error" :closable="false" :title="errorMessage" show-icon />

      <section v-if="initialLoading" class="loading-state" aria-label="正在加载">
        <ElSkeleton :rows="8" animated />
      </section>
      <section v-else class="table-region" v-loading="loadingRows">
        <ElTable
          v-if="rows.length" :data="rows" height="100%" border stripe row-key="recordId"
          @selection-change="handleRevocationSelection"
        >
          <ElTableColumn v-if="isRevocationPage" type="selection" width="44" :selectable="selectableForRevocation" />

          <template v-if="!isChargePage">
            <ElTableColumn prop="businessNo" label="医嘱编号" min-width="178" show-overflow-tooltip />
            <ElTableColumn label="医嘱内容" min-width="210" show-overflow-tooltip>
              <template #default="{row}">
                <div class="order-name"><strong>{{ row.orderName || '-' }}</strong><span>{{ row.ypgg || '' }}</span></div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="类别" width="86"><template #default="{row}">{{ orderCategory(row.orderFlag) }}</template></ElTableColumn>
            <ElTableColumn label="类型" width="68"><template #default="{row}">{{ orderType(row.yzlx) }}</template></ElTableColumn>
            <ElTableColumn label="剂量" width="92"><template #default="{row}">{{ row.drugQuan || '-' }} {{ row.zxdw || '' }}</template></ElTableColumn>
            <ElTableColumn prop="frequName" label="频次" min-width="88" show-overflow-tooltip />
            <ElTableColumn prop="supplyName" label="给药方式" min-width="96" show-overflow-tooltip />
            <ElTableColumn prop="startTime" label="开始时间" min-width="148" />
            <ElTableColumn prop="physicianName" label="开立医生" width="90" />
            <ElTableColumn label="状态" width="86" fixed="right">
              <template #default="{row}"><ElTag size="small" effect="plain" :type="stateTagType(row.state)">{{ stateLabel(row.state) }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="操作" :width="isOrderPage ? 190 : 84" fixed="right">
              <template #default="{row}">
                <div class="row-actions">
                  <template v-if="isOrderPage">
                    <ElButton link type="primary" :icon="Edit" :disabled="!canEdit(row)" @click="openEditOrder(row)">修改</ElButton>
                    <ElButton link type="warning" :disabled="!canStop(row)" @click="openAction('stop', [row])">停止</ElButton>
                    <ElButton link type="danger" :icon="Delete" :disabled="!canDelete(row)" @click="removeOrder(row)">删除</ElButton>
                  </template>
                  <ElButton v-else link type="danger" :disabled="!canRevoke(row)" @click="openAction('revoke', [row])">撤销</ElButton>
                </div>
              </template>
            </ElTableColumn>
          </template>

          <template v-else>
            <ElTableColumn prop="businessNo" label="费用编号" min-width="158" show-overflow-tooltip />
            <ElTableColumn label="费用项目" min-width="210" show-overflow-tooltip>
              <template #default="{row}"><div class="order-name"><strong>{{ row.xmmc || row.fymc || row.chargeName || '-' }}</strong><span>{{ row.ypgg || '' }}</span></div></template>
            </ElTableColumn>
            <ElTableColumn label="分类" width="90"><template #default="{row}">{{ orderCategory(row.orderFlag) }}</template></ElTableColumn>
            <ElTableColumn label="数量" width="82"><template #default="{row}">{{ row.sl || '-' }} {{ row.dw || '' }}</template></ElTableColumn>
            <ElTableColumn label="单价" width="88"><template #default="{row}">¥ {{ money(row.dj) }}</template></ElTableColumn>
            <ElTableColumn label="金额" width="96"><template #default="{row}"><strong>¥ {{ money(row.jine || row.money) }}</strong></template></ElTableColumn>
            <ElTableColumn label="发药" width="72"><template #default="{row}">{{ numeric(row.fypb) > 0 ? '已发药' : '未发药' }}</template></ElTableColumn>
            <ElTableColumn label="收费" width="72"><template #default="{row}">{{ numeric(row.sfbz) > 0 ? '已收费' : numeric(row.sfbz) < 0 ? '已退费' : '未收费' }}</template></ElTableColumn>
            <ElTableColumn prop="occurredAt" label="业务时间" min-width="148" />
            <ElTableColumn label="状态" width="86" fixed="right">
              <template #default="{row}"><ElTag size="small" effect="plain" :type="stateTagType(row.state)">{{ stateLabel(row.state) }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="操作" width="84" fixed="right">
              <template #default="{row}"><ElButton link type="danger" :disabled="!canCancelCharge(row)" @click="openAction('cancel', [row])">撤销</ElButton></template>
            </ElTableColumn>
          </template>
        </ElTable>
        <ElEmpty v-else :image-size="72" :description="selectedPatient ? `暂无${currentPage.title}记录` : '请先选择患者'" />
      </section>

      <footer class="pagination-bar">
        <span>共 {{ total }} 条</span>
        <ElPagination
          v-model:current-page="filters.pageNum" v-model:page-size="filters.pageSize"
          :page-sizes="[10, 20, 50, 100]" :total="total" layout="sizes, prev, pager, next"
          @current-change="loadRows" @size-change="filters.pageNum = 1; loadRows()"
        />
      </footer>
    </main>

    <EmisDialog
      v-model="orderDialogVisible" :title="orderMode === 'create' ? '开立医嘱' : '修改医嘱'"
      width="min(760px, calc(100vw - 32px))" destroy-on-close append-to-body :close-on-click-modal="false"
    >
      <ElForm label-position="top" class="order-form">
        <ElFormItem label="医嘱类型" required>
          <ElRadioGroup v-model="orderForm.yzlx">
            <ElRadioButton value="0">临时医嘱</ElRadioButton>
            <ElRadioButton value="1">长期医嘱</ElRadioButton>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="医嘱分类" required>
          <ElSelect v-model="orderForm.orderFlag">
            <ElOption label="西药" value="1" /><ElOption label="成药" value="2" /><ElOption label="中药" value="4" />
            <ElOption label="医疗收费" value="5" /><ElOption label="检查" value="6" /><ElOption label="检验" value="7" /><ElOption label="文本" value="8" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="开始时间" required><ElDatePicker v-model="orderForm.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem>
        <ElFormItem label="医嘱名称" required class="span-2"><ElInput v-model="orderForm.orderName" maxlength="200" show-word-limit /></ElFormItem>
        <ElFormItem label="规格"><ElInput v-model="orderForm.ypgg" maxlength="100" /></ElFormItem>
        <ElFormItem label="单次剂量"><ElInputNumber v-model="orderForm.drugQuan" :min="0" :precision="2" controls-position="right" /></ElFormItem>
        <ElFormItem label="剂量单位"><ElInput v-model="orderForm.zxdw" maxlength="30" /></ElFormItem>
        <ElFormItem label="执行频次"><ElInput v-model="orderForm.frequName" maxlength="80" /></ElFormItem>
        <ElFormItem label="给药方式" :error="supplyFieldError">
          <div class="supply-field">
            <ElSelect
              v-model="orderForm.supplyCode" filterable :loading="supplyLoading" :disabled="supplySelectDisabled"
              placeholder="请选择给药方式" no-data-text="字典暂无数据" @change="changeSupplyCode"
            >
              <ElOption v-for="option in supplyOptions" :key="option.value" :label="option.label" :value="option.value" />
            </ElSelect>
            <ElButton v-if="supplyDictionaryError" link type="primary" @click="loadSupplyDictionary">重新加载</ElButton>
          </div>
        </ElFormItem>
        <ElFormItem label="天数"><ElInputNumber v-model="orderForm.tianshu" :min="1" :max="365" controls-position="right" /></ElFormItem>
        <ElFormItem label="医嘱说明" class="span-2"><ElInput v-model="orderForm.yizhums" type="textarea" :rows="2" maxlength="500" show-word-limit /></ElFormItem>
        <ElFormItem label="医生嘱托" class="span-2"><ElInput v-model="orderForm.physicianInstruction" type="textarea" :rows="2" maxlength="500" show-word-limit /></ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="orderDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="orderSaving" @click="saveOrder">保存</ElButton>
      </template>
    </EmisDialog>

    <EmisDialog
      v-model="actionDialogVisible" :title="actionDialogTitle" width="min(440px, calc(100vw - 32px))" destroy-on-close
      append-to-body :close-on-click-modal="false"
    >
      <ElForm label-position="top">
        <ElFormItem v-if="actionKind === 'stop'" label="停止时间" required>
          <ElDatePicker v-model="actionForm.stopTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
        </ElFormItem>
        <ElFormItem :label="actionKind === 'stop' ? '停止原因' : '撤销原因'" required>
          <ElInput v-model="actionForm.reason" type="textarea" :rows="4" maxlength="300" show-word-limit />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="actionDialogVisible = false">取消</ElButton>
        <ElButton :type="actionKind === 'stop' ? 'warning' : 'danger'" :loading="actionSaving" @click="submitAction">确认{{ actionKind === 'stop' ? '停止' : '撤销' }}</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.doctor-page {
  display: grid;
  height: calc(100vh - 168px);
  min-height: 580px;
  grid-template-columns: 252px minmax(0, 1fr);
  overflow: hidden;
  border-top: 1px solid #dcdfe6;
  background: #fff;
  color: #303133;
}

.doctor-page > :deep(.workstation-patient-list) { border-right: 1px solid #dcdfe6; background: #f7f8fa; }

.clinical-header,
.filter-bar,
.pagination-bar {
  display: flex;
  align-items: center;
}

.clinical-header h1 {
  margin: 0;
  letter-spacing: 0;
}

.clinical-pane {
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
}

.clinical-header {
  min-height: 72px;
  justify-content: space-between;
  gap: 20px;
  padding: 10px 18px;
  border-bottom: 1px solid #e4e7ed;
}

.clinical-header h1 {
  font-size: 18px;
}

.clinical-title p {
  display: flex;
  flex-wrap: wrap;
  gap: 0;
  margin: 6px 0 0;
  color: #606266;
  font-size: 12px;
}

.clinical-title p span::before {
  margin: 0 7px;
  color: #c0c4cc;
  content: '·';
}

.clinical-title p span:last-child {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-actions,
.row-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.header-actions {
  flex: none;
}

.filter-bar {
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 18px;
  border-bottom: 1px solid #e4e7ed;
  background: #fafafa;
}

.filter-keyword {
  width: 220px;
}

.filter-state {
  width: 126px;
}

.page-alert {
  margin: 10px 18px 0;
}

.loading-state {
  flex: 1;
  padding: 24px;
}

.table-region {
  min-height: 0;
  flex: 1;
  padding: 10px 18px 0;
}

.order-name {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.order-name strong,
.order-name span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-name span {
  color: #909399;
  font-size: 12px;
}

.pagination-bar {
  min-height: 54px;
  justify-content: space-between;
  padding: 8px 18px;
  color: #73767a;
  font-size: 12px;
}

.order-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 16px;
}

.order-form .span-2 {
  grid-column: span 2;
}

.supply-field {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 8px;
}

.supply-field :deep(.el-select) {
  min-width: 0;
  flex: 1;
}

.order-form :deep(.el-select),
.order-form :deep(.el-date-editor),
.order-form :deep(.el-input-number),
:deep(.el-dialog .el-date-editor) {
  width: 100%;
}

@media (max-width: 900px) {
  .doctor-page {
    display: flex;
    height: auto;
    min-height: 0;
    flex-direction: column;
    overflow: visible;
  }

  .patient-pane {
    max-height: 230px;
    border-right: 0;
    border-bottom: 1px solid #dcdfe6;
  }

  .patient-list {
    display: flex;
    min-height: 92px;
    gap: 6px;
    overflow-x: auto;
  }

  .patient-item {
    width: 210px;
    flex: 0 0 210px;
    border: 1px solid #e4e7ed;
  }

  .clinical-pane {
    min-height: 650px;
  }

  .clinical-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .header-actions {
    width: 100%;
    overflow-x: auto;
  }

  .filter-keyword,
  .filter-state,
  .filter-bar :deep(.el-date-editor) {
    width: 100%;
  }

  .order-form {
    grid-template-columns: 1fr;
  }

  .order-form .span-2 {
    grid-column: auto;
  }
}
</style>
