<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import type {AuthUser} from '@emis/shared-store';
import {
  Pagination,
  WorkstationPatientList,
  type PaginationModel,
  type WorkstationPatient
} from '@emis/ui-vue';
import {
  ElAlert, ElButton, ElDatePicker, ElDialog, ElDropdown, ElDropdownItem, ElDropdownMenu, ElForm,
  ElFormItem, ElIcon, ElInput, ElInputNumber, ElLoading, ElMessage, ElMessageBox, ElOption, ElSelect,
  ElSkeleton, ElTable, ElTableColumn
} from 'element-plus';
import {ArrowDown, Delete, Download, Edit, Plus, Refresh, Search, Tickets} from '@element-plus/icons-vue';
import {defineDocumentAsyncComponent} from '../document-center/document-async-component';
import {nursingSheetNavigation} from '../menu-manage-nursing/nursing-sheet-navigation';
import {
  createNurseRecord, deleteNurseRecord, listDepartmentStatistics, listNursePatients, listNurseRecords,
  transitionNurseRecord, updateNurseRecord, type NurseListQuery, type NursePatient, type NursePermissionSet,
  type NurseRecord, type NurseRecordInput, type NurseWorkstationApiContext
} from './nurse-workstation-api';
import {
  nurseWorkstationPageContracts, type NurseAction, type NurseFormField, type NurseWorkstationPageContract
} from './nurse-workstation-contract';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
type DisplayRow = Record<string, unknown> & {recordId?: number; version?: number; state?: string; fields?: Record<string, unknown>};

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const DocumentPlatformPage = defineDocumentAsyncComponent(() => import('../document-center/DocumentPlatformPage.vue'));
const vLoading = ElLoading.directive;
const context = computed<NurseWorkstationApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken
}));
const currentPath = computed(() => route.path.replace(/\/+$/, '') || '/');
const currentPage = computed<NurseWorkstationPageContract>(() => nurseWorkstationPageContracts.find(page => (
  page.routePath === currentPath.value || `/${page.componentPath}` === currentPath.value
  || `/src/${page.componentPath}` === currentPath.value || `/${page.legacyRouteName}` === currentPath.value
)) || nurseWorkstationPageContracts[0]);
const isDocumentPrintingPage = computed(() => currentPage.value.key === 'document-printing');

const localDateText = (date: Date) => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};
const today = () => localDateText(new Date());
const weekAgo = () => {
  const date = new Date();
  date.setDate(date.getDate() - 6);
  return localDateText(date);
};
const nowText = () => {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 19).replace('T', ' ');
};

const filters = reactive({condition: '', dateRange: [weekAgo(), today()] as [string, string], state: '', pageNum: 1, pageSize: 20});
const patients = ref<NursePatient[]>([]);
const rows = ref<DisplayRow[]>([]);
const total = ref(0);
const permissions = ref<NursePermissionSet>({query: false, create: false, update: false, delete: false, export: false});
const selectedEmgSeq = ref<number>();
const patientSearch = ref('');
const loadingPatients = ref(false);
const loadingRows = ref(false);
const initialLoading = ref(true);
const errorMessage = ref('');
const formVisible = ref(false);
const formSaving = ref(false);
const formMode = ref<'create' | 'edit'>('create');
const editingRecord = ref<NurseRecord>();
const formData = reactive<Record<string, unknown>>({});

const selectedPatient = computed(() => patients.value.find(patient => Number(patient.emgSeq) === selectedEmgSeq.value));
const showPatientPanel = computed(() => Boolean(currentPage.value.patientScoped));
const canCreate = computed(() => Boolean(
  currentPage.value.formFields?.length && permissions.value.create
  && (!currentPage.value.patientScoped || selectedPatient.value)
));
const hasRowOperations = computed(() => Boolean(
  (permissions.value.update && (currentPage.value.actions?.length || currentPage.value.formFields?.length))
  || (permissions.value.delete && currentPage.value.formFields?.length)
));
const workstationAreas = ['291', '290', '292'] as const;
const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: value => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize;
  }
});

