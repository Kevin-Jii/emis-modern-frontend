<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {useRoute} from 'vue-router';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElEmpty,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElSkeleton,
  ElTable,
  ElTableColumn
} from 'element-plus';
import {EmisDrawer, Pagination, type PaginationModel} from '@emis/ui-vue';
import {
  addData,
  getData,
  getDictionaryItems,
  getList,
  getListConditions,
  modifyData,
  removeData,
  submitApproval,
  type MenuDataListApiContext,
  type MenuDataListCondition,
  type MenuDataListDictionaryItem,
  type MenuDataListModelInfo,
  type MenuDataListRow
} from './menu-data-list-api';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

type EditorMode = 'create' | 'edit' | 'view';

const route = useRoute();
const DEFAULT_MODEL_CODE = 'menu_data_list';
const PAGE_SIZES = [20, 50, 100];
const filters = reactive<Record<string, string>>({});
const dateFilters = reactive<Record<string, string[]>>({});
const conditions = ref<MenuDataListCondition[]>([]);
const dictionaries = ref<Record<string, MenuDataListDictionaryItem[]>>({});
const rows = ref<MenuDataListRow[]>([]);
const modelInfo = ref<MenuDataListModelInfo>({});
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(PAGE_SIZES[0]);
const isLoading = ref(false);
const isLoadingConditions = ref(false);
const errorMessage = ref('');
const editorError = ref('');
const editorVisible = ref(false);
const editorMode = ref<EditorMode>('view');
const editorTitle = ref('查看记录');
const editorText = ref('{}');
const isEditorLoading = ref(false);
const activeRequest = ref(0);

const modelCode = computed(() => {
  const queryValue = route.query.modelCode || route.query.model_code || route.query.code;
  if (typeof queryValue === 'string' && queryValue.trim()) return queryValue.trim();
  const path = route.path;
  const marker = path.indexOf('drawerList');
  return marker >= 0 && path.slice(marker + 'drawerList'.length) ? path.slice(marker + 'drawerList'.length) : DEFAULT_MODEL_CODE;
});

