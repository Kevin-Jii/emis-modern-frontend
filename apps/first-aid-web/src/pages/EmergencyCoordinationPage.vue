<script setup lang="ts">
import {computed, nextTick, onMounted, reactive, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {EmisDialog, EmisDrawer} from '@emis/ui-vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElDescriptions,
  ElDescriptionsItem,
  ElDivider,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElPagination,
  ElSelect,
  ElSkeleton,
  ElSkeletonItem,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTimeline,
  ElTimelineItem,
  type FormInstance,
  type FormRules
} from 'element-plus';
import {
  ArrowRight,
  Clock,
  DocumentAdd,
  EditPen,
  Plus,
  Refresh,
  Search,
  View,
  WarningFilled
} from '@element-plus/icons-vue';
import {
  appendEmergencyEvent,
  createEmergencyRecord,
  EmergencyCoordinationApiError,
  getEmergencyRecord,
  getEmergencySummary,
  listEmergencyEvents,
  listEmergencyRecords,
  searchEmergencyPatients,
  searchEmergencyProjectUsers,
  transitionEmergencyRecord,
  updateEmergencyRecord,
  type EmergencyEvent,
  type EmergencyPatient,
  type EmergencyPermissions,
  type EmergencyProjectUser,
  type EmergencyRecord,
  type EmergencySummaryItem
} from '../api/emergency-coordination-api';
import {
  emergencyModules,
  emergencyModulesByResource,
  emergencyStatusLabel,
  emergencyStatusType,
  type EmergencyResource
} from '../emergency/emergency-coordination';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

const route = useRoute();
const router = useRouter();
const resource = computed(() => (route.meta.resource || 'patient-flows') as EmergencyResource);
const moduleDefinition = computed(() => emergencyModulesByResource[resource.value]);
const apiContext = computed(() => ({
  projectId: props.projectId,
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));

const loading = ref(false);
const summaryLoading = ref(false);
const errorMessage = ref('');
const permissionDenied = ref(false);
const rows = ref<EmergencyRecord[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<EmergencyPermissions>({canQuery: true, canCreate: false, canUpdate: false});
const summary = ref<EmergencySummaryItem[]>([]);

const filters = reactive({keyword: '', status: '', priority: undefined as number | undefined});
const selectedRecord = ref<EmergencyRecord | null>(null);
const events = ref<EmergencyEvent[]>([]);
const detailOpen = ref(false);
const detailLoading = ref(false);
const detailError = ref('');
const eventComposerOpen = ref(false);
const eventSaving = ref(false);
const eventForm = reactive({eventType: '', node: '', note: ''});

type RecordFormModel = {
  emgSeq?: number;
  title: string;
  priority: number;
  currentNode: string;
  location: string;
  assignedUserId?: number;
  dueAt: string;
  details: Record<string, string | number>;
};

const formOpen = ref(false);
const formSaving = ref(false);
const formMode = ref<'create' | 'edit'>('create');
const formRef = ref<FormInstance>();
const recordForm = reactive<RecordFormModel>(emptyRecordForm());
const patientOptions = ref<EmergencyPatient[]>([]);
const patientLoading = ref(false);
const selectedPatient = ref<EmergencyPatient | null>(null);
const userOptions = ref<EmergencyProjectUser[]>([]);
const userLoading = ref(false);
const transitionOpen = ref(false);
const transitionSaving = ref(false);
const transitionForm = reactive({targetStatus: '', currentNode: '', note: ''});

const formRules: FormRules<RecordFormModel> = {
  emgSeq: [{required: true, message: '请选择急诊患者', trigger: 'change'}],
  title: [{required: true, message: '请输入协同事项', trigger: 'blur'}, {max: 200, message: '不能超过 200 个字符', trigger: 'blur'}],
  priority: [{required: true, message: '请选择优先级', trigger: 'change'}]
};

const summaryByKind = computed(() => {
  const result = new Map<string, {count: number; overdue: number}>();
  summary.value.forEach(item => {
    const current = result.get(item.kind) || {count: 0, overdue: 0};
    current.count += Number(item.count || 0);
    current.overdue += Number(item.overdue || 0);
    result.set(item.kind, current);
  });
  return result;
});

const availableTransitions = computed(() => {
  if (!selectedRecord.value) return [];
  return moduleDefinition.value.transitions[selectedRecord.value.status] || [];
});

function emptyRecordForm(): RecordFormModel {
  return {
    emgSeq: undefined,
    title: '',
    priority: 3,
    currentNode: '',
    location: '',
    assignedUserId: undefined,
    dueAt: '',
    details: {}
  };
}

function resetRecordForm() {
  Object.assign(recordForm, emptyRecordForm());
  selectedPatient.value = null;
  patientOptions.value = [];
  moduleDefinition.value.details.forEach(field => {
    recordForm.details[field.key] = '';
  });
  formRef.value?.clearValidate();
}

function formatDateTime(value?: string) {
  if (!value) return '未设置';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  }).format(date);
}

function toPickerValue(value?: string) {
  return value ? value.replace(' ', 'T').slice(0, 19) : '';
}

function isOverdue(record: EmergencyRecord) {
  if (!record.dueAt || record.closedAt) return false;
  const dueAt = new Date(record.dueAt.replace(' ', 'T'));
  return !Number.isNaN(dueAt.getTime()) && dueAt.getTime() < Date.now();
}

