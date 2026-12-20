<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {EmisDialog, Pagination, type PaginationModel} from '@emis/ui-vue';
import {
  KnowledgeDictionaryApiError,
  createKnowledgeDictionaryEntry,
  deleteKnowledgeDictionaryEntry,
  exportKnowledgeDictionary,
  importKnowledgeDictionary,
  listKnowledgeDictionary,
  updateKnowledgeDictionaryEntry,
  type KnowledgeDictionaryApiContext,
  type KnowledgeDictionaryEntry,
  type KnowledgeDictionaryInput,
  type KnowledgeDictionaryKind,
  type KnowledgeDictionaryPermissions
} from './knowledge-dictionary-api';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  kind: KnowledgeDictionaryKind;
  title: string;
}>();

const statusOptions = [
  {label: '全部状态', value: ''},
  {label: '启用', value: '0'},
  {label: '停用', value: '1'}
];

const filters = reactive({keyword: '', status: ''});
const entries = ref<KnowledgeDictionaryEntry[]>([]);
const permissions = ref<KnowledgeDictionaryPermissions>({read: false, create: false, update: false, delete: false});
const pageNum = ref(1);
const pageSize = ref(20);
const total = ref(0);
const isLoading = ref(false);
const errorMessage = ref('');
const dialogMode = ref<'create' | 'edit' | null>(null);
const selectedEntry = ref<KnowledgeDictionaryEntry | null>(null);
const isSaving = ref(false);
const formError = ref('');
const deletingId = ref<number | null>(null);
const isExporting = ref(false);
const isImporting = ref(false);
const importInput = ref<HTMLInputElement | null>(null);
const form = reactive<KnowledgeDictionaryInput>({
  code: '',
  name: '',
  pinyinCode: '',
  wubiCode: '',
  comment: '',
  orderNum: 0,
  status: '0'
});

const apiContext = computed<KnowledgeDictionaryApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: pageNum.value, pageSize: pageSize.value}),
  set: value => {
    pageNum.value = value.currentPage ?? value.pageNum ?? 1;
    pageSize.value = value.pageSize;
  }
});
const dialogOpen = computed({
  get: () => dialogMode.value !== null,
  set: value => {
    if (!value) closeDialog();
  }
});
const dialogTitle = computed(() => dialogMode.value === 'edit' ? `编辑${props.title}` : `新增${props.title}`);
const isPermissionDenied = computed(() => errorMessage.value.includes('权限') || errorMessage.value.includes('无权'));

function errorText(error: unknown, fallback: string) {
  if (error instanceof KnowledgeDictionaryApiError && error.status === 403) {
    return error.message || `当前账号没有${props.title}权限`;
  }
  if (error instanceof KnowledgeDictionaryApiError && error.status === 409) {
    return `${props.title}已被其他用户修改，请刷新后重试`;
  }
  return error instanceof Error ? error.message : fallback;
}

function statusLabel(status: string) {
  return status === '1' ? '停用' : '启用';
}

function entryFromRow(row: unknown) {
  return row as KnowledgeDictionaryEntry;
}

async function loadEntries() {
  if (!props.projectId) {
    errorMessage.value = '当前菜单未提供项目 ID，无法加载字典';
    return;
  }
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const page = await listKnowledgeDictionary(apiContext.value, props.kind, {
      keyword: filters.keyword,
      status: filters.status,
      page: pageNum.value,
      pageSize: pageSize.value
    });
    entries.value = page.entries;
    total.value = page.total;
    permissions.value = page.permissions;
  } catch (error) {
    entries.value = [];
    total.value = 0;
    errorMessage.value = errorText(error, `${props.title}加载失败`);
  } finally {
    isLoading.value = false;
  }
}

function queryEntries() {
  pageNum.value = 1;
  void loadEntries();
}

function resetFilters() {
  filters.keyword = '';
  filters.status = '';
  queryEntries();
}

function resetForm() {
  form.code = '';
  form.name = '';
  form.pinyinCode = '';
  form.wubiCode = '';
  form.comment = '';
  form.orderNum = 0;
  form.status = '0';
  form.version = undefined;
}

function openCreateDialog() {
  selectedEntry.value = null;
  resetForm();
  formError.value = '';
  dialogMode.value = 'create';
}

function openEditDialog(entry: KnowledgeDictionaryEntry) {
  selectedEntry.value = entry;
  form.code = entry.code;
  form.name = entry.name;
  form.pinyinCode = entry.pinyinCode || '';
  form.wubiCode = entry.wubiCode || '';
  form.comment = entry.comment || '';
  form.orderNum = entry.orderNum;
  form.status = entry.status || '0';
  form.version = entry.version;
  formError.value = '';
  dialogMode.value = 'edit';
}

