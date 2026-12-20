<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {useRoute} from 'vue-router';
import {
  ElAlert,
  ElButton,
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
import {EmisDialog, Pagination, type PaginationModel} from '@emis/ui-vue';
import {
  EmergencyCoordinationApiError,
  appendEmergencyCoordinationEvent,
  createEmergencyCoordinationRecord,
  listEmergencyCoordinationEvents,
  listEmergencyCoordinationRecords,
  transitionEmergencyCoordinationRecord,
  updateEmergencyCoordinationRecord,
  type EmergencyCoordinationApiContext,
  type EmergencyCoordinationEvent,
  type EmergencyCoordinationPermissions,
  type EmergencyCoordinationRecord
} from './emergency-coordination-api';
import {
  emergencyNextStatuses,
  emergencyStatusLabel,
  emergencyStatuses,
  emergencyWorkspaceByKey,
  emergencyWorkspaceByPath
} from './emergency-coordination-contract';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

const route = useRoute();
const workspace = computed(() => emergencyWorkspaceByPath(route.path) || emergencyWorkspaceByKey(String(route.meta.componentKey || '')));
const filters = reactive({keyword: '', status: '', emgSeq: '', priority: ''});
const rows = ref<EmergencyCoordinationRecord[]>([]);
const permissions = ref<EmergencyCoordinationPermissions>({canQuery: false, canCreate: false, canUpdate: false});
const pageNum = ref(1);
const pageSize = ref(20);
const total = ref(0);
const isLoading = ref(false);
const errorMessage = ref('');
const selected = ref<EmergencyCoordinationRecord | null>(null);
const events = ref<EmergencyCoordinationEvent[]>([]);
const dialogMode = ref<'create' | 'edit' | 'transition' | 'event' | null>(null);
const isSaving = ref(false);
const formError = ref('');
const form = reactive({
  emgSeq: '',
  title: '',
  priority: 3,
  currentNode: '',
  location: '',
  assignedUserId: '',
  dueAt: '',
  targetStatus: '',
  eventType: 'NOTE',
  note: ''
});

const apiContext = computed<EmergencyCoordinationApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: pageNum.value, pageSize: pageSize.value}),
  set: value => {
    pageNum.value = value.currentPage ?? value.pageNum ?? 1;
    pageSize.value = value.pageSize ?? pageSize.value;
  }
});
const statusOptions = computed(() => workspace.value ? emergencyStatuses(workspace.value.kind) : []);
const nextStatusOptions = computed(() => selected.value && workspace.value
  ? emergencyNextStatuses(workspace.value.kind, selected.value.status)
  : []);
const dialogOpen = computed({
  get: () => dialogMode.value !== null,
  set: value => {
    if (!value) closeDialog();
  }
});
const dialogTitle = computed(() => {
  if (dialogMode.value === 'edit') return '编辑记录';
  if (dialogMode.value === 'transition') return '状态流转';
  if (dialogMode.value === 'event') return '追加时间轴';
  return '新增记录';
});

function errorText(error: unknown, fallback: string) {
  if (error instanceof EmergencyCoordinationApiError && error.status === 403) return error.message || '当前账号没有该协同模块权限';
  if (error instanceof EmergencyCoordinationApiError && error.status === 409) return '数据已被其他用户修改，请刷新后重试';
  return error instanceof Error ? error.message : fallback;
}

function recordFromRow(row: unknown) {
  return row as EmergencyCoordinationRecord;
}

async function loadRecords() {
  if (!workspace.value) {
    errorMessage.value = '未识别的急诊协同页面';
    return;
  }
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const page = await listEmergencyCoordinationRecords(apiContext.value, workspace.value.resource, {
      keyword: filters.keyword,
      status: filters.status,
      emgSeq: filters.emgSeq,
      priority: filters.priority,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    });
    rows.value = page.rows;
    total.value = page.total;
    permissions.value = page.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    errorMessage.value = errorText(error, '急诊协同记录加载失败');
  } finally {
    isLoading.value = false;
  }
}

