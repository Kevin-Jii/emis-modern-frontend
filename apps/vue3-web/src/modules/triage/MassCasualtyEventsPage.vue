<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn
} from 'element-plus';
import {EmisDrawer, type PaginationModel} from '@emis/ui-vue';
import type {AuthUser} from '@emis/shared-store';
import RegistrationListFrame from '../registration/RegistrationListFrame.vue';
import MassCasualtyCoordinationsDrawer from './MassCasualtyCoordinationsDrawer.vue';
import MassCasualtyMembersDrawer from './MassCasualtyMembersDrawer.vue';
import MassCasualtyStatisticsDrawer from './MassCasualtyStatisticsDrawer.vue';
import {
  createMassCasualtyEvent,
  deleteMassCasualtyEvent,
  getMassCasualtyEventTypes,
  listMassCasualtyEvents,
  optionLabel,
  optionValue,
  updateMassCasualtyEvent,
  type DictionaryOption,
  type MassCasualtyEvent,
  type TriageApiContext
} from './triage-api';

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

type EventForm = {
  occurredAt: string;
  eventTypeCode: string;
  location: string;
  content: string;
  version: number;
};

const props = defineProps<Props>();
const apiContext = computed<TriageApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const filters = reactive({condition: '', pageNum: 1, pageSize: 20});
const rows = ref<MassCasualtyEvent[]>([]);
const total = ref(0);
const eventTypeOptions = ref<DictionaryOption[]>([]);
const loading = ref(false);
const saving = ref(false);
const errorMessage = ref('');
const formError = ref('');
const drawer = ref(false);
const editingId = ref(0);
const formRef = ref();
const selectedEvent = ref<MassCasualtyEvent | null>(null);
const membersOpen = ref(false);
const coordinationsOpen = ref(false);
const statisticsOpen = ref(false);

function formatDateTime(date: Date) {
  const parts = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ];
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map(value => String(value).padStart(2, '0'));
  return `${parts[0]}-${parts[1]}-${parts[2]} ${time.join(':')}`;
}

function createForm(): EventForm {
  return {
    occurredAt: formatDateTime(new Date()),
    eventTypeCode: '',
    location: '',
    content: '',
    version: 0
  };
}

const form = reactive<EventForm>(createForm());
const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: value => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize;
  }
});
const drawerTitle = computed(() => (editingId.value ? '编辑群伤事件' : '新增群伤事件'));

const formRules = {
  occurredAt: [{required: true, message: '请选择事件时间', trigger: 'change'}],
  eventTypeCode: [{required: true, message: '请选择或填写事件类型', trigger: 'change'}],
  location: [{required: true, message: '请填写事件地点', trigger: 'blur'}]
};

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

async function loadData() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listMassCasualtyEvents(apiContext.value, {
      condition: filters.condition,
      pageNum: filters.pageNum,
      pageSize: filters.pageSize
    });
    rows.value = result.rows;
    total.value = result.total;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    errorMessage.value = errorText(error, '群伤事件列表请求失败');
  } finally {
    loading.value = false;
  }
}

async function loadEventTypes() {
  try {
    eventTypeOptions.value = await getMassCasualtyEventTypes(apiContext.value);
  } catch (error) {
    eventTypeOptions.value = [];
    errorMessage.value = errorText(error, '事件类型字典请求失败');
  }
}

function query() {
  filters.pageNum = 1;
  void loadData();
}

function updatePage(value: PaginationModel) {
  filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
  filters.pageSize = value.pageSize;
  void loadData();
}

function resetForm(row?: MassCasualtyEvent) {
  Object.assign(form, createForm(), row ? {
    occurredAt: row.occurredAt,
    eventTypeCode: row.eventTypeCode,
    location: row.location,
    content: row.content,
    version: row.version
  } : {});
  editingId.value = row?.id || 0;
  formError.value = '';
}

function openForm(row?: MassCasualtyEvent) {
  resetForm(row);
  drawer.value = true;
}

function openEventForm(row: unknown) {
  openForm(row as MassCasualtyEvent);
}

function closeForm() {
  if (saving.value) return;
  drawer.value = false;
  formError.value = '';
}

function beforeClose(done: () => void) {
  if (saving.value) return;
  formError.value = '';
  done();
}

async function save() {
  if (saving.value) return;
  const valid = await formRef.value?.validate().catch(() => false);
  if (valid === false) return;

  saving.value = true;
  formError.value = '';
  try {
    const payload = {
      occurredAt: form.occurredAt,
      eventTypeCode: form.eventTypeCode,
      location: form.location,
      content: form.content,
      version: form.version
    };
    if (editingId.value) {
      await updateMassCasualtyEvent(apiContext.value, editingId.value, payload);
      ElMessage.success('群伤事件已更新');
    } else {
      await createMassCasualtyEvent(apiContext.value, payload);
      ElMessage.success('群伤事件已新增');
    }
    drawer.value = false;
    await loadData();
  } catch (error) {
    formError.value = errorText(error, '群伤事件保存失败');
  } finally {
    saving.value = false;
  }
}

async function remove(row: MassCasualtyEvent) {
  try {
    await ElMessageBox.confirm('删除后无法恢复，确认删除这条群伤事件吗？', '删除确认', {type: 'warning'});
    await deleteMassCasualtyEvent(apiContext.value, row.id, row.version);
    ElMessage.success('群伤事件已删除');
    if (rows.value.length === 1 && filters.pageNum > 1) filters.pageNum -= 1;
    await loadData();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    errorMessage.value = errorText(error, '群伤事件删除失败');
  }
}

