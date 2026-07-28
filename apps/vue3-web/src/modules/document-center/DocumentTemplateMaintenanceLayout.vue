<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from 'vue';
import {
  ElButton,
  ElEmpty,
  ElInput,
  ElSkeleton,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTooltip
} from 'element-plus';
import {Brush, Document, EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {Pagination, type PaginationModel} from '@emis/ui-vue';
import {
  formatTemplateMaintenanceDate,
  isTemplateMaintenanceRowEnabled,
  templateMaintenanceKey,
  withAllTemplateMaintenanceFilter,
  type DocumentTemplateMaintenanceFilter,
  type DocumentTemplateMaintenanceKey,
  type DocumentTemplateMaintenanceMode,
  type DocumentTemplateMaintenanceQuery,
  type DocumentTemplateMaintenanceRow,
  type DocumentTemplateMaintenanceStatusChange
} from './document-template-maintenance';

const props = withDefaults(defineProps<{
  rows: DocumentTemplateMaintenanceRow[];
  categories?: DocumentTemplateMaintenanceFilter[];
  departments?: DocumentTemplateMaintenanceFilter[];
  filterMode?: DocumentTemplateMaintenanceMode;
  activeFilterKey?: string;
  keyword?: string;
  loading?: boolean;
  total?: number;
  pageNum?: number;
  pageSize?: number;
  pageSizes?: number[];
  selectedIds?: DocumentTemplateMaintenanceKey[];
  activeTemplateId?: DocumentTemplateMaintenanceKey;
  editLoadingId?: DocumentTemplateMaintenanceKey;
  canCreate?: boolean;
  showSelection?: boolean;
  statusChangingIds?: DocumentTemplateMaintenanceKey[];
  emptyText?: string;
  height?: string | number;
}>(), {
  categories: () => [],
  departments: () => [],
  filterMode: 'type',
  activeFilterKey: 'all',
  keyword: '',
  loading: false,
  total: undefined,
  pageNum: 1,
  pageSize: 10,
  pageSizes: () => [10, 20, 50, 100],
  selectedIds: () => [],
  activeTemplateId: undefined,
  editLoadingId: undefined,
  canCreate: true,
  showSelection: true,
  statusChangingIds: () => [],
  emptyText: '',
  height: '100%'
});

const emit = defineEmits<{
  'update:filterMode': [value: DocumentTemplateMaintenanceMode];
  'update:activeFilterKey': [value: string];
  'update:keyword': [value: string];
  'update:selectedIds': [value: DocumentTemplateMaintenanceKey[]];
  'update:pageNum': [value: number];
  'update:pageSize': [value: number];
  filterChange: [query: DocumentTemplateMaintenanceQuery];
  search: [query: DocumentTemplateMaintenanceQuery];
  refresh: [query: DocumentTemplateMaintenanceQuery];
  pageChange: [query: DocumentTemplateMaintenanceQuery];
  create: [];
  select: [row: DocumentTemplateMaintenanceRow];
  edit: [row: DocumentTemplateMaintenanceRow];
  design: [row: DocumentTemplateMaintenanceRow];
  statusChange: [payload: DocumentTemplateMaintenanceStatusChange];
}>();

type TemplateTableInstance = {
  clearSelection: () => void;
  toggleRowSelection: (row: DocumentTemplateMaintenanceRow, selected?: boolean) => void;
};

const tableRef = ref<TemplateTableInstance>();
let syncingSelection = false;

const resolvedTotal = computed(() => Math.max(0, props.total ?? props.rows.length));
const filterItems = computed(() => withAllTemplateMaintenanceFilter(
  props.filterMode === 'department' ? props.departments : props.categories,
  resolvedTotal.value
));
const selectedIdSet = computed(() => new Set(props.selectedIds.map(templateMaintenanceKey)));
const statusChangingSet = computed(() => new Set(props.statusChangingIds.map(templateMaintenanceKey)));
const resultDescription = computed(() => {
  const active = filterItems.value.find(item => item.key === props.activeFilterKey);
  if (!active || active.key === 'all') return `共 ${resolvedTotal.value} 个模板`;
  return `${active.label} · ${resolvedTotal.value} 个模板`;
});
const emptyDescription = computed(() => props.emptyText || (
  props.keyword.trim() || props.activeFilterKey !== 'all'
    ? '当前条件下没有模板，可调整筛选条件'
    : '暂无模板，可使用右上角“新增模板”创建'
));
const rootStyle = computed(() => ({height: typeof props.height === 'number' ? `${props.height}px` : props.height}));
const paginationModel = computed<PaginationModel>(() => ({
  total: resolvedTotal.value,
  currentPage: props.pageNum,
  pageSize: props.pageSize
}));

function query(overrides: Partial<DocumentTemplateMaintenanceQuery> = {}): DocumentTemplateMaintenanceQuery {
  return {
    mode: overrides.mode ?? props.filterMode,
    filterKey: overrides.filterKey ?? props.activeFilterKey,
    keyword: overrides.keyword ?? props.keyword.trim(),
    pageNum: overrides.pageNum ?? props.pageNum,
    pageSize: overrides.pageSize ?? props.pageSize
  };
}

function selectMode(mode: DocumentTemplateMaintenanceMode) {
  if (mode === props.filterMode) return;
  emit('update:filterMode', mode);
  emit('update:activeFilterKey', 'all');
  emit('update:pageNum', 1);
  emit('filterChange', query({mode, filterKey: 'all', pageNum: 1}));
}

function selectFilter(filter: DocumentTemplateMaintenanceFilter) {
  if (filter.disabled || filter.key === props.activeFilterKey) return;
  emit('update:activeFilterKey', filter.key);
  emit('update:pageNum', 1);
  emit('filterChange', query({filterKey: filter.key, pageNum: 1}));
}

function triggerSearch(keyword = props.keyword) {
  emit('update:pageNum', 1);
  emit('search', query({keyword: String(keyword).trim(), pageNum: 1}));
}

function handlePageChange(pageNum: number) {
  emit('update:pageNum', pageNum);
  emit('pageChange', query({pageNum}));
}

function handlePageSizeChange(pageSize: number) {
  emit('update:pageNum', 1);
  emit('update:pageSize', pageSize);
  emit('pageChange', query({pageNum: 1, pageSize}));
}

function handleSelectionChange(selection: DocumentTemplateMaintenanceRow[]) {
  if (syncingSelection) return;
  emit('update:selectedIds', selection.map(row => row.id));
}

function maintenanceRow(row: unknown) {
  return row as DocumentTemplateMaintenanceRow;
}

function selectRow(row: unknown) {
  emit('select', maintenanceRow(row));
}

function editRow(row: unknown) {
  emit('edit', maintenanceRow(row));
}

function designRow(row: unknown) {
  emit('design', maintenanceRow(row));
}

function changeStatus(row: unknown, enabled: string | number | boolean) {
  emit('statusChange', {row: maintenanceRow(row), enabled: Boolean(enabled)});
}

function isActiveRow(row: DocumentTemplateMaintenanceRow) {
  return props.activeTemplateId !== undefined
    && templateMaintenanceKey(row.id) === templateMaintenanceKey(props.activeTemplateId);
}

function rowClassName({row}: {row: DocumentTemplateMaintenanceRow}) {
  return isActiveRow(row) ? 'is-active-template' : '';
}

function isStatusChanging(row: unknown) {
  return statusChangingSet.value.has(templateMaintenanceKey(maintenanceRow(row).id));
}

function isEditLoading(row: unknown) {
  return props.editLoadingId !== undefined
    && templateMaintenanceKey(maintenanceRow(row).id) === templateMaintenanceKey(props.editLoadingId);
}

async function syncSelection() {
  if (!props.showSelection || !tableRef.value) return;
  syncingSelection = true;
  await nextTick();
  tableRef.value.clearSelection();
  props.rows.forEach(row => {
    if (selectedIdSet.value.has(templateMaintenanceKey(row.id))) tableRef.value?.toggleRowSelection(row, true);
  });
  await nextTick();
  syncingSelection = false;
}

watch(() => [props.rows, props.selectedIds, props.showSelection], syncSelection, {deep: true, flush: 'post'});
onMounted(syncSelection);
</script>

<template>
  <section class="template-maintenance" :style="rootStyle" aria-label="文书模板维护">
    <aside class="template-filters" aria-label="模板分类筛选">
      <div class="filter-mode-tabs" role="tablist" aria-label="分类方式">
        <button type="button" role="tab" :aria-selected="filterMode === 'type'" :class="{active: filterMode === 'type'}" @click="selectMode('type')">按类型</button>
        <button type="button" role="tab" :aria-selected="filterMode === 'department'" :class="{active: filterMode === 'department'}" @click="selectMode('department')">按科室</button>
      </div>
      <div class="filter-search">
        <ElInput
          :model-value="keyword"
          clearable
          placeholder="输入模板名称或编码"
          aria-label="搜索模板"
          @update:model-value="emit('update:keyword', String($event))"
          @keyup.enter="triggerSearch()"
          @clear="triggerSearch('')"
        >
          <template #prefix><Search /></template>
        </ElInput>
      </div>
      <nav class="filter-list" :aria-label="filterMode === 'type' ? '文书类型' : '适用科室'">
        <button
          v-for="filter in filterItems"
          :key="filter.key"
          type="button"
          :class="{active: activeFilterKey === filter.key}"
          :disabled="filter.disabled"
          :aria-current="activeFilterKey === filter.key ? 'page' : undefined"
          @click="selectFilter(filter)"
        >
          <span>{{ filter.label }}</span>
          <small v-if="filter.count !== undefined">{{ filter.count }}</small>
        </button>
      </nav>
      <slot name="sidebar-footer" />
    </aside>

    <section class="template-results">
      <header class="results-toolbar">
        <div class="results-heading">
          <strong>模板列表</strong>
          <span>{{ resultDescription }}</span>
        </div>
        <div class="results-actions">
          <ElTooltip content="搜索" placement="bottom">
            <ElButton :icon="Search" circle aria-label="搜索" @click="triggerSearch()" />
          </ElTooltip>
          <ElTooltip content="刷新" placement="bottom">
            <ElButton :icon="Refresh" circle :loading="loading" aria-label="刷新" @click="emit('refresh', query())" />
          </ElTooltip>
          <slot name="actions" />
          <ElButton v-if="canCreate" type="primary" :icon="Plus" @click="emit('create')">新增模板</ElButton>
        </div>
      </header>

      <div class="table-region">
        <ElSkeleton v-if="loading && !rows.length" class="table-skeleton" :rows="9" animated />
        <ElTable
          v-else-if="rows.length"
          ref="tableRef"
          :data="rows"
          :row-key="(row: DocumentTemplateMaintenanceRow) => templateMaintenanceKey(row.id)"
          :row-class-name="rowClassName"
          height="100%"
          highlight-current-row
          @selection-change="handleSelectionChange"
          @row-click="selectRow"
        >
          <ElTableColumn v-if="showSelection" type="selection" width="44" reserve-selection />
          <ElTableColumn label="模板名称" min-width="230" show-overflow-tooltip>
            <template #default="{row}">
              <button class="template-name" type="button" @click.stop="selectRow(row)">
                <span class="template-file-icon"><Document /></span>
                <span class="template-name-copy">
                  <strong>{{ row.name || '未命名模板' }}</strong>
                  <small>{{ row.code || '未设置编码' }}<template v-if="row.version"> · v{{ row.version }}</template></small>
                </span>
              </button>
            </template>
          </ElTableColumn>
          <ElTableColumn label="排序" prop="sortOrder" width="76" align="center">
            <template #default="{row}">{{ row.sortOrder ?? '--' }}</template>
          </ElTableColumn>
          <ElTableColumn label="适用科室" prop="departmentName" min-width="130" show-overflow-tooltip>
            <template #default="{row}">{{ row.departmentName || '全部科室' }}</template>
          </ElTableColumn>
          <ElTableColumn label="文书类型" prop="documentType" min-width="126" show-overflow-tooltip>
            <template #default="{row}">{{ row.templateType || row.documentType || '未分类' }}</template>
          </ElTableColumn>
          <ElTableColumn label="状态" width="106" align="center">
            <template #default="{row}">
              <ElSwitch
                :model-value="isTemplateMaintenanceRowEnabled(maintenanceRow(row))"
                :loading="isStatusChanging(row)"
                inline-prompt
                active-text="启用"
                inactive-text="停用"
                :aria-label="`${row.name || '模板'}状态`"
                @click.stop
                @change="changeStatus(row, $event)"
              />
            </template>
          </ElTableColumn>
          <ElTableColumn label="更新人" prop="updatedBy" width="104" show-overflow-tooltip>
            <template #default="{row}">{{ row.updatedBy || '--' }}</template>
          </ElTableColumn>
          <ElTableColumn label="更新时间" prop="updatedAt" width="152">
            <template #default="{row}">{{ formatTemplateMaintenanceDate(row.updatedAt) }}</template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="176" align="center" fixed="right">
            <template #default="{row}">
              <slot name="operation" :row="row">
                <div class="operation-buttons">
                  <ElTooltip content="编辑模板信息" placement="top">
                    <ElButton link type="primary" :icon="EditPen" :loading="isEditLoading(row)" :aria-label="`编辑${row.name || '模板'}信息`" @click.stop="editRow(row)">编辑</ElButton>
                  </ElTooltip>
                  <ElTooltip content="设计文书内容" placement="top">
                    <ElButton link type="primary" :icon="Brush" :aria-label="`设计${row.name || '模板'}文书内容`" @click.stop="designRow(row)">设计文书</ElButton>
                  </ElTooltip>
                </div>
              </slot>
            </template>
          </ElTableColumn>
        </ElTable>
        <ElEmpty v-else :description="emptyDescription" />
        <div v-if="loading && rows.length" class="table-loading" role="status" aria-live="polite">正在刷新模板数据...</div>
      </div>

      <footer class="results-pagination">
        <Pagination
          :model-value="paginationModel"
          :page-sizes="pageSizes"
          :hide-when-empty="false"
          @turning-page="handlePageChange"
          @turning-size="handlePageSizeChange"
        />
      </footer>
    </section>
  </section>
</template>

<style scoped>
.template-maintenance {
  display: grid;
  min-width: 0;
  min-height: 520px;
  grid-template-columns: 244px minmax(0, 1fr);
  overflow: hidden;
  border: 1px solid #dfe5ea;
  color: #303f4c;
  background: #fff;
}
.template-filters {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  border-right: 1px solid #dfe5ea;
  background: #fbfcfd;
}
.filter-mode-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-bottom: 1px solid #dfe5ea;
  background: #f5f7fa;
}
.filter-mode-tabs button {
  min-width: 0;
  min-height: 48px;
  padding: 0 10px;
  border: 0;
  border-right: 1px solid #dfe5ea;
  color: #667480;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
}
.filter-mode-tabs button:last-child { border-right: 0; }
.filter-mode-tabs button:hover { color: #155f87; background: #f0f6f8; }
.filter-mode-tabs button.active { color: #126a91; background: #fff; box-shadow: inset 0 -2px #1779ad; }
.filter-mode-tabs button:focus-visible,
.filter-list button:focus-visible,
.template-name:focus-visible { outline: 2px solid #1779ad; outline-offset: -2px; }
.filter-search { padding: 12px 12px 9px; }
.filter-search :deep(.el-input__wrapper) { border-radius: 4px; }
.filter-list {
  min-height: 0;
  flex: 1 1 auto;
  overflow: auto;
  padding: 2px 8px 12px;
}
.filter-list button {
  display: flex;
  width: 100%;
  min-height: 34px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 10px;
  border: 0;
  border-radius: 3px;
  color: #556570;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font: inherit;
  font-size: 12px;
}
.filter-list button:hover { color: #155f87; background: #eff5f7; }
.filter-list button.active { color: #155f87; background: #e8f1f5; font-weight: 650; }
.filter-list button:disabled { cursor: not-allowed; opacity: .5; }
.filter-list small { flex: 0 0 auto; color: #84919b; font-size: 11px; }
.filter-list button.active small { color: #296f8f; }
.template-results { display: flex; min-width: 0; min-height: 0; flex-direction: column; }
.results-toolbar {
  display: flex;
  min-height: 58px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 14px;
  border-bottom: 1px solid #e5eaee;
}
.results-heading strong,
.results-heading span { display: block; }
.results-heading strong { font-size: 14px; font-weight: 650; }
.results-heading span { margin-top: 3px; color: #778691; font-size: 11px; }
.results-actions { display: flex; min-width: 0; align-items: center; justify-content: flex-end; gap: 8px; }
.results-actions :deep(.el-button + .el-button) { margin-left: 0; }
.results-actions :deep(.el-button.is-circle) { width: 32px; height: 32px; }
.table-region { position: relative; min-height: 280px; flex: 1 1 auto; overflow: hidden; }
.table-region :deep(.el-table) { height: 100%; }
.table-region :deep(.el-table th.el-table__cell) {
  height: 38px;
  padding: 4px 0;
  color: #586873;
  background: #f7f9fb;
  font-size: 12px;
  font-weight: 650;
}
.table-region :deep(.el-table td.el-table__cell) { height: 48px; padding: 4px 0; }
.table-region :deep(.el-table .cell) { padding: 0 8px; font-size: 12px; line-height: 22px; }
.table-region :deep(.el-table__body tr.is-active-template > td.el-table__cell) { background: #edf5f8; }
.table-region :deep(.el-table__body tr:hover > td.el-table__cell) { background: #f5f9fa; }
.table-region :deep(.el-switch) { --el-switch-on-color: #1779ad; --el-switch-off-color: #9ba7af; }
.table-region :deep(.el-switch.is-checked .el-switch__core .el-switch__inner) { padding: 0 16px 0 4px; }
.table-region :deep(.el-switch:not(.is-checked) .el-switch__core .el-switch__inner) { padding: 0 4px 0 16px; }
.template-name {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 9px;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  cursor: pointer;
  text-align: left;
  font: inherit;
}
.template-file-icon {
  display: grid;
  width: 28px;
  height: 30px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 3px;
  color: #fff;
  background: #2675bd;
}
.template-file-icon svg { width: 15px; height: 15px; }
.template-name-copy { min-width: 0; }
.template-name-copy strong,
.template-name-copy small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.template-name-copy strong { color: #16669a; font-size: 13px; font-weight: 650; }
.template-name-copy small { margin-top: 1px; color: #7e8b95; font-size: 10px; }
.operation-buttons { display: flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; }
.operation-buttons :deep(.el-button + .el-button) { margin-left: 0; }
.table-skeleton { padding: 16px; }
.table-region :deep(.el-empty) { height: 100%; min-height: 280px; }
.table-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #586873;
  background: rgb(255 255 255 / 76%);
  font-size: 12px;
}
.results-pagination {
  display: flex;
  min-height: 52px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: flex-end;
  overflow-x: auto;
  padding: 7px 14px;
  border-top: 1px solid #e5eaee;
}
@media (max-width: 900px) {
  .template-maintenance { height: auto !important; grid-template-columns: 1fr; }
  .template-filters { max-height: 300px; border-right: 0; border-bottom: 1px solid #dfe5ea; }
  .filter-list { display: flex; flex-wrap: wrap; gap: 4px; }
  .filter-list button { width: auto; min-width: 96px; flex: 1 1 128px; }
  .template-results { min-height: 520px; }
}
@media (max-width: 560px) {
  .results-toolbar { align-items: flex-start; flex-direction: column; }
  .results-actions { width: 100%; }
  .results-actions :deep(.el-button:last-child) { flex: 1 1 auto; }
  .results-pagination { justify-content: flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .template-maintenance :deep(*) { transition-duration: .01ms !important; animation-duration: .01ms !important; }
}
</style>