async function openRecord(record: EmergencyCoordinationRecord) {
  if (!workspace.value) return;
  selected.value = record;
  try {
    events.value = await listEmergencyCoordinationEvents(apiContext.value, workspace.value.resource, record.recordId);
  } catch (error) {
    events.value = [];
    errorMessage.value = errorText(error, '时间轴加载失败');
  }
}

function resetForm() {
  form.emgSeq = '';
  form.title = '';
  form.priority = 3;
  form.currentNode = '';
  form.location = '';
  form.assignedUserId = '';
  form.dueAt = '';
  form.targetStatus = '';
  form.eventType = 'NOTE';
  form.note = '';
}

function openCreateDialog() {
  selected.value = null;
  resetForm();
  formError.value = '';
  dialogMode.value = 'create';
}

function openEditDialog(record: EmergencyCoordinationRecord) {
  selected.value = record;
  form.emgSeq = String(record.emgSeq);
  form.title = record.title;
  form.priority = record.priority;
  form.currentNode = record.currentNode;
  form.location = record.location;
  form.assignedUserId = record.assignedUserId ? String(record.assignedUserId) : '';
  form.dueAt = record.dueAt || '';
  formError.value = '';
  dialogMode.value = 'edit';
}

function openTransitionDialog(record: EmergencyCoordinationRecord) {
  selected.value = record;
  form.targetStatus = '';
  form.currentNode = record.currentNode;
  form.note = '';
  formError.value = '';
  dialogMode.value = 'transition';
}

function openEventDialog(record: EmergencyCoordinationRecord) {
  selected.value = record;
  form.eventType = 'NOTE';
  form.currentNode = record.currentNode;
  form.note = '';
  formError.value = '';
  dialogMode.value = 'event';
}

function closeDialog() {
  dialogMode.value = null;
  formError.value = '';
}

async function saveDialog() {
  if (!workspace.value) return;
  isSaving.value = true;
  formError.value = '';
  try {
    if (dialogMode.value === 'create') {
      const emgSeq = Number(form.emgSeq);
      if (!Number.isInteger(emgSeq) || emgSeq <= 0 || !form.title.trim()) {
        formError.value = '就诊序号和标题不能为空';
        return;
      }
      await createEmergencyCoordinationRecord(apiContext.value, workspace.value.resource, {
        emgSeq,
        title: form.title.trim(),
        priority: Number(form.priority || 3),
        currentNode: form.currentNode.trim(),
        location: form.location.trim(),
        assignedUserId: form.assignedUserId ? Number(form.assignedUserId) : undefined,
        dueAt: form.dueAt.trim() || undefined
      });
      ElMessage.success('记录已新增');
    } else if (dialogMode.value === 'edit' && selected.value) {
      await updateEmergencyCoordinationRecord(apiContext.value, workspace.value.resource, selected.value.recordId, {
        title: form.title.trim(),
        priority: Number(form.priority || 3),
        currentNode: form.currentNode.trim(),
        location: form.location.trim(),
        assignedUserId: form.assignedUserId ? Number(form.assignedUserId) : undefined,
        dueAt: form.dueAt.trim() || undefined,
        version: selected.value.version
      });
      ElMessage.success('记录已更新');
    } else if (dialogMode.value === 'transition' && selected.value) {
      if (!form.targetStatus) {
        formError.value = '请选择目标状态';
        return;
      }
      const updated = await transitionEmergencyCoordinationRecord(apiContext.value, workspace.value.resource, selected.value.recordId, {
        targetStatus: form.targetStatus,
        currentNode: form.currentNode.trim(),
        note: form.note.trim(),
        version: selected.value.version
      });
      selected.value = updated;
      ElMessage.success('状态已流转');
    } else if (dialogMode.value === 'event' && selected.value) {
      if (!form.eventType.trim()) {
        formError.value = '事件类型不能为空';
        return;
      }
      await appendEmergencyCoordinationEvent(apiContext.value, workspace.value.resource, selected.value.recordId, {
        eventType: form.eventType.trim(),
        node: form.currentNode.trim(),
        note: form.note.trim(),
        version: selected.value.version
      });
      ElMessage.success('时间轴已追加');
    }
    closeDialog();
    await loadRecords();
    if (selected.value) await openRecord(selected.value);
  } catch (error) {
    formError.value = errorText(error, '保存失败');
  } finally {
    isSaving.value = false;
  }
}