const apiContext = computed<MenuDataListApiContext>(() => ({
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

const visibleConditions = computed(() => conditions.value.filter(condition => condition.attributeField));
const visibleColumns = computed(() => {
  const keys = new Set<string>();
  rows.value.forEach(row => Object.keys(row).forEach(key => keys.add(key)));
  keys.delete('ROW_ID');
  return [...keys];
});
const modelName = computed(() => String(modelInfo.value.modelName || modelCode.value));
const permissions = computed(() => {
  const author = modelInfo.value.listAuthor;
  if (Array.isArray(author)) return new Set(author.map(value => String(value)));
  return new Set(String(author || '').split('').filter(Boolean));
});
const canCreate = computed(() => permissions.value.has('1'));
const canEdit = computed(() => permissions.value.has('2'));
const canView = computed(() => permissions.value.has('3'));
const canDelete = computed(() => permissions.value.has('4'));
const canApprove = computed(() => permissions.value.has('5'));
const canExport = computed(() => permissions.value.has('6'));

function readValue(row: MenuDataListRow, key: string) {
  const value = row[key];
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function getRecordId(row: MenuDataListRow) {
  return row.ID ?? row.id ?? '';
}

function rowKey(row: MenuDataListRow) {
  return String(row.ID ?? row.id ?? row.ROW_ID ?? JSON.stringify(row));
}

function isEditableState(row: MenuDataListRow) {
  const state = row.state;
  return state === null || state === undefined || state === '' || String(state) === '3' || String(state) === '6';
}

function conditionValue(condition: MenuDataListCondition) {
  return condition.listConditionType === '3'
    ? dateFilters[condition.attributeField] || []
    : filters[condition.attributeField] || '';
}

function dictionaryOptions(condition: MenuDataListCondition) {
  return dictionaries.value[condition.listDictionaryCode || ''] || [];
}

function normalizeConditionResponse(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.filter(item => item && typeof item === 'object') as MenuDataListCondition[];
}

function resetConditionValues() {
  Object.keys(filters).forEach(key => delete filters[key]);
  Object.keys(dateFilters).forEach(key => delete dateFilters[key]);
  conditions.value.forEach(condition => {
    if (condition.listConditionType === '3') dateFilters[condition.attributeField] = [];
    else filters[condition.attributeField] = '';
  });
}

function buildConditions() {
  const result: Record<string, string> = {};
  visibleConditions.value.forEach(condition => {
    const value = conditionValue(condition);
    if (Array.isArray(value)) {
      if (value.length) result[condition.attributeField] = value.join(',');
    } else if (String(value).trim()) {
      result[condition.attributeField] = String(value);
    }
  });
  return result;
}

async function loadConditions() {
  if (!props.projectId) {
    errorMessage.value = '当前菜单未提供项目 ID，无法加载数据列表';
    return;
  }
  isLoadingConditions.value = true;
  try {
    const result = await getListConditions(apiContext.value, modelCode.value);
    conditions.value = normalizeConditionResponse(result);
    resetConditionValues();
    const typeCodes = [...new Set(conditions.value
      .filter(condition => condition.listConditionType === '2' && condition.listDictionaryCode)
      .map(condition => String(condition.listDictionaryCode)))];
    dictionaries.value = await getDictionaryItems(apiContext.value, typeCodes);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '动态列表条件加载失败';
  } finally {
    isLoadingConditions.value = false;
  }
}

async function loadRows() {
  if (!props.projectId) {
    rows.value = [];
    total.value = 0;
    return;
  }
  const requestId = ++activeRequest.value;
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const result = await getList(apiContext.value, {
      modelCode: modelCode.value,
      conditions: JSON.stringify(buildConditions()),
      isNeedPage: true,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    });
    if (requestId !== activeRequest.value) return;
    rows.value = result.rows;
    total.value = result.total;
    modelInfo.value = result.modelInfo;
  } catch (error) {
    if (requestId !== activeRequest.value) return;
    rows.value = [];
    total.value = 0;
    errorMessage.value = error instanceof Error ? error.message : '动态数据列表请求失败';
  } finally {
    if (requestId === activeRequest.value) isLoading.value = false;
  }
}

async function loadInitialData() {
  await loadConditions();
  await loadRows();
}

function submitSearch() {
  pageNum.value = 1;
  void loadRows();
}

function resetSearch() {
  resetConditionValues();
  pageNum.value = 1;
  void loadRows();
}

function handlePageChange(page: number) {
  pageNum.value = page;
  void loadRows();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  void loadRows();
}

function handleConditionChange() {
  submitSearch();
}

function openEditor(mode: EditorMode, row?: MenuDataListRow) {
  editorMode.value = mode;
  editorTitle.value = mode === 'create' ? `新增${modelName.value}` : mode === 'edit' ? `修改${modelName.value}` : `查看${modelName.value}`;
  editorText.value = JSON.stringify(row || {modelCode: modelCode.value}, null, 2);
  editorError.value = '';
  editorVisible.value = true;
  if (row && getRecordId(row)) void loadEditorData(getRecordId(row));
}

async function loadEditorData(businessId: string | number) {
  isEditorLoading.value = true;
  editorError.value = '';
  try {
    const result = await getData(apiContext.value, businessId, modelCode.value);
    editorText.value = JSON.stringify(result || {}, null, 2);
  } catch (error) {
    editorError.value = error instanceof Error ? error.message : '动态数据详情请求失败';
  } finally {
    isEditorLoading.value = false;
  }
}

async function saveEditor() {
  let payload: MenuDataListRow;
  try {
    const parsed = JSON.parse(editorText.value) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('内容必须是 JSON 对象');
    payload = {...parsed as MenuDataListRow, modelCode: modelCode.value};
  } catch (error) {
    editorError.value = error instanceof Error ? error.message : 'JSON 内容无效';
    return;
  }
  isEditorLoading.value = true;
  editorError.value = '';
  try {
    if (editorMode.value === 'edit') await modifyData(apiContext.value, payload);
    else await addData(apiContext.value, payload);
    ElMessage.success('保存成功');
    editorVisible.value = false;
    await loadRows();
  } catch (error) {
    editorError.value = error instanceof Error ? error.message : '动态数据保存失败';
  } finally {
    isEditorLoading.value = false;
  }
}

async function deleteRow(row: MenuDataListRow) {
  const businessId = getRecordId(row);
  if (!businessId) {
    ElMessage.error('当前记录缺少业务 ID，无法删除');
    return;
  }
  try {
    await ElMessageBox.confirm('删除后无法恢复，确认继续吗？', '删除数据', {type: 'warning'});
    await removeData(apiContext.value, businessId, modelCode.value);
    ElMessage.success('删除成功');
    await loadRows();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(error instanceof Error ? error.message : '动态数据删除失败');
  }
}

async function approveRow(row: MenuDataListRow) {
  const businessId = getRecordId(row);
  if (!businessId) {
    ElMessage.error('当前记录缺少业务 ID，无法提交审批');
    return;
  }
  try {
    await submitApproval(apiContext.value, businessId, modelCode.value);
    ElMessage.success(isEditableState(row) ? '已提交审批' : '流程已刷新');
    await loadRows();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '审批操作失败');
  }
}

function exportRows() {
  if (!rows.value.length) {
    ElMessage.warning('当前没有可导出的数据');
    return;
  }
  const columns = visibleColumns.value;
  const escapeCsv = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const csv = [columns.map(escapeCsv).join(','), ...rows.value.map(row => columns.map(key => escapeCsv(readValue(row, key))).join(','))].join('\n');
  const blob = new Blob([`\ufeff${csv}`], {type: 'text/csv;charset=utf-8'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${modelName.value}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function printEditor() {
  window.print();
}

watch(() => props.projectId, () => {
  rows.value = [];
  total.value = 0;
  void loadInitialData();
});

onMounted(() => {
  void loadInitialData();
});
</script>

<template>
  <section class="menu-data-list-page">
    <header class="menu-data-list-toolbar">
      <div class="toolbar-actions">
        <ElButton v-if="canExport" size="small" @click="exportRows">导出当前页</ElButton>
        <ElButton v-if="canCreate" size="small" type="primary" @click="openEditor('create')">新增</ElButton>
      </div>
    </header>

    <form class="menu-data-list-filters" @submit.prevent="submitSearch">
      <template v-for="condition in visibleConditions" :key="condition.attributeField">
        <label class="filter-field">
          <span>{{ condition.attributeName }}</span>
          <ElInput
            v-if="condition.listConditionType === '1'"
            v-model="filters[condition.attributeField]"
            size="small"
            clearable
            @change="handleConditionChange"
          />
          <ElDatePicker
            v-else-if="condition.listConditionType === '3'"
            v-model="dateFilters[condition.attributeField]"
            size="small"
            type="daterange"
            value-format="YYYY-MM-DD"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            @change="handleConditionChange"
          />
          <ElSelect
            v-else-if="condition.listConditionType === '2'"
            v-model="filters[condition.attributeField]"
            size="small"
            clearable
            @change="handleConditionChange"
          >
            <ElOption
              v-for="option in dictionaryOptions(condition)"
              :key="String(option.infocode ?? option.value ?? option.label)"
              :label="String(option.info ?? option.label ?? option.value ?? '')"
              :value="String(option.infocode ?? option.value ?? '')"
            />
          </ElSelect>
        </label>
      </template>
      <div v-if="visibleConditions.length" class="filter-actions">
        <ElButton native-type="button" size="small" @click="resetSearch">重置</ElButton>
        <ElButton native-type="submit" size="small" type="primary" :loading="isLoading">查询</ElButton>
      </div>
    </form>

    <ElAlert v-if="errorMessage" class="menu-data-list-alert" type="error" :closable="false" :title="errorMessage" />
    <ElAlert v-else-if="!projectId" class="menu-data-list-alert" type="warning" :closable="false" title="未获取项目上下文，页面不会发起业务请求" />

    <section class="menu-data-list-table-section" aria-live="polite">
      <div class="table-meta">
        <span>{{ total ? `共 ${total} 条记录` : '数据记录' }}</span>
        <span v-if="isLoadingConditions">正在加载查询条件...</span>
      </div>
      <div class="table-wrap">
        <ElSkeleton v-if="isLoading && !rows.length" :rows="7" animated />
        <ElTable
          v-else-if="rows.length"
          :data="rows"
          :row-key="rowKey"
          border
          stripe
          size="small"
          height="100%"
          :empty-text="errorMessage ? '接口请求失败' : '暂无数据'"
        >
          <ElTableColumn type="index" label="序号" width="60" align="center" />
          <ElTableColumn v-for="column in visibleColumns" :key="column" :prop="column" :label="column" min-width="140" show-overflow-tooltip>
            <template #default="{row}">{{ readValue(row, column) }}</template>
          </ElTableColumn>
          <ElTableColumn v-if="canEdit || canView || canDelete || canApprove" label="操作" width="260" fixed="right">
            <template #default="{row}">
              <div class="row-actions">
                <ElButton v-if="canEdit && isEditableState(row)" link type="primary" @click="openEditor('edit', row)">修改</ElButton>
                <ElButton v-if="canView" link type="primary" @click="openEditor('view', row)">查看</ElButton>
                <ElButton v-if="canView" link type="primary" @click="openEditor('view', row)">预览</ElButton>
                <ElButton v-if="canDelete && isEditableState(row)" link type="danger" @click="deleteRow(row)">删除</ElButton>
                <ElButton v-if="canApprove" link type="primary" @click="approveRow(row)">{{ isEditableState(row) ? '提交审批' : '查看流程' }}</ElButton>
              </div>
            </template>
          </ElTableColumn>
        </ElTable>
        <ElEmpty v-else description="接口未返回数据" />
        <div v-if="isLoading && rows.length" class="table-loading" role="status">正在刷新数据...</div>
      </div>
    </section>

    <footer class="menu-data-list-pagination">
      <Pagination v-model="pageConfig" :page-sizes="PAGE_SIZES" @turning-page="handlePageChange" @turning-size="handlePageSizeChange" />
    </footer>

    <EmisDrawer v-model="editorVisible" :title="editorTitle" size="min(680px, 92vw)" destroy-on-close>
      <div class="editor-drawer">
        <ElAlert v-if="editorError" type="error" :closable="false" :title="editorError" />
        <ElAlert v-if="isEditorLoading" type="info" :closable="false" title="正在请求真实数据接口..." />
        <label class="editor-label" for="menu-data-list-json">记录内容（JSON）</label>
        <ElInput id="menu-data-list-json" v-model="editorText" type="textarea" :rows="22" :readonly="editorMode === 'view'" spellcheck="false" />
        <div class="editor-actions">
          <ElButton v-if="editorMode === 'view'" size="small" @click="printEditor">打印</ElButton>
          <ElButton size="small" @click="editorVisible = false">取消</ElButton>
          <ElButton v-if="editorMode !== 'view'" size="small" type="primary" :loading="isEditorLoading" @click="saveEditor">保存</ElButton>
        </div>
      </div>
    </EmisDrawer>
  </section>
</template>

<style scoped>
.menu-data-list-page { display: flex; height: 100%; min-height: 0; flex-direction: column; color: #303133; background: #f5f7fa; }
.menu-data-list-toolbar, .menu-data-list-filters, .menu-data-list-pagination { flex: 0 0 auto; background: #fff; }
.menu-data-list-toolbar { display: flex; min-height: 58px; align-items: center; justify-content: space-between; gap: 16px; padding: 10px 18px; border-bottom: 1px solid #e4e7ed; }
.toolbar-code { overflow: hidden; color: #909399; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.toolbar-actions, .filter-actions, .editor-actions, .row-actions { display: flex; align-items: center; gap: 8px; }
.menu-data-list-filters { display: flex; align-items: end; gap: 12px; flex-wrap: wrap; padding: 10px 18px 12px; border-bottom: 1px solid #e4e7ed; }
.filter-field { display: grid; min-width: 170px; gap: 5px; color: #606266; font-size: 12px; }
.filter-field :deep(.el-select), .filter-field :deep(.el-date-editor) { width: 100%; }
.filter-actions { min-height: 30px; }
.menu-data-list-alert { flex: 0 0 auto; margin: 10px 18px 0; border-radius: 3px; }
.menu-data-list-table-section { display: flex; min-width: 0; min-height: 240px; flex: 1 1 auto; flex-direction: column; margin: 10px 18px 0; overflow: hidden; border: 1px solid #e4e7ed; background: #fff; }
.table-meta { display: flex; min-height: 38px; align-items: center; justify-content: space-between; padding: 0 14px; color: #606266; font-size: 12px; border-bottom: 1px solid #ebeef5; }
.table-wrap { position: relative; min-height: 0; flex: 1 1 auto; padding: 0; }
.table-wrap :deep(.el-table) { height: 100%; }
.table-wrap :deep(.el-skeleton) { padding: 18px; }
.table-wrap :deep(.el-empty) { height: 100%; padding: 40px 0; }
.table-loading { position: absolute; inset: 0; display: grid; place-items: center; color: #606266; font-size: 13px; background: rgb(255 255 255 / 72%); }
.menu-data-list-pagination { display: flex; justify-content: flex-end; padding: 10px 18px 12px; }
.editor-drawer { display: grid; min-height: 100%; gap: 12px; align-content: start; }
.editor-label { color: #606266; font-size: 13px; font-weight: 600; }
.editor-drawer :deep(.el-textarea__inner) { min-height: 360px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; line-height: 1.55; }
.editor-actions { justify-content: flex-end; }
@media (max-width: 720px) {
  .menu-data-list-toolbar { align-items: flex-start; flex-direction: column; }
  .menu-data-list-toolbar { gap: 8px; }
  .toolbar-actions { width: 100%; justify-content: flex-end; }
  .filter-field { min-width: min(100%, 220px); flex: 1 1 180px; }
  .menu-data-list-table-section { margin-right: 10px; margin-left: 10px; }
  .menu-data-list-pagination { padding-right: 10px; padding-left: 10px; overflow-x: auto; }
}
@media (prefers-reduced-motion: reduce) {
  .menu-data-list-page :deep(*) { transition-duration: 0.01ms; animation-duration: 0.01ms; }
}
</style>