function closeDialog() {
  dialogMode.value = null;
  selectedEntry.value = null;
  formError.value = '';
}

async function saveEntry() {
  if (!form.code.trim() || !form.name.trim()) {
    formError.value = '编码和名称不能为空';
    return;
  }
  isSaving.value = true;
  formError.value = '';
  try {
    const payload = {...form, code: form.code.trim(), name: form.name.trim()};
    if (dialogMode.value === 'edit' && selectedEntry.value) {
      await updateKnowledgeDictionaryEntry(apiContext.value, props.kind, selectedEntry.value.entryId, payload);
      ElMessage.success(`${props.title}已更新`);
    } else {
      await createKnowledgeDictionaryEntry(apiContext.value, props.kind, payload);
      ElMessage.success(`${props.title}已新增`);
    }
    closeDialog();
    await loadEntries();
  } catch (error) {
    formError.value = errorText(error, `${props.title}保存失败`);
  } finally {
    isSaving.value = false;
  }
}

function isMessageBoxCancel(error: unknown) {
  return error === 'cancel' || error === 'close';
}

async function removeEntry(entry: KnowledgeDictionaryEntry) {
  if (deletingId.value !== null) return;
  try {
    await ElMessageBox.confirm(`确认删除“${entry.name}（${entry.code}）”吗？`, `删除${props.title}`, {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    });
  } catch (error) {
    if (!isMessageBoxCancel(error)) errorMessage.value = errorText(error, '删除确认失败');
    return;
  }
  deletingId.value = entry.entryId;
  try {
    await deleteKnowledgeDictionaryEntry(apiContext.value, props.kind, entry.entryId);
    ElMessage.success(`${props.title}已删除`);
    await loadEntries();
  } catch (error) {
    errorMessage.value = errorText(error, `${props.title}删除失败`);
  } finally {
    deletingId.value = null;
  }
}

async function exportEntries() {
  isExporting.value = true;
  try {
    const blob = await exportKnowledgeDictionary(apiContext.value, props.kind);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${props.kind}-dictionary.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    errorMessage.value = errorText(error, `${props.title}导出失败`);
  } finally {
    isExporting.value = false;
  }
}

function chooseImportFile() {
  importInput.value?.click();
}

async function importEntries(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  isImporting.value = true;
  try {
    await importKnowledgeDictionary(apiContext.value, props.kind, file);
    ElMessage.success(`${props.title}已导入`);
    await loadEntries();
  } catch (error) {
    errorMessage.value = errorText(error, `${props.title}导入失败`);
  } finally {
    isImporting.value = false;
  }
}

function handlePageChange(page: number) {
  pageNum.value = page;
  void loadEntries();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  void loadEntries();
}

watch(() => [props.projectId, props.kind], () => {
  pageNum.value = 1;
  void loadEntries();
});

onMounted(() => {
  void loadEntries();
});
</script>