function handlePageChange(page: number) {
  pageNum.value = page;
  void loadRecords();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  void loadRecords();
}

watch(() => [props.projectId, route.path], () => {
  pageNum.value = 1;
  selected.value = null;
  events.value = [];
  void loadRecords();
});

onMounted(() => {
  void loadRecords();
});
</script>

<template>
  <section class="coordination-page">
    <header class="coordination-header">
      <h1>{{ workspace?.title || '急诊协同' }}</h1>
      <p>记录来自项目级急诊协同接口。状态变化通过版本化流转完成，不提供物理删除。</p>
    </header>
    <section class="coordination-toolbar" aria-label="协同记录筛选">
      <ElInput v-model="filters.keyword" clearable placeholder="标题、患者或编码" @keyup.enter="loadRecords" />
      <ElInput v-model="filters.emgSeq" clearable placeholder="就诊序号" />
      <ElSelect v-model="filters.status" clearable placeholder="状态">
        <ElOption v-for="option in statusOptions" :key="option.value" v-bind="option" />
      </ElSelect>
      <ElButton type="primary" @click="loadRecords">查询</ElButton>
      <ElButton v-if="permissions.canCreate" type="primary" @click="openCreateDialog">新增</ElButton>
    </section>
    <ElAlert v-if="errorMessage" class="coordination-alert" type="error" :closable="false" :title="errorMessage" />
    <div v-if="isLoading" class="coordination-state" role="status">正在加载协同记录</div>
    <div v-else-if="rows.length === 0" class="coordination-state">
      <strong>暂无协同记录</strong>
      <span>当前筛选条件下没有记录，可由有权用户按真实就诊序号新增。</span>
    </div>
    <ElTable v-else class="coordination-table" :data="rows" row-key="recordId" stripe border @row-click="openRecord">
      <ElTableColumn prop="recordCode" label="编码" min-width="120" />
      <ElTableColumn prop="title" label="标题" min-width="160" />
      <ElTableColumn prop="patientName" label="患者" min-width="100" />
      <ElTableColumn prop="emgSeq" label="就诊序号" width="110" />
      <ElTableColumn label="状态" width="110">
        <template #default="scope">
          <ElTag size="small">{{ emergencyStatusLabel(recordFromRow(scope.row).status) }}</ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="priority" label="优先级" width="80" />
      <ElTableColumn prop="location" label="位置" min-width="120" />
      <ElTableColumn prop="currentNode" label="当前节点" min-width="120" />
      <ElTableColumn label="操作" width="220" fixed="right">
        <template #default="scope">
          <ElButton link type="primary" :disabled="!permissions.canUpdate" @click.stop="openEditDialog(recordFromRow(scope.row))">编辑</ElButton>
          <ElButton link type="primary" :disabled="!permissions.canUpdate" @click.stop="openTransitionDialog(recordFromRow(scope.row))">流转</ElButton>
          <ElButton link type="primary" :disabled="!permissions.canUpdate" @click.stop="openEventDialog(recordFromRow(scope.row))">记事</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
    <Pagination
      v-if="total > 0"
      v-model="pageConfig"
      :page-sizes="[10, 20, 50, 100]"
      @turning-page="handlePageChange"
      @turning-size="handlePageSizeChange"
    />
    <section v-if="selected" class="coordination-timeline">
      <h2>{{ selected.title }} 时间轴</h2>
      <p v-if="events.length === 0">当前记录还没有时间轴事件。</p>
      <ol v-else>
        <li v-for="event in events" :key="event.eventId">
          <strong>{{ event.eventType }}</strong>
          <span>{{ event.eventAt }} · {{ event.actorName }}</span>
          <span v-if="event.fromStatus || event.toStatus">{{ emergencyStatusLabel(event.fromStatus || '') }} → {{ emergencyStatusLabel(event.toStatus || '') }}</span>
          <span v-if="event.note">{{ event.note }}</span>
        </li>
      </ol>
    </section>
    <EmisDialog v-model="dialogOpen" :title="dialogTitle" width="520px" :close-on-click-modal="false">
      <ElAlert v-if="formError" type="error" :closable="false" :title="formError" />
      <ElForm label-position="top">
        <ElFormItem v-if="dialogMode === 'create'" label="就诊序号" required>
          <ElInput v-model="form.emgSeq" />
        </ElFormItem>
        <ElFormItem v-if="dialogMode === 'create' || dialogMode === 'edit'" label="标题" required>
          <ElInput v-model="form.title" maxlength="200" />
        </ElFormItem>
        <ElFormItem v-if="dialogMode === 'create' || dialogMode === 'edit'" label="优先级">
          <ElSelect v-model="form.priority">
            <ElOption v-for="value in [1, 2, 3, 4, 5]" :key="value" :label="String(value)" :value="value" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem v-if="dialogMode !== 'event'" label="当前节点">
          <ElInput v-model="form.currentNode" maxlength="100" />
        </ElFormItem>
        <ElFormItem v-if="dialogMode === 'create' || dialogMode === 'edit'" label="位置">
          <ElInput v-model="form.location" maxlength="150" />
        </ElFormItem>
        <ElFormItem v-if="dialogMode === 'create' || dialogMode === 'edit'" label="负责人用户 ID">
          <ElInput v-model="form.assignedUserId" />
        </ElFormItem>
        <ElFormItem v-if="dialogMode === 'create' || dialogMode === 'edit'" label="期限">
          <ElInput v-model="form.dueAt" placeholder="YYYY-MM-DD HH:mm:ss" />
        </ElFormItem>
        <ElFormItem v-if="dialogMode === 'transition'" label="目标状态" required>
          <ElSelect v-model="form.targetStatus">
            <ElOption v-for="option in nextStatusOptions" :key="option.value" v-bind="option" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem v-if="dialogMode === 'event'" label="事件类型" required>
          <ElInput v-model="form.eventType" maxlength="64" />
        </ElFormItem>
        <ElFormItem v-if="dialogMode === 'event'" label="节点">
          <ElInput v-model="form.currentNode" maxlength="100" />
        </ElFormItem>
        <ElFormItem v-if="dialogMode === 'transition' || dialogMode === 'event'" label="说明">
          <ElInput v-model="form.note" type="textarea" :rows="3" maxlength="2000" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="closeDialog">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="saveDialog">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.coordination-page { display: flex; min-height: 100%; flex-direction: column; background: #f8fafc; color: #172033; }
.coordination-header { padding: 16px 22px 0; }
.coordination-header h1 { margin: 0; font-size: 18px; }
.coordination-header p { margin: 4px 0 0; color: #64748b; font-size: 12px; }
.coordination-toolbar { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 22px; }
.coordination-toolbar :deep(.el-input), .coordination-toolbar :deep(.el-select) { width: 180px; }
.coordination-alert { margin: 0 22px 12px; }
.coordination-state { display: grid; min-height: 220px; place-items: center; align-content: center; gap: 8px; color: #64748b; text-align: center; }
.coordination-table { width: calc(100% - 44px); margin: 0 22px 12px; }
.coordination-timeline { margin: 8px 22px 22px; padding: 16px; background: #fff; border: 1px solid #e2e8f0; }
.coordination-timeline h2 { margin: 0 0 8px; font-size: 15px; }
.coordination-timeline ol { margin: 0; padding-left: 18px; display: grid; gap: 8px; }
.coordination-timeline li { display: grid; gap: 2px; color: #475569; font-size: 13px; }
</style>