function listQuery(): NurseListQuery {
  return {
    condition: filters.condition.trim(), emgSeq: selectedEmgSeq.value,
    startDate: filters.dateRange[0], endDate: filters.dateRange[1], state: filters.state,
    pageNum: filters.pageNum, pageSize: filters.pageSize
  };
}

async function loadPatients() {
  if (!showPatientPanel.value || !props.projectId) {
    patients.value = [];
    return;
  }
  loadingPatients.value = true;
  try {
    const pageSize = 100;
    const result = await listNursePatients(context.value, currentPage.value.permissionModule, {
      pageNum: 1, pageSize, startDate: '', endDate: ''
    });
    const patientRows = [...result.rows];
    let pageNum = 2;
    while (patientRows.length < result.total && pageNum <= 100) {
      const next = await listNursePatients(context.value, currentPage.value.permissionModule, {
        pageNum, pageSize, startDate: '', endDate: ''
      });
      patientRows.push(...next.rows);
      if (!next.rows.length) break;
      pageNum += 1;
    }
    patients.value = patientRows;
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
  loadingRows.value = true;
  errorMessage.value = '';
  try {
    const result = currentPage.value.resource === 'department-statistics'
      ? await listDepartmentStatistics(context.value, currentPage.value.permissionModule, listQuery())
      : await listNurseRecords(context.value, currentPage.value.permissionModule, currentPage.value.resource, listQuery());
    rows.value = result.rows.map(row => flattenRow(row));
    total.value = result.total;
    permissions.value = result.permissions;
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
  if (isDocumentPrintingPage.value) {
    initialLoading.value = false;
    return;
  }
  initialLoading.value = true;
  await loadPatients();
  await loadRows();
}

function flattenRow(row: NurseRecord | Record<string, unknown>): DisplayRow {
  if ('fields' in row && row.fields && typeof row.fields === 'object') {
    const record = row as NurseRecord;
    return {...record, ...record.fields, patientName: record.patientName || String(record.fields.cstNam || '')};
  }
  return {...row};
}

function selectPatient(patient?: WorkstationPatient) {
  selectedEmgSeq.value = patient?.emgSeq ? Number(patient.emgSeq) : undefined;
  filters.pageNum = 1;
  void loadRows();
}

/** 从当前选中的在床患者进入护理单，并强制携带患者就诊序号。 */
function openNursingSheet(path: string) {
  const patient = selectedPatient.value;
  const emgSeq = patient?.emgSeq ? String(patient.emgSeq).trim() : '';
  if (!patient || !emgSeq) {
    ElMessage.warning('请先选择患者');
    return;
  }
  void router.push({
    path,
    query: {
      ...route.query,
      emgSeq,
      patientName: patient.cstNam || undefined,
      vstCad: patient.vstCad || undefined
    }
  });
}

function submitFilters() {
  filters.pageNum = 1;
  void loadRows();
}

function resetFilters() {
  Object.assign(filters, {condition: '', dateRange: [weekAgo(), today()], state: '', pageNum: 1, pageSize: 20});
  void loadRows();
}

function handlePageChange(page: number) {
  filters.pageNum = page;
  void loadRows();
}

function handlePageSizeChange(size: number) {
  filters.pageSize = size;
  filters.pageNum = 1;
  void loadRows();
}

function openCreate() {
  formMode.value = 'create';
  editingRecord.value = undefined;
  resetFormData();
  formVisible.value = true;
}

function openEdit(row: DisplayRow) {
  formMode.value = 'edit';
  editingRecord.value = row as unknown as NurseRecord;
  resetFormData();
  Object.assign(formData, row.fields || {}, {occurredAt: row.occurredAt || nowText()});
  formVisible.value = true;
}

function resetFormData() {
  Object.keys(formData).forEach(key => delete formData[key]);
  formData.occurredAt = nowText();
  currentPage.value.formFields?.forEach(field => {
    if (field.kind === 'number') formData[field.key] = field.key === 'sl' ? 1 : 0;
    else if (formData[field.key] === undefined) formData[field.key] = '';
  });
}

function recordInput(): NurseRecordInput {
  const patient = selectedPatient.value;
  const existing = editingRecord.value;
  const fields = Object.fromEntries((currentPage.value.formFields || []).map(field => [field.key, formData[field.key]]));
  if (currentPage.value.resource === 'shifts' && patient) {
    Object.assign(fields, {
      jzkh: patient.vstCad || '', cstNam: patient.cstNam || '', sexNam: patient.cstSexCodName || '',
      age: `${patient.cstAge || ''}${patient.cstAgeCodeNam || ''}`, bedNum: patientBed(patient), emgDat: patient.emgDat || ''
    });
  }
  return {
    emgSeq: existing?.emgSeq || (patient?.emgSeq ? Number(patient.emgSeq) : undefined),
    patientId: existing?.patientId || (patient?.patientId ? Number(patient.patientId) : undefined),
    vstCad: existing?.vstCad || patient?.vstCad || '', patientName: existing?.patientName || patient?.cstNam || '',
    businessNo: existing?.businessNo || '', occurredAt: String(formData.occurredAt || nowText()), fields,
    version: existing?.version
  };
}

function validateForm() {
  const missing = (currentPage.value.formFields || []).find(field => field.required && emptyValue(formData[field.key]));
  if (missing) {
    ElMessage.warning(`请填写${missing.label}`);
    return false;
  }
  if (currentPage.value.patientScoped && !editingRecord.value && !selectedPatient.value) {
    ElMessage.warning('请先选择患者');
    return false;
  }
  return true;
}

async function saveForm() {
  if (!validateForm()) return;
  formSaving.value = true;
  try {
    if (formMode.value === 'edit' && editingRecord.value) {
      await updateNurseRecord(context.value, currentPage.value.permissionModule, currentPage.value.resource, editingRecord.value.recordId, recordInput());
      ElMessage.success('保存成功');
    } else {
      await createNurseRecord(context.value, currentPage.value.permissionModule, currentPage.value.resource, recordInput());
      ElMessage.success('新增成功');
    }
    formVisible.value = false;
    await loadRows();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '保存失败');
  } finally {
    formSaving.value = false;
  }
}

async function runAction(row: DisplayRow, action: NurseAction) {
  if (!row.recordId || !row.version) return;
  try {
    await ElMessageBox.confirm(`确认对当前记录执行“${action.label}”吗？`, '操作确认', {
      type: action.danger ? 'warning' : 'info', confirmButtonText: '确认', cancelButtonText: '取消'
    });
    await transitionNurseRecord(
      context.value, currentPage.value.permissionModule, currentPage.value.resource,
      row.recordId, action.key, row.version
    );
    ElMessage.success(`${action.label}成功`);
    await loadRows();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(error instanceof Error ? error.message : `${action.label}失败`);
  }
}

async function removeRecord(row: DisplayRow) {
  if (!row.recordId || !row.version) return;
  try {
    await ElMessageBox.confirm('删除后不可恢复，确认继续吗？', '删除记录', {type: 'warning'});
    await deleteNurseRecord(context.value, currentPage.value.permissionModule, currentPage.value.resource, row.recordId, row.version);
    ElMessage.success('删除成功');
    await loadRows();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(error instanceof Error ? error.message : '删除失败');
  }
}

function actionDisabled(row: DisplayRow, action: NurseAction) {
  const state = String(row.state || 'ACTIVE');
  const allowed: Record<NurseAction['key'], string[]> = {
    execute: ['PENDING', 'ACTIVE', 'SPLIT'], split: ['PENDING', 'ACTIVE'],
    cancel: ['PENDING', 'ACTIVE', 'SPLIT', 'CHARGED'], verify: ['PENDING', 'ACTIVE', 'CHARGED'],
    complete: ['PENDING', 'ACTIVE']
  };
  return !permissions.value.update || !allowed[action.key].includes(state);
}

function readValue(row: DisplayRow, key: string) {
  const value = row[key];
  if (key === 'state') return stateLabel(String(value || 'ACTIVE'));
  if (key === 'type') return String(value) === '1' ? '药品' : String(value) === '2' ? '诊疗' : valueText(value);
  return valueText(value);
}

function valueText(value: unknown) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function stateLabel(state: string) {
  return {
    ACTIVE: '进行中', PENDING: '待处理', EXECUTED: '已执行', SPLIT: '已拆分', STOPPED: '已停止', CHARGED: '已收费',
    VERIFIED: '已核对', COMPLETED: '已完成', CANCELLED: '已撤销'
  }[state] || state;
}

function stateClass(state: unknown) { return `state-${String(state || 'ACTIVE').toLowerCase()}`; }
function patientBed(patient: NursePatient) { return String(patient.bedNum || patient.bedNumber || patient.lqBedNam || patient.emgBed || patient.lgBedNam || patient.fssBedNam || patient.frlgBedNam || patient.cyBed || '未分床'); }
function patientArea(patient: NursePatient) {
  const explicit = String(patient.bedPlace || patient.type || '');
  if (explicit === '290' || explicit === '291' || explicit === '292') return explicit;
  const bed = String(patient.bedNum || patient.bedNumber || '');
  const prefix = bed.match(/(?:^|[-_])(290|291|292)(?:[-_]|$)/)?.[1];
  if (prefix === '290' || prefix === '291' || prefix === '292') return prefix;
  if (patient.lqBedNam) return '291';
  if (patient.emgBed) return '291';
  if (patient.fssBedNam || patient.frlgBedNam) return '292';
  if (patient.lgBedNam) return '290';
  return '290';
}
function rowKey(row: DisplayRow) { return String(row.recordId || row.fkcode || JSON.stringify(row)); }
function emptyValue(value: unknown) { return value === undefined || value === null || String(value).trim() === ''; }
function textField(key: string) { return valueText(formData[key]); }
function numberField(key: string) { const value = Number(formData[key]); return Number.isFinite(value) ? value : 0; }
function setField(key: string, value: unknown) { formData[key] = value ?? ''; }

function exportCsv() {
  if (!rows.value.length) {
    ElMessage.warning('当前没有可导出的数据');
    return;
  }
  const columns = currentPage.value.columns;
  const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const csv = [columns.map(column => column.label), ...rows.value.map(row => columns.map(column => readValue(row, column.key)))]
    .map(values => values.map(value => csvCell(String(value))).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${currentPage.value.title}-${today()}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

watch(() => [props.projectId, props.accessToken, currentPage.value.key], () => {
  selectedEmgSeq.value = undefined;
  filters.pageNum = 1;
  void loadPage();
});
onMounted(() => void loadPage());
</script>

<template>
  <DocumentPlatformPage
    v-if="isDocumentPrintingPage"
    :project-id="props.projectId"
    :api-base-url="props.apiBaseUrl"
    :access-token="props.accessToken"
    :user="props.user"
    embedded
  />
  <section v-else class="nurse-page" :aria-busy="initialLoading || loadingRows">
    <header class="nurse-header">
      <div class="nurse-heading">
        <h1>{{ currentPage.title }}</h1>
        <span aria-live="polite">{{ total }} 条记录</span>
        <div v-if="showPatientPanel && selectedPatient" class="nurse-patient-context">
          <strong>{{ selectedPatient.cstNam || '未命名患者' }}</strong>
          <span>{{ patientBed(selectedPatient) }}</span>
          <span>{{ selectedPatient.vstCad || '无就诊卡号' }}</span>
        </div>
      </div>
      <div class="header-actions">
        <ElDropdown v-if="showPatientPanel" trigger="click" @command="openNursingSheet">
          <ElButton :icon="Tickets" size="small">
            护理单
            <ElIcon class="dropdown-arrow"><ArrowDown /></ElIcon>
          </ElButton>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem v-for="item in nursingSheetNavigation" :key="item.key" :command="item.path">
                {{ item.title }}
              </ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
        <ElButton v-if="permissions.export" :icon="Download" size="small" @click="exportCsv">导出</ElButton>
        <ElButton v-if="currentPage.formFields?.length" :icon="Plus" size="small" type="primary" :disabled="!canCreate" @click="openCreate">新增</ElButton>
      </div>
    </header>

    <form class="nurse-filters" @submit.prevent="submitFilters">
      <label class="filter-date"><span>业务日期</span><ElDatePicker v-model="filters.dateRange" type="daterange" size="small" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" /></label>
      <label v-if="currentPage.resource !== 'department-statistics'"><span>快速检索</span><ElInput v-model="filters.condition" size="small" clearable placeholder="姓名 / 就诊卡 / 业务号" /></label>
      <label v-if="currentPage.resource !== 'department-statistics'"><span>业务状态</span><ElSelect v-model="filters.state" size="small" clearable placeholder="全部状态"><ElOption label="待处理" value="PENDING" /><ElOption label="进行中" value="ACTIVE" /><ElOption label="已完成" value="COMPLETED" /><ElOption label="已撤销" value="CANCELLED" /></ElSelect></label>
      <div class="filter-actions">
        <ElButton native-type="button" :icon="Refresh" size="small" @click="resetFilters">重置</ElButton>
        <ElButton native-type="submit" :icon="Search" size="small" type="primary" :loading="loadingRows">查询</ElButton>
      </div>
    </form>

    <ElAlert v-if="errorMessage" class="nurse-alert" type="error" :closable="false" :title="errorMessage" show-icon />

    <ElSkeleton v-if="initialLoading" class="nurse-skeleton" :rows="8" animated />
    <div v-else class="nurse-workspace" :class="{'has-patients': showPatientPanel}">
      <WorkstationPatientList
        v-if="showPatientPanel"
        v-model:search="patientSearch"
        :patients="patients"
        :selected-emg-seq="selectedEmgSeq"
        :loading="loadingPatients"
        default-area="291"
        show-new-order-marker
        @patient-selected="selectPatient"
        @refresh="loadPage"
      />

      <main class="records-panel">
        <div class="table-wrap">
          <ElTable v-loading="loadingRows" :data="rows" size="small" height="100%" :row-key="rowKey" :empty-text="errorMessage ? '数据加载失败' : '当前筛选条件下暂无记录'">
            <ElTableColumn v-for="column in currentPage.columns" :key="column.key" :prop="column.key" :label="column.label" :width="column.width" :min-width="column.minWidth" show-overflow-tooltip>
              <template #default="{row}"><span v-if="column.key === 'state'" class="state-tag" :class="stateClass(row.state)">{{ readValue(row, column.key) }}</span><span v-else>{{ readValue(row, column.key) }}</span></template>
            </ElTableColumn>
            <ElTableColumn v-if="hasRowOperations" fixed="right" label="操作" :width="Math.max(112, ((currentPage.actions?.length || 0) + (currentPage.formFields?.length ? 2 : 0)) * 56)">
              <template #default="{row}">
                <ElButton v-for="action in currentPage.actions" :key="action.key" link :type="action.danger ? 'danger' : 'primary'" :disabled="actionDisabled(row, action)" @click="runAction(row, action)">{{ action.label }}</ElButton>
                <ElButton v-if="currentPage.formFields?.length && permissions.update" link type="primary" :icon="Edit" title="编辑" @click="openEdit(row)" />
                <ElButton v-if="currentPage.formFields?.length && permissions.delete" link type="danger" :icon="Delete" title="删除" @click="removeRecord(row)" />
              </template>
            </ElTableColumn>
          </ElTable>
        </div>
        <footer v-if="currentPage.resource !== 'department-statistics'" class="nurse-pagination"><Pagination v-model="pageConfig" :page-sizes="[20, 50, 100]" @turning-page="handlePageChange" @turning-size="handlePageSizeChange" /></footer>
      </main>
    </div>

    <ElDialog v-model="formVisible" :title="`${formMode === 'create' ? '新增' : '编辑'}${currentPage.title}`" width="min(680px, calc(100vw - 32px))" destroy-on-close align-center>
      <div v-if="currentPage.patientScoped" class="dialog-patient">
        <span>患者</span><strong>{{ editingRecord?.patientName || selectedPatient?.cstNam || '未选择' }}</strong>
        <small>{{ editingRecord?.vstCad || selectedPatient?.vstCad || '' }}</small>
      </div>
      <ElForm class="record-form" label-position="top" @submit.prevent="saveForm">
        <ElFormItem label="业务时间" required><ElDatePicker :model-value="textField('occurredAt')" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" format="YYYY-MM-DD HH:mm" @update:model-value="setField('occurredAt', $event)" /></ElFormItem>
        <ElFormItem v-for="field in currentPage.formFields" :key="field.key" :label="field.label" :required="field.required" :class="{'form-wide': field.kind === 'textarea'}">
          <ElInput v-if="!field.kind || field.kind === 'text' || field.kind === 'textarea'" :model-value="textField(field.key)" :type="field.kind === 'textarea' ? 'textarea' : 'text'" :rows="3" clearable @update:model-value="setField(field.key, $event)" />
          <ElInputNumber v-else-if="field.kind === 'number'" :model-value="numberField(field.key)" :min="0" :precision="2" controls-position="right" @update:model-value="setField(field.key, $event)" />
          <ElDatePicker v-else-if="field.kind === 'datetime'" :model-value="textField(field.key)" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" format="YYYY-MM-DD HH:mm" @update:model-value="setField(field.key, $event)" />
          <ElSelect v-else-if="field.kind === 'select'" :model-value="textField(field.key)" clearable @update:model-value="setField(field.key, $event)"><ElOption v-for="option in field.options" :key="option.value" v-bind="option" /></ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="formVisible = false">取消</ElButton><ElButton type="primary" :loading="formSaving" @click="saveForm">保存</ElButton></template>
    </ElDialog>
  </section>
</template>

<style scoped>
.nurse-page { display: flex; min-height: 100%; flex-direction: column; color: #253746; background: #f3f6f8; }
.nurse-header { display: flex; min-height: 58px; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 22px; border-bottom: 1px solid #dce5e9; background: #fff; }
.nurse-heading { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.nurse-heading h1 { margin: 0; color: #264754; font-size: 18px; line-height: 1.3; text-wrap: balance; }
.nurse-heading span { color: #61717a; font-size: 12px; }
.nurse-patient-context { display: flex; align-items: baseline; gap: 7px; padding-left: 12px; border-left: 1px solid #dce5e9; }
.nurse-patient-context strong { color: #244651; font-size: 13px; }
.nurse-patient-context span + span::before { margin-right: 7px; color: #b2c0c5; content: '·'; }
.header-actions, .filter-actions { display: flex; gap: 8px; }
.dropdown-arrow { margin-left: 5px; font-size: 11px; }
.nurse-filters { display: flex; flex: 0 0 auto; align-items: flex-end; gap: 12px 14px; flex-wrap: wrap; padding: 12px 22px; border-bottom: 1px solid #dce5e9; background: #fff; }
.nurse-filters > label { flex: 1 1 180px; min-width: 180px; }
.nurse-filters > label > span { display: block; margin-bottom: 5px; color: #536873; font-size: 12px; line-height: 1; }
.nurse-filters :deep(.el-input), .nurse-filters :deep(.el-select), .nurse-filters :deep(.el-date-editor) { width: 100%; }
.filter-date { flex-basis: 238px !important; }
.nurse-alert { flex: 0 0 auto; margin: 12px 22px 0; border-radius: 3px; }
.nurse-skeleton { margin: 22px; padding: 20px; background: #fff; }
.nurse-workspace { display: flex; min-width: 0; min-height: 360px; flex: 1 1 auto; gap: 0; padding: 14px 22px 0; overflow: hidden; }
.nurse-workspace > :deep(.workstation-patient-list) { width: 232px; flex: 0 0 232px; border: 1px solid #dce5e9; border-right: 0; }
.records-panel { display: flex; min-width: 0; min-height: 0; flex: 1 1 auto; flex-direction: column; overflow: hidden; border: 1px solid #dce5e9; background: #fff; }
.table-wrap { min-width: 0; min-height: 260px; flex: 1 1 auto; overflow: hidden; }
.table-wrap :deep(.el-table th.el-table__cell) { height: 36px; padding: 5px 0; color: #536873; font-weight: 700; background: #f7fafb; }
.table-wrap :deep(.el-table td.el-table__cell) { height: 37px; padding: 4px 0; }
.table-wrap :deep(.el-table .cell) { padding: 0 9px; font-size: 12px; line-height: 24px; }
.table-wrap :deep(.el-button + .el-button) { margin-left: 6px; }
.state-tag { display: inline-flex; min-width: 54px; height: 22px; align-items: center; justify-content: center; padding: 0 7px; border-radius: 3px; color: #315e61; background: #e8f4f3; font-size: 11px; }
.state-pending { color: #805719; background: #fff4dc; }.state-cancelled { color: #8c3b3b; background: #faeaea; }.state-completed, .state-executed, .state-verified { color: #336647; background: #e8f4ec; }
.nurse-pagination { display: flex; min-height: 48px; flex: 0 0 48px; align-items: center; justify-content: flex-end; padding: 2px 14px; border-top: 1px solid #e5ecef; }
.dialog-patient { display: flex; align-items: baseline; gap: 9px; margin: -4px 0 16px; padding: 10px 12px; color: #52666f; background: #f3f7f8; font-size: 12px; }
.dialog-patient strong { color: #244651; font-size: 14px; }.dialog-patient small { color: #6d7f87; }
.record-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 16px; }
.record-form :deep(.el-form-item) { margin-bottom: 14px; }.record-form :deep(.el-date-editor), .record-form :deep(.el-select), .record-form :deep(.el-input-number) { width: 100%; }
.form-wide { grid-column: 1 / -1; }
@keyframes pulse { 50% { opacity: .55; } }
@media (max-width: 980px) {
  .nurse-header, .nurse-filters { padding-right: 12px; padding-left: 12px; }
  .nurse-workspace { flex-direction: column; gap: 10px; overflow: visible; padding-right: 12px; padding-left: 12px; }
  .nurse-workspace > :deep(.workstation-patient-list) { width: 100%; flex-basis: auto; max-height: 250px; border-right: 1px solid #dce5e9; }
  .records-panel { min-height: 440px; }.nurse-alert { margin-right: 12px; margin-left: 12px; }
}
@media (max-width: 640px) {
  .nurse-header { align-items: flex-start; }.nurse-heading { align-items: flex-start; flex-direction: column; gap: 2px; }
  .nurse-filters > label, .filter-date { min-width: 100%; flex-basis: 100% !important; }.filter-actions { width: 100%; justify-content: flex-end; }
  .record-form { grid-template-columns: 1fr; }.form-wide { grid-column: auto; }
}
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; animation: none !important; transition-duration: .01ms !important; } }
</style>