function tableRowIsOverdue(row: unknown) {
  return isOverdue(row as EmergencyRecord);
}

function openTableRowDetail(row: unknown) {
  openDetail(row as EmergencyRecord);
}

function detailNumberValue(key: string) {
  const value = recordForm.details[key];
  return typeof value === 'number' ? value : undefined;
}

function updateDetailNumber(key: string, value: number | undefined) {
  recordForm.details[key] = value ?? '';
}

function priorityType(priority: number): 'danger' | 'warning' | 'primary' | 'info' {
  if (priority === 1) return 'danger';
  if (priority === 2) return 'warning';
  if (priority === 3) return 'primary';
  return 'info';
}

function detailLabel(key: string) {
  return emergencyModules.flatMap(item => item.details).find(field => field.key === key)?.label || key;
}

function displayDetailValue(value: unknown) {
  if (value === undefined || value === null || value === '') return '未设置';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function eventLabel(eventType: string) {
  if (eventType === 'STATUS_CHANGED') return '状态流转';
  return moduleDefinition.value.eventTypes.find(item => item.value === eventType)?.label || eventType;
}

function apiErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

async function loadList() {
  loading.value = true;
  errorMessage.value = '';
  permissionDenied.value = false;
  try {
    const data = await listEmergencyRecords(apiContext.value, resource.value, {
      keyword: filters.keyword.trim() || undefined,
      status: filters.status || undefined,
      priority: filters.priority,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    });
    rows.value = data.rows;
    total.value = data.total;
    pageNum.value = data.pageNum;
    pageSize.value = data.pageSize;
    permissions.value = data.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    if (error instanceof EmergencyCoordinationApiError && error.status === 403) {
      permissionDenied.value = true;
    } else {
      errorMessage.value = apiErrorMessage(error, '急诊协同记录加载失败');
    }
  } finally {
    loading.value = false;
  }
}

async function loadSummary() {
  summaryLoading.value = true;
  try {
    summary.value = await getEmergencySummary(apiContext.value);
  } catch {
    summary.value = [];
  } finally {
    summaryLoading.value = false;
  }
}

async function refreshWorkspace() {
  await Promise.all([loadList(), loadSummary()]);
}

function submitFilters() {
  pageNum.value = 1;
  void loadList();
}

function resetFilters() {
  filters.keyword = '';
  filters.status = '';
  filters.priority = undefined;
  pageNum.value = 1;
  void loadList();
}

function changePage(nextPage: number) {
  pageNum.value = nextPage;
  void loadList();
}

function changePageSize(nextSize: number) {
  pageSize.value = nextSize;
  pageNum.value = 1;
  void loadList();
}

async function loadDetail(recordId: number) {
  detailLoading.value = true;
  detailError.value = '';
  try {
    const [record, timeline] = await Promise.all([
      getEmergencyRecord(apiContext.value, resource.value, recordId),
      listEmergencyEvents(apiContext.value, resource.value, recordId)
    ]);
    selectedRecord.value = record;
    events.value = Array.isArray(timeline) ? timeline : [];
  } catch (error) {
    detailError.value = apiErrorMessage(error, '记录详情加载失败');
  } finally {
    detailLoading.value = false;
  }
}

function openDetail(record: EmergencyRecord) {
  selectedRecord.value = record;
  events.value = [];
  detailOpen.value = true;
  eventComposerOpen.value = false;
  void loadDetail(record.recordId);
}

async function searchPatients(query: string) {
  if (formMode.value === 'edit' || query.trim().length < 1) {
    patientOptions.value = [];
    return;
  }
  patientLoading.value = true;
  try {
    patientOptions.value = await searchEmergencyPatients(apiContext.value, query.trim());
  } catch (error) {
    patientOptions.value = [];
    ElMessage.error(apiErrorMessage(error, '患者查询失败'));
  } finally {
    patientLoading.value = false;
  }
}

function selectPatient(emgSeq?: number) {
  selectedPatient.value = patientOptions.value.find(patient => patient.emgSeq === emgSeq) || null;
}

async function searchUsers(query = '') {
  userLoading.value = true;
  try {
    userOptions.value = await searchEmergencyProjectUsers(apiContext.value, query);
  } catch {
    userOptions.value = [];
  } finally {
    userLoading.value = false;
  }
}

function openCreate() {
  if (!permissions.value.canCreate) return;
  formMode.value = 'create';
  resetRecordForm();
  formOpen.value = true;
  void searchUsers();
}

function openEdit() {
  const record = selectedRecord.value;
  if (!record || !permissions.value.canUpdate) return;
  formMode.value = 'edit';
  resetRecordForm();
  Object.assign(recordForm, {
    emgSeq: record.emgSeq,
    title: record.title,
    priority: record.priority,
    currentNode: record.currentNode || '',
    location: record.location || '',
    assignedUserId: record.assignedUserId || undefined,
    dueAt: toPickerValue(record.dueAt),
    details: Object.fromEntries(moduleDefinition.value.details.map(field => [field.key, String(record.details?.[field.key] ?? '')]))
  });
  selectedPatient.value = {emgSeq: record.emgSeq, cstNam: record.patientName, vstCad: record.visitCard};
  patientOptions.value = [selectedPatient.value];
  formOpen.value = true;
  void searchUsers().then(() => {
    if (record.assignedUserId && !userOptions.value.some(user => user.userId === record.assignedUserId)) {
      userOptions.value.push({
        userId: record.assignedUserId,
        employeeNo: '',
        userName: '',
        realName: record.assignedName || `人员 ${record.assignedUserId}`,
        departmentId: 0,
        departmentName: ''
      });
    }
  });
}

function normalizedDetails() {
  return Object.fromEntries(
    Object.entries(recordForm.details)
      .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
      .filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
}

async function saveRecord() {
  if (!formRef.value || !(await formRef.value.validate().catch(() => false))) return;
  const current = selectedRecord.value;
  formSaving.value = true;
  try {
    const common = {
      title: recordForm.title.trim(),
      priority: recordForm.priority,
      currentNode: recordForm.currentNode.trim(),
      location: recordForm.location.trim(),
      assignedUserId: recordForm.assignedUserId || 0,
      dueAt: recordForm.dueAt || '',
      details: normalizedDetails()
    };
    let saved: EmergencyRecord;
    if (formMode.value === 'edit' && current) {
      saved = await updateEmergencyRecord(apiContext.value, resource.value, current.recordId, {
        ...common,
        version: current.version
      });
    } else {
      saved = await createEmergencyRecord(apiContext.value, resource.value, {
        ...common,
        emgSeq: Number(recordForm.emgSeq)
      });
    }
    formOpen.value = false;
    ElMessage.success(formMode.value === 'edit' ? '协同记录已更新' : '协同记录已创建');
    await refreshWorkspace();
    if (detailOpen.value) await loadDetail(saved.recordId);
  } catch (error) {
    if (error instanceof EmergencyCoordinationApiError && error.status === 409) {
      ElMessage.warning('记录已被其他人员更新，已重新加载最新数据');
      if (current) await loadDetail(current.recordId);
    } else {
      ElMessage.error(apiErrorMessage(error, '保存失败'));
    }
  } finally {
    formSaving.value = false;
  }
}

function toggleEventComposer() {
  eventComposerOpen.value = !eventComposerOpen.value;
  if (eventComposerOpen.value) {
    eventForm.eventType = moduleDefinition.value.eventTypes[0]?.value || 'NOTE';
    eventForm.node = selectedRecord.value?.currentNode || '';
    eventForm.note = '';
  }
}

async function appendEvent() {
  const record = selectedRecord.value;
  if (!record || !eventForm.eventType) return;
  eventSaving.value = true;
  try {
    await appendEmergencyEvent(apiContext.value, resource.value, record.recordId, {
      eventType: eventForm.eventType,
      node: eventForm.node.trim(),
      note: eventForm.note.trim(),
      details: {},
      version: record.version
    });
    eventComposerOpen.value = false;
    ElMessage.success('事件已追加到时间轴');
    await Promise.all([loadDetail(record.recordId), refreshWorkspace()]);
  } catch (error) {
    if (error instanceof EmergencyCoordinationApiError && error.status === 409) {
      ElMessage.warning('记录版本已变化，已刷新最新时间轴');
      await loadDetail(record.recordId);
    } else {
      ElMessage.error(apiErrorMessage(error, '追加事件失败'));
    }
  } finally {
    eventSaving.value = false;
  }
}

function openTransition(targetStatus: string) {
  if (!selectedRecord.value) return;
  transitionForm.targetStatus = targetStatus;
  transitionForm.currentNode = selectedRecord.value.currentNode || '';
  transitionForm.note = '';
  transitionOpen.value = true;
}

async function submitTransition() {
  const record = selectedRecord.value;
  if (!record || !transitionForm.targetStatus) return;
  transitionSaving.value = true;
  try {
    await transitionEmergencyRecord(apiContext.value, resource.value, record.recordId, {
      targetStatus: transitionForm.targetStatus,
      currentNode: transitionForm.currentNode.trim(),
      note: transitionForm.note.trim(),
      details: {},
      version: record.version
    });
    transitionOpen.value = false;
    ElMessage.success(`状态已更新为“${emergencyStatusLabel(transitionForm.targetStatus)}”`);
    await Promise.all([loadDetail(record.recordId), refreshWorkspace()]);
  } catch (error) {
    if (error instanceof EmergencyCoordinationApiError && error.status === 409) {
      ElMessage.warning('记录已被其他人员更新，已刷新最新状态');
      transitionOpen.value = false;
      await loadDetail(record.recordId);
    } else {
      ElMessage.error(apiErrorMessage(error, '状态流转失败'));
    }
  } finally {
    transitionSaving.value = false;
  }
}

watch(resource, async () => {
  pageNum.value = 1;
  filters.keyword = '';
  filters.status = '';
  filters.priority = undefined;
  selectedRecord.value = null;
  detailOpen.value = false;
  await nextTick();
  await refreshWorkspace();
});

onMounted(refreshWorkspace);
</script>

<template>
  <div class="workspace-page emergency-workspace">
    <header class="page-heading emergency-page-heading">
      <div>
        <h1>{{ moduleDefinition.title }}</h1>
        <p>{{ moduleDefinition.description }}</p>
      </div>
      <div class="heading-actions">
        <ElButton :icon="Refresh" :loading="loading" title="刷新" circle @click="refreshWorkspace" />
        <ElButton v-if="permissions.canCreate" type="primary" :icon="Plus" @click="openCreate">新建记录</ElButton>
      </div>
    </header>

    <nav class="emergency-module-rail" aria-label="急诊协同模块">
      <button
        v-for="item in emergencyModules"
        :key="item.resource"
        type="button"
        :class="{active: item.resource === resource}"
        :aria-current="item.resource === resource ? 'page' : undefined"
        @click="router.push(item.route)"
      >
        <span>{{ item.shortTitle }}</span>
        <strong v-if="!summaryLoading">{{ summaryByKind.get(item.kind)?.count || 0 }}</strong>
        <ElSkeletonItem v-else variant="text" class="rail-skeleton" />
        <small v-if="summaryByKind.get(item.kind)?.overdue">{{ summaryByKind.get(item.kind)?.overdue }} 项超时</small>
      </button>
    </nav>

    <section class="emergency-toolbar" aria-label="筛选急诊协同记录">
      <ElInput
        v-model="filters.keyword"
        class="filter-keyword"
        clearable
        :prefix-icon="Search"
        placeholder="患者、卡号、事项或记录号"
        @keyup.enter="submitFilters"
      />
      <ElSelect v-model="filters.status" class="filter-select" clearable placeholder="全部状态" @change="submitFilters">
        <ElOption
          v-for="status in moduleDefinition.statuses"
          :key="status"
          :label="emergencyStatusLabel(status)"
          :value="status"
        />
      </ElSelect>
      <ElSelect v-model="filters.priority" class="filter-select" clearable placeholder="全部优先级" @change="submitFilters">
        <ElOption v-for="priority in 5" :key="priority" :label="`P${priority}`" :value="priority" />
      </ElSelect>
      <ElButton type="primary" :icon="Search" @click="submitFilters">查询</ElButton>
      <ElButton @click="resetFilters">重置</ElButton>
      <span class="toolbar-total">共 {{ total }} 条</span>
    </section>

    <section v-if="permissionDenied" class="state-panel emergency-state" role="alert">
      <WarningFilled class="state-icon" />
      <strong>没有当前模块的查询权限</strong>
      <span>请联系项目管理员授予 {{ moduleDefinition.shortTitle }} 查询权限和患者数据查询权限。</span>
    </section>

    <section v-else-if="errorMessage" class="state-panel emergency-state is-error" role="alert">
      <WarningFilled class="state-icon" />
      <strong>急诊协同记录加载失败</strong>
      <span>{{ errorMessage }}</span>
      <ElButton type="primary" @click="loadList">重试</ElButton>
    </section>

    <section v-else class="emergency-record-surface">
      <ElSkeleton v-if="loading" animated :rows="8" class="emergency-table-skeleton" />
      <template v-else-if="rows.length">
        <div class="emergency-desktop-table">
          <ElTable :data="rows" row-key="recordId" height="calc(100dvh - 328px)" @row-dblclick="openTableRowDetail">
            <ElTableColumn label="优先级" width="76" align="center">
              <template #default="{row}"><ElTag :type="priorityType(row.priority)" effect="plain">P{{ row.priority }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="患者" min-width="150">
              <template #default="{row}">
                <div class="patient-cell"><strong>{{ row.patientName || '未知患者' }}</strong><span>{{ row.visitCard || '无就诊卡' }} / {{ row.emgSeq }}</span></div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="协同事项" min-width="220">
              <template #default="{row}">
                <button class="record-title-button" type="button" @click="openTableRowDetail(row)">{{ row.title }}</button>
                <code>{{ row.recordCode }}</code>
              </template>
            </ElTableColumn>
            <ElTableColumn label="状态" width="118">
              <template #default="{row}"><ElTag :type="emergencyStatusType(row.status)" effect="light">{{ emergencyStatusLabel(row.status) }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="节点 / 位置" min-width="160">
              <template #default="{row}"><div class="stacked-cell"><strong>{{ row.currentNode || '未设置节点' }}</strong><span>{{ row.location || '未设置位置' }}</span></div></template>
            </ElTableColumn>
            <ElTableColumn label="责任人" width="110">
              <template #default="{row}">{{ row.assignedName || '未分配' }}</template>
            </ElTableColumn>
            <ElTableColumn label="发生 / 时限" min-width="160">
              <template #default="{row}">
                <div class="stacked-cell"><strong>{{ formatDateTime(row.occurredAt) }}</strong><span v-if="row.dueAt" :class="{overdue: tableRowIsOverdue(row)}">{{ tableRowIsOverdue(row) ? '已超时 ' : '限时 ' }}{{ formatDateTime(row.dueAt) }}</span></div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="操作" width="70" fixed="right" align="center">
              <template #default="{row}"><ElButton link :icon="View" title="查看详情" @click="openTableRowDetail(row)" /></template>
            </ElTableColumn>
          </ElTable>
        </div>

        <div class="emergency-mobile-list">
          <article v-for="record in rows" :key="record.recordId" :class="['emergency-mobile-record', {overdue: isOverdue(record)}]">
            <div class="mobile-record-head">
              <div><strong>{{ record.patientName || '未知患者' }}</strong><span>{{ record.visitCard || '无就诊卡' }} / {{ record.emgSeq }}</span></div>
              <ElTag :type="priorityType(record.priority)" effect="plain">P{{ record.priority }}</ElTag>
            </div>
            <button type="button" class="mobile-record-title" @click="openDetail(record)">{{ record.title }}</button>
            <div class="mobile-record-meta">
              <ElTag :type="emergencyStatusType(record.status)" effect="light">{{ emergencyStatusLabel(record.status) }}</ElTag>
              <span>{{ record.currentNode || '未设置节点' }}</span>
              <span>{{ record.assignedName || '未分配' }}</span>
            </div>
          </article>
        </div>

        <div class="emergency-pagination">
          <ElPagination
            background
            layout="total, sizes, prev, pager, next"
            :total="total"
            :current-page="pageNum"
            :page-size="pageSize"
            :page-sizes="[10, 20, 50, 100]"
            @current-change="changePage"
            @size-change="changePageSize"
          />
        </div>
      </template>

      <ElEmpty v-else class="emergency-empty" description="当前筛选条件下暂无协同记录">
        <ElButton v-if="permissions.canCreate" type="primary" :icon="Plus" @click="openCreate">创建第一条记录</ElButton>
        <ElButton v-else @click="resetFilters">清除筛选条件</ElButton>
      </ElEmpty>
    </section>

    <EmisDrawer v-model="formOpen" :title="formMode === 'edit' ? '编辑协同记录' : '新建协同记录'" size="min(680px, 96vw)" destroy-on-close>
      <ElForm ref="formRef" :model="recordForm" :rules="formRules" label-position="top" class="record-form">
        <div class="form-grid">
          <ElFormItem label="急诊患者" prop="emgSeq" class="form-wide">
            <ElSelect
              v-model="recordForm.emgSeq"
              filterable
              remote
              clearable
              :disabled="formMode === 'edit'"
              :loading="patientLoading"
              :remote-method="searchPatients"
              placeholder="输入姓名、就诊卡号或急诊序号查询"
              @change="selectPatient"
            >
              <ElOption v-for="patient in patientOptions" :key="patient.emgSeq" :value="patient.emgSeq" :label="`${patient.cstNam} / ${patient.vstCad || '无就诊卡'} / ${patient.emgSeq}`">
                <div class="patient-option"><strong>{{ patient.cstNam }}</strong><span>{{ patient.vstCad || '无就诊卡' }} / {{ patient.emgSeq }} / {{ patient.emgDepCodName || '未分级' }}</span></div>
              </ElOption>
            </ElSelect>
          </ElFormItem>
          <ElAlert
            v-if="selectedPatient"
            class="selected-patient form-wide"
            type="info"
            :closable="false"
            :title="`${selectedPatient.cstNam} · ${selectedPatient.vstCad || '无就诊卡'}`"
            :description="`${selectedPatient.cstSexCodName || '性别未录入'} / ${selectedPatient.cstAge || '年龄未录入'}${selectedPatient.cstAgeCodeNam || ''} / ${selectedPatient.emgDepCodName || '未分级'}`"
          />
          <ElFormItem label="协同事项" prop="title" class="form-wide"><ElInput v-model="recordForm.title" maxlength="200" show-word-limit /></ElFormItem>
          <ElFormItem label="优先级" prop="priority">
            <ElSelect v-model="recordForm.priority"><ElOption v-for="priority in 5" :key="priority" :label="`P${priority}`" :value="priority" /></ElSelect>
          </ElFormItem>
          <ElFormItem label="责任人">
            <ElSelect v-model="recordForm.assignedUserId" filterable remote clearable :loading="userLoading" :remote-method="searchUsers" placeholder="选择项目人员">
              <ElOption v-for="item in userOptions" :key="item.userId" :value="item.userId" :label="item.realName || item.userName">
                <div class="user-option"><strong>{{ item.realName || item.userName }}</strong><span>{{ item.departmentName || item.employeeNo }}</span></div>
              </ElOption>
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="当前节点"><ElInput v-model="recordForm.currentNode" maxlength="100" /></ElFormItem>
          <ElFormItem label="所在位置"><ElInput v-model="recordForm.location" maxlength="150" /></ElFormItem>
          <ElFormItem label="要求完成时间">
            <ElDatePicker v-model="recordForm.dueAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" format="YYYY-MM-DD HH:mm" placeholder="选择时限" />
          </ElFormItem>
        </div>

        <ElDivider content-position="left">{{ moduleDefinition.shortTitle }}业务信息</ElDivider>
        <div class="form-grid">
          <ElFormItem v-for="field in moduleDefinition.details" :key="field.key" :label="field.label" :class="{'form-wide': field.wide}">
            <ElInputNumber
              v-if="field.type === 'number'"
              :model-value="detailNumberValue(field.key)"
              :min="field.min"
              controls-position="right"
              @update:model-value="value => updateDetailNumber(field.key, value)"
            />
            <ElSelect v-else-if="field.type === 'select'" v-model="recordForm.details[field.key]" clearable :placeholder="field.placeholder || '请选择'">
              <ElOption v-for="option in field.options" :key="option" :label="option" :value="option" />
            </ElSelect>
            <ElInput v-else-if="field.type === 'textarea'" v-model="recordForm.details[field.key]" type="textarea" :rows="3" maxlength="2000" show-word-limit :placeholder="field.placeholder" />
            <ElInput v-else v-model="recordForm.details[field.key]" :placeholder="field.placeholder" />
          </ElFormItem>
        </div>
      </ElForm>
      <template #footer>
        <ElButton @click="formOpen = false">取消</ElButton>
        <ElButton type="primary" :loading="formSaving" @click="saveRecord">保存</ElButton>
      </template>
    </EmisDrawer>

    <EmisDrawer v-model="detailOpen" :title="selectedRecord?.title || '记录详情'" size="min(820px, 98vw)" destroy-on-close>
      <template #header>
        <div class="detail-drawer-heading">
          <div><strong>{{ selectedRecord?.title || '记录详情' }}</strong><span v-if="selectedRecord">{{ selectedRecord.patientName }} / {{ selectedRecord.visitCard || '无就诊卡' }} / {{ selectedRecord.emgSeq }}</span></div>
          <ElButton v-if="permissions.canUpdate && selectedRecord" :icon="EditPen" @click="openEdit">编辑</ElButton>
        </div>
      </template>

      <ElSkeleton v-if="detailLoading" animated :rows="10" />
      <ElAlert v-else-if="detailError" type="error" :title="detailError" show-icon :closable="false" />
      <div v-else-if="selectedRecord" class="detail-content">
        <div class="detail-status-line">
          <ElTag :type="priorityType(selectedRecord.priority)" effect="plain">P{{ selectedRecord.priority }}</ElTag>
          <ElTag :type="emergencyStatusType(selectedRecord.status)" effect="light">{{ emergencyStatusLabel(selectedRecord.status) }}</ElTag>
          <code>{{ selectedRecord.recordCode }}</code>
          <span v-if="isOverdue(selectedRecord)" class="detail-overdue"><Clock />已超过要求完成时间</span>
        </div>

        <ElDescriptions :column="2" border class="record-descriptions">
          <ElDescriptionsItem label="当前节点">{{ selectedRecord.currentNode || '未设置' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="所在位置">{{ selectedRecord.location || '未设置' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="责任人">{{ selectedRecord.assignedName || '未分配' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="所属部门">{{ selectedRecord.departmentId || '未设置' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="发生时间">{{ formatDateTime(selectedRecord.occurredAt) }}</ElDescriptionsItem>
          <ElDescriptionsItem label="要求完成">{{ formatDateTime(selectedRecord.dueAt) }}</ElDescriptionsItem>
          <ElDescriptionsItem label="关闭时间">{{ formatDateTime(selectedRecord.closedAt) }}</ElDescriptionsItem>
          <ElDescriptionsItem label="更新时间">{{ formatDateTime(selectedRecord.updatedAt) }}</ElDescriptionsItem>
        </ElDescriptions>

        <section class="detail-section">
          <h2>业务信息</h2>
          <dl v-if="Object.keys(selectedRecord.details || {}).length" class="detail-property-grid">
            <div v-for="(value, key) in selectedRecord.details" :key="key"><dt>{{ detailLabel(String(key)) }}</dt><dd>{{ displayDetailValue(value) }}</dd></div>
          </dl>
          <ElEmpty v-else :image-size="54" description="暂无业务明细" />
        </section>

        <section v-if="permissions.canUpdate" class="detail-section transition-section">
          <div class="detail-section-heading"><h2>状态流转</h2><span>当前：{{ emergencyStatusLabel(selectedRecord.status) }}</span></div>
          <div v-if="availableTransitions.length" class="transition-actions">
            <ElButton
              v-for="status in availableTransitions"
              :key="status"
              :type="['CANCELLED', 'TERMINATED', 'REJECTED'].includes(status) ? 'danger' : 'primary'"
              :plain="!['CANCELLED', 'TERMINATED', 'REJECTED'].includes(status)"
              :icon="ArrowRight"
              @click="openTransition(status)"
            >{{ emergencyStatusLabel(status) }}</ElButton>
          </div>
          <span v-else class="terminal-status-note">当前状态没有可执行的后续流转。</span>
        </section>

        <section class="detail-section timeline-section">
          <div class="detail-section-heading">
            <h2>事件时间轴</h2>
            <ElButton v-if="permissions.canUpdate" :icon="DocumentAdd" @click="toggleEventComposer">追加事件</ElButton>
          </div>
          <div v-if="eventComposerOpen" class="event-composer">
            <div class="event-form-grid">
              <ElSelect v-model="eventForm.eventType" placeholder="事件类型">
                <ElOption v-for="item in moduleDefinition.eventTypes" :key="item.value" :label="item.label" :value="item.value" />
              </ElSelect>
              <ElInput v-model="eventForm.node" placeholder="发生节点" maxlength="100" />
            </div>
            <ElInput v-model="eventForm.note" type="textarea" :rows="3" maxlength="2000" show-word-limit placeholder="记录本次处置、交接或变化" />
            <div class="event-form-actions"><ElButton @click="eventComposerOpen = false">取消</ElButton><ElButton type="primary" :loading="eventSaving" @click="appendEvent">追加</ElButton></div>
          </div>

          <ElTimeline v-if="events.length" class="record-timeline">
            <ElTimelineItem v-for="event in events" :key="event.eventId" :timestamp="formatDateTime(event.eventAt)" placement="top" :type="event.toStatus ? 'primary' : 'info'">
              <article class="timeline-event">
                <div><strong>{{ eventLabel(event.eventType) }}</strong><span>{{ event.actorName || '系统' }}<template v-if="event.node"> / {{ event.node }}</template></span></div>
                <div v-if="event.toStatus && event.toStatus !== event.fromStatus" class="timeline-status-change">
                  <ElTag v-if="event.fromStatus" :type="emergencyStatusType(event.fromStatus)" effect="plain">{{ emergencyStatusLabel(event.fromStatus) }}</ElTag>
                  <ArrowRight />
                  <ElTag :type="emergencyStatusType(event.toStatus)" effect="light">{{ emergencyStatusLabel(event.toStatus) }}</ElTag>
                </div>
                <p v-if="event.note">{{ event.note }}</p>
              </article>
            </ElTimelineItem>
          </ElTimeline>
          <ElEmpty v-else :image-size="60" description="暂无事件记录" />
        </section>
      </div>
    </EmisDrawer>

    <EmisDialog v-model="transitionOpen" title="确认状态流转" width="min(520px, 94vw)" destroy-on-close>
      <ElAlert
        :title="`${emergencyStatusLabel(selectedRecord?.status || '')} → ${emergencyStatusLabel(transitionForm.targetStatus)}`"
        type="warning"
        :closable="false"
        show-icon
      />
      <ElForm label-position="top" class="transition-form">
        <ElFormItem label="流转后节点"><ElInput v-model="transitionForm.currentNode" maxlength="100" /></ElFormItem>
        <ElFormItem label="流转说明"><ElInput v-model="transitionForm.note" type="textarea" :rows="3" maxlength="2000" show-word-limit /></ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="transitionOpen = false">取消</ElButton><ElButton type="primary" :loading="transitionSaving" @click="submitTransition">确认流转</ElButton></template>
    </EmisDialog>
  </div>
</template>

<style scoped>
.emergency-workspace { --emergency-accent: #d75a3c; --emergency-flow: #247b78; }
.emergency-page-heading { min-height: 64px; }
.emergency-page-heading p { max-width: 72ch; color: #63717c; font-size: 13px; }
.heading-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 8px; }

.emergency-module-rail { display: grid; grid-template-columns: repeat(6, minmax(112px, 1fr)); margin-bottom: 12px; overflow: hidden; border: 1px solid #d9dfe3; border-radius: 6px; background: #fff; }
.emergency-module-rail button { position: relative; display: grid; min-width: 0; min-height: 62px; align-content: center; gap: 3px; padding: 8px 12px; border: 0; border-right: 1px solid #e4e8eb; color: #5a6873; background: transparent; text-align: left; cursor: pointer; }
.emergency-module-rail button:last-child { border-right: 0; }
.emergency-module-rail button:hover { background: #f7f9fa; }
.emergency-module-rail button:focus-visible { z-index: 1; outline: 2px solid #d75a3c; outline-offset: -2px; }
.emergency-module-rail button.active { color: #21343d; background: #f2f8f7; box-shadow: inset 0 -3px #247b78; }
.emergency-module-rail span { overflow: hidden; font-size: 12px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.emergency-module-rail strong { color: #263944; font-size: 18px; line-height: 20px; }
.emergency-module-rail small { color: #b34232; font-size: 11px; }
.rail-skeleton { width: 36px; height: 18px; }

.emergency-toolbar { display: flex; min-width: 0; align-items: center; gap: 8px; margin-bottom: 12px; padding: 10px 12px; border: 1px solid #dfe4e8; border-radius: 6px; background: #fff; }
.filter-keyword { width: min(360px, 34vw); }
.filter-select { width: 150px; }
.toolbar-total { margin-left: auto; color: #687580; font-size: 12px; white-space: nowrap; }

.emergency-record-surface { min-height: 320px; border: 1px solid #dfe4e8; border-radius: 6px; background: #fff; }
.emergency-table-skeleton { padding: 20px; }
.emergency-desktop-table :deep(.el-table) { --el-table-header-bg-color: #f5f7f8; --el-table-row-hover-bg-color: #f6faf9; --el-table-border-color: #e7ebee; font-size: 12px; }
.emergency-desktop-table :deep(.el-table th.el-table__cell) { height: 40px; color: #53616c; font-weight: 650; }
.emergency-desktop-table :deep(.el-table td.el-table__cell) { padding: 7px 0; }
.patient-cell, .stacked-cell { display: grid; min-width: 0; gap: 3px; }
.patient-cell strong, .stacked-cell strong { overflow: hidden; color: #26343e; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.patient-cell span, .stacked-cell span { overflow: hidden; color: #73808a; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.stacked-cell span.overdue { color: #b43f30; font-weight: 650; }
.record-title-button { display: block; max-width: 100%; overflow: hidden; padding: 0; border: 0; color: #255f70; background: transparent; font-weight: 650; text-align: left; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.record-title-button:hover { color: #b94f35; text-decoration: underline; }
.emergency-desktop-table code { display: block; margin-top: 3px; overflow: hidden; color: #7a858e; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.emergency-pagination { display: flex; justify-content: flex-end; padding: 10px 12px; border-top: 1px solid #e7ebee; }
.emergency-empty { min-height: 380px; }
.emergency-mobile-list { display: none; }

.emergency-state { min-height: 360px; }
.state-icon { justify-self: center; width: 34px; height: 34px; color: #b6533c; }

.record-form { padding: 0 2px 20px; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 16px; }
.form-wide { grid-column: 1 / -1; }
.record-form :deep(.el-select), .record-form :deep(.el-date-editor), .record-form :deep(.el-input-number) { width: 100%; }
.patient-option, .user-option { display: grid; gap: 2px; line-height: 1.2; }
.patient-option span, .user-option span { color: #75818b; font-size: 11px; }
.selected-patient { margin: -2px 0 16px; }

.detail-drawer-heading { display: flex; width: 100%; min-width: 0; align-items: center; justify-content: space-between; gap: 16px; padding-right: 18px; }
.detail-drawer-heading > div { display: grid; min-width: 0; gap: 4px; }
.detail-drawer-heading strong { overflow: hidden; color: #fff; font-size: 16px; text-overflow: ellipsis; white-space: nowrap; }
.detail-drawer-heading span { color: rgb(255 255 255 / 78%); font-size: 12px; }
.detail-content { min-width: 0; }
.detail-status-line { display: flex; min-width: 0; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.detail-status-line code { color: #687681; font-size: 11px; }
.detail-overdue { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; color: #b43f30; font-size: 12px; font-weight: 650; }
.detail-overdue svg { width: 15px; height: 15px; }
.record-descriptions { margin-bottom: 18px; }
.record-descriptions :deep(.el-descriptions__label) { width: 92px; color: #687580; font-size: 12px; }
.record-descriptions :deep(.el-descriptions__content) { color: #2f3d47; font-size: 12px; }
.detail-section { padding: 16px 0; border-top: 1px solid #e4e8eb; }
.detail-section h2 { margin: 0 0 12px; color: #293842; font-size: 14px; letter-spacing: 0; }
.detail-section-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.detail-section-heading h2 { margin: 0; }
.detail-section-heading > span { color: #71808a; font-size: 12px; }
.detail-property-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; border: 1px solid #e2e7ea; border-radius: 5px; }
.detail-property-grid div { min-width: 0; padding: 11px 12px; border-right: 1px solid #e8ecef; border-bottom: 1px solid #e8ecef; }
.detail-property-grid div:nth-child(2n) { border-right: 0; }
.detail-property-grid dt { color: #77838c; font-size: 11px; }
.detail-property-grid dd { margin: 4px 0 0; overflow-wrap: anywhere; color: #2d3b45; font-size: 13px; }
.transition-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.terminal-status-note { color: #74808a; font-size: 12px; }
.event-composer { display: grid; gap: 10px; margin-bottom: 18px; padding: 12px; border: 1px solid #dce4e7; border-radius: 5px; background: #f7f9f9; }
.event-form-grid { display: grid; grid-template-columns: minmax(150px, .7fr) minmax(180px, 1fr); gap: 10px; }
.event-form-actions { display: flex; justify-content: flex-end; gap: 8px; }
.record-timeline { padding: 6px 4px 0; }
.timeline-event { display: grid; gap: 8px; padding: 0 0 8px; }
.timeline-event > div:first-child { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.timeline-event strong { color: #2c3a44; font-size: 13px; }
.timeline-event span { color: #7a858d; font-size: 11px; }
.timeline-event p { margin: 0; color: #46545e; font-size: 12px; line-height: 1.6; white-space: pre-wrap; }
.timeline-status-change { display: flex; align-items: center; gap: 7px; }
.timeline-status-change svg { width: 14px; height: 14px; color: #85919a; }
.transition-form { margin-top: 16px; }

@media (max-width: 1180px) {
  .emergency-module-rail { grid-template-columns: repeat(3, minmax(120px, 1fr)); }
  .emergency-module-rail button:nth-child(3) { border-right: 0; }
  .emergency-module-rail button:nth-child(-n+3) { border-bottom: 1px solid #e4e8eb; }
  .filter-keyword { width: min(300px, 30vw); }
}

@media (max-width: 760px) {
  .emergency-page-heading { min-height: 0; }
  .heading-actions { justify-content: space-between; }
  .emergency-module-rail { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .emergency-module-rail button:nth-child(3) { border-right: 1px solid #e4e8eb; }
  .emergency-module-rail button:nth-child(2n) { border-right: 0; }
  .emergency-module-rail button:nth-child(-n+4) { border-bottom: 1px solid #e4e8eb; }
  .emergency-toolbar { align-items: stretch; flex-wrap: wrap; }
  .filter-keyword { width: 100%; }
  .filter-select { flex: 1 1 130px; width: auto; }
  .toolbar-total { display: flex; flex: 1 0 100%; justify-content: flex-end; }
  .emergency-desktop-table { display: none; }
  .emergency-mobile-list { display: grid; }
  .emergency-mobile-record { display: grid; gap: 9px; padding: 12px; border-bottom: 1px solid #e6eaed; }
  .emergency-mobile-record:last-child { border-bottom: 0; }
  .emergency-mobile-record.overdue { background: #fff8f6; }
  .mobile-record-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  .mobile-record-head > div { display: grid; gap: 3px; }
  .mobile-record-head strong { color: #26353f; font-size: 14px; }
  .mobile-record-head span { color: #74808a; font-size: 11px; }
  .mobile-record-title { padding: 0; border: 0; color: #255f70; background: transparent; font-size: 13px; font-weight: 650; text-align: left; }
  .mobile-record-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; color: #687680; font-size: 11px; }
  .emergency-pagination { justify-content: center; overflow: hidden; }
  .emergency-pagination :deep(.el-pagination__total), .emergency-pagination :deep(.el-pagination__sizes) { display: none; }
  .form-grid, .detail-property-grid, .event-form-grid { grid-template-columns: minmax(0, 1fr); }
  .detail-property-grid div, .detail-property-grid div:nth-child(2n) { border-right: 0; }
  .record-descriptions :deep(.el-descriptions__body) { overflow-x: auto; }
  .detail-section-heading { align-items: flex-start; flex-direction: column; }
}

@media (prefers-reduced-motion: reduce) {
  .emergency-module-rail button, .record-title-button { transition: none; }
}
</style>