function removeEvent(row: unknown) {
  void remove(row as MassCasualtyEvent);
}

function eventTypeLabel(code: unknown) {
  const option = eventTypeOptions.value.find(item => optionValue(item) === String(code ?? ''));
  return option ? optionLabel(option) : String(code ?? '-');
}

function eventTitle(row: MassCasualtyEvent) {
  return `${eventTypeLabel(row.eventTypeCode)} ${row.location}`.trim();
}

function eventFromRow(row: unknown) {
  return row as MassCasualtyEvent;
}

function openMembers(row: unknown) {
  selectedEvent.value = eventFromRow(row);
  membersOpen.value = true;
}

function openCoordinations(row: unknown) {
  selectedEvent.value = eventFromRow(row);
  coordinationsOpen.value = true;
}

function openStatistics() {
  statisticsOpen.value = true;
}

onMounted(() => {
  void Promise.all([loadEventTypes(), loadData()]);
});
</script>

<template>
  <RegistrationListFrame
    title="预检分诊群伤事件"
    description="登记急诊现场群伤事件，维护事件时间、类型、地点和现场内容。"
    :loading="loading"
    :error-message="errorMessage"
    :page-config="pageConfig"
    @update:page-config="updatePage"
  >
    <template #heading-actions>
      <ElButton type="primary" plain @click="openForm()">新增事件</ElButton>
    </template>

    <template #filters>
      <ElInput
        v-model="filters.condition"
        class="toolbar-wide"
        clearable
        placeholder="事件类型、地点或内容"
        @keyup.enter="query"
      />
      <ElButton type="primary" @click="query">查询</ElButton>
      <ElButton @click="filters.condition = ''; query()">重置</ElButton>
    </template>

    <ElTable :data="rows" border stripe row-key="id" empty-text="暂无群伤事件">
      <ElTableColumn type="index" label="#" width="52" />
      <ElTableColumn prop="occurredAt" label="时间" min-width="155" />
      <ElTableColumn label="事件类型" min-width="120" show-overflow-tooltip>
        <template #default="{row}">{{ eventTypeLabel(row.eventTypeCode) }}</template>
      </ElTableColumn>
      <ElTableColumn prop="location" label="地点" min-width="130" show-overflow-tooltip />
      <ElTableColumn prop="content" label="事件内容" min-width="220" show-overflow-tooltip />
      <ElTableColumn prop="batchCount" label="批数" width="72" />
      <ElTableColumn prop="peopleCount" label="总人数" width="82" />
      <ElTableColumn label="操作" fixed="right" width="280">
        <template #default="{row}">
          <ElButton link type="primary" @click="openMembers(row)">人员查看</ElButton>
          <ElButton link type="primary" @click="openCoordinations(row)">事件协调</ElButton>
          <ElButton link type="primary" @click="openEventForm(row)">编辑</ElButton>
          <ElButton link type="danger" @click="removeEvent(row)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>

    <template #footer-actions>
      <ElButton link type="primary" @click="openStatistics">统计</ElButton>
    </template>
  </RegistrationListFrame>

  <MassCasualtyMembersDrawer
    v-model="membersOpen"
    :context="apiContext"
    :event-id="selectedEvent?.id || 0"
    :event-title="selectedEvent ? eventTitle(selectedEvent) : ''"
    @changed="loadData"
  />
  <MassCasualtyCoordinationsDrawer
    v-model="coordinationsOpen"
    :context="apiContext"
    :event-id="selectedEvent?.id || 0"
    :event-title="selectedEvent ? eventTitle(selectedEvent) : ''"
  />
  <MassCasualtyStatisticsDrawer
    v-model="statisticsOpen"
    :context="apiContext"
  />

  <EmisDrawer v-model="drawer" :title="drawerTitle" size="460px" :before-close="beforeClose">
    <ElAlert v-if="formError" class="mass-casualty-form-alert" type="error" :closable="false" :title="formError" />
    <ElForm ref="formRef" :model="form" :rules="formRules" label-position="top" class="mass-casualty-form">
      <ElFormItem label="事件时间" prop="occurredAt">
        <ElDatePicker
          v-model="form.occurredAt"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择事件时间"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="事件类型" prop="eventTypeCode">
        <ElSelect
          v-model="form.eventTypeCode"
          filterable
          allow-create
          default-first-option
          clearable
          placeholder="请选择或填写事件类型"
          style="width: 100%"
        >
          <ElOption
            v-for="option in eventTypeOptions"
            :key="optionValue(option)"
            :label="optionLabel(option)"
            :value="optionValue(option)"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="事件地点" prop="location">
        <ElInput v-model="form.location" maxlength="255" show-word-limit placeholder="填写事件发生地点" />
      </ElFormItem>
      <ElFormItem label="事件内容" prop="content">
        <ElInput
          v-model="form.content"
          type="textarea"
          :rows="7"
          maxlength="5000"
          show-word-limit
          placeholder="记录现场情况和处置背景"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <div class="mass-casualty-drawer-footer">
        <ElButton @click="closeForm">取消</ElButton>
        <ElButton type="primary" :loading="saving" @click="save">保存</ElButton>
      </div>
    </template>
  </EmisDrawer>
</template>

<style scoped>
.mass-casualty-form-alert { margin-bottom: 14px; }
.mass-casualty-form { padding: 2px 2px 20px; }
.mass-casualty-form :deep(.el-form-item) { margin-bottom: 18px; }
.mass-casualty-drawer-footer { display: flex; justify-content: flex-end; gap: 8px; }

</style>