<template>
  <section class="knowledge-dictionary-page">
    <header class="knowledge-dictionary-header">
      <div>
        <h1>{{ title }}</h1>
        <p>维护当前项目的编码、名称和启用状态，数据来自项目字典接口。</p>
      </div>
    </header>

    <section class="knowledge-dictionary-toolbar" :aria-label="`${title}筛选`">
      <ElInput v-model="filters.keyword" clearable placeholder="编码、名称或拼音" @keyup.enter="queryEntries" />
      <ElSelect v-model="filters.status" clearable placeholder="状态">
        <ElOption v-for="option in statusOptions" :key="option.value || 'all'" v-bind="option" />
      </ElSelect>
      <ElButton type="primary" @click="queryEntries">查询</ElButton>
      <ElButton @click="resetFilters">重置</ElButton>
      <ElButton v-if="permissions.create" type="primary" @click="openCreateDialog">新增</ElButton>
      <ElButton :loading="isExporting" @click="exportEntries">导出</ElButton>
      <ElButton v-if="permissions.update" :loading="isImporting" @click="chooseImportFile">导入</ElButton>
      <input ref="importInput" class="knowledge-dictionary-file" type="file" accept=".xlsx" @change="importEntries">
    </section>

    <ElAlert
      v-if="errorMessage"
      class="knowledge-dictionary-alert"
      :type="isPermissionDenied ? 'warning' : 'error'"
      :closable="false"
      :title="errorMessage"
    />

    <div v-if="isLoading" class="knowledge-dictionary-state" role="status">正在加载{{ title }}</div>
    <div v-else-if="entries.length === 0" class="knowledge-dictionary-state">
      <strong>暂无{{ title }}条目</strong>
      <span>当前项目没有符合条件的记录，或当前账号暂时没有可见数据。</span>
    </div>
    <ElTable v-else class="knowledge-dictionary-table" :data="entries" row-key="entryId" stripe border>
      <ElTableColumn prop="code" label="编码" min-width="140" />
      <ElTableColumn prop="name" label="名称" min-width="180" />
      <ElTableColumn prop="pinyinCode" label="拼音" min-width="120" />
      <ElTableColumn prop="wubiCode" label="五笔" min-width="120" />
      <ElTableColumn prop="orderNum" label="排序" width="80" />
      <ElTableColumn label="状态" width="90">
        <template #default="scope">
          <ElTag size="small" :type="scope.row.status === '1' ? 'info' : 'success'">{{ statusLabel(scope.row.status) }}</ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="version" label="版本" width="80" />
      <ElTableColumn label="操作" width="160" fixed="right">
        <template #default="scope">
          <ElButton v-if="permissions.update" link type="primary" @click="openEditDialog(entryFromRow(scope.row))">编辑</ElButton>
          <ElButton
            v-if="permissions.delete"
            link
            type="danger"
            :loading="deletingId === entryFromRow(scope.row).entryId"
            @click="removeEntry(entryFromRow(scope.row))"
          >删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>

    <Pagination
      v-if="total > 0"
      class="knowledge-dictionary-pagination"
      v-model="pageConfig"
      :page-sizes="[20, 50, 100]"
      @turning-page="handlePageChange"
      @turning-size="handlePageSizeChange"
    />

    <EmisDialog v-model="dialogOpen" :title="dialogTitle" width="480px" :close-on-click-modal="false">
      <ElAlert v-if="formError" class="knowledge-dictionary-form-error" type="error" :closable="false" :title="formError" />
      <ElForm label-position="top">
        <ElFormItem label="编码" required>
          <ElInput v-model="form.code" maxlength="64" />
        </ElFormItem>
        <ElFormItem label="名称" required>
          <ElInput v-model="form.name" maxlength="150" />
        </ElFormItem>
        <ElFormItem label="拼音码">
          <ElInput v-model="form.pinyinCode" maxlength="64" />
        </ElFormItem>
        <ElFormItem label="五笔码">
          <ElInput v-model="form.wubiCode" maxlength="64" />
        </ElFormItem>
        <ElFormItem label="排序">
          <ElInput v-model.number="form.orderNum" type="number" min="0" step="1" />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElSelect v-model="form.status">
            <ElOption label="启用" value="0" />
            <ElOption label="停用" value="1" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="备注">
          <ElInput v-model="form.comment" type="textarea" :rows="3" maxlength="500" />
        </ElFormItem>
        <p v-if="dialogMode === 'edit'" class="knowledge-dictionary-note">保存时会提交当前版本；版本冲突时需要刷新后重试。</p>
      </ElForm>
      <template #footer>
        <ElButton @click="closeDialog">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="saveEntry">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.knowledge-dictionary-page { display: flex; min-height: 100%; flex-direction: column; background: #f8fafc; color: #172033; }
.knowledge-dictionary-header { padding: 16px 22px 0; }
.knowledge-dictionary-header h1 { margin: 0; font-size: 18px; }
.knowledge-dictionary-header p { margin: 4px 0 0; color: #64748b; font-size: 12px; }
.knowledge-dictionary-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 22px; }
.knowledge-dictionary-toolbar :deep(.el-input), .knowledge-dictionary-toolbar :deep(.el-select) { width: 190px; }
.knowledge-dictionary-file { display: none; }
.knowledge-dictionary-alert { margin: 0 22px 12px; }
.knowledge-dictionary-state { display: grid; min-height: 280px; place-items: center; align-content: center; gap: 8px; color: #64748b; text-align: center; }
.knowledge-dictionary-state strong { color: #334155; font-size: 16px; }
.knowledge-dictionary-table { width: calc(100% - 44px); margin: 0 22px 12px; }
.knowledge-dictionary-pagination { margin: 0 22px 18px; }
.knowledge-dictionary-form-error { margin-bottom: 14px; }
.knowledge-dictionary-note { margin: 0; color: #64748b; font-size: 12px; }
</style>
