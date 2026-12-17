<script setup lang="ts">
import {computed} from 'vue';
import {
  ArrowDown,
  ArrowUp,
  Bottom,
  Clock,
  Delete,
  Edit,
  Plus,
  Refresh,
  Search,
  Top
} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElColorPicker,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElOption,
  ElPagination,
  ElSelect,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTimeSelect,
  ElTooltip
} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import type {PersonnelMaintainApiContext} from './personnel-maintain-api';
import {
  durationText,
  rowPreviewStyle,
  shiftFromRow,
  timeRange,
  updatedAt,
  type PersonnelShiftMaintenancePageProps
} from './composables/personnel-shift-shared';
import {usePersonnelShiftForm} from './composables/personnel-shift-form';
import {usePersonnelShiftList} from './composables/personnel-shift-list';
import {usePersonnelShiftRowActions} from './composables/personnel-shift-row-actions';

const props = defineProps<PersonnelShiftMaintenancePageProps>();
const context = computed<PersonnelMaintainApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const {
  shifts,
  total,
  activeCount,
  disabledCount,
  pageNum,
  pageSize,
  keyword,
  statusFilter,
  isLoading,
  errorMessage,
  canCreate,
  canUpdate,
  canDelete,
  permissionDenied,
  hasFilters,
  orderRows,
  loadShifts,
  searchShifts,
  resetFilters,
  handlePageChange,
  handlePageSizeChange
} = usePersonnelShiftList(props, context);

const {isRowBusy, canMove, moveShift, toggleShiftState, removeShift} = usePersonnelShiftRowActions({
  context,
  canUpdate,
  canDelete,
  isLoading,
  orderRows,
  shifts,
  pageNum,
  errorMessage,
  loadShifts
});

const {
  isSaving,
  formError,
  shiftForm,
  dialogOpen,
  dialogTitle,
  formEnabled,
  durationLabel,
  overnight,
  previewStyle,
  openCreateDialog,
  openEditDialog,
  closeDialog,
  normalizeFormColor,
  saveShift
} = usePersonnelShiftForm({
  context,
  canCreate,
  canUpdate,
  isRowBusy,
  loadShifts,
  pageNum
});
</script>

<template>
  <section class="shift-maintenance-page">
    <header class="shift-maintenance-header">
      <div class="shift-maintenance-title">
        <h1>班次维护</h1>
        <div class="shift-maintenance-counts" aria-label="班次状态统计">
          <span><i class="is-active" />启用 {{ activeCount }}</span>
          <span><i class="is-disabled" />停用 {{ disabledCount }}</span>
        </div>
      </div>
      <div class="shift-maintenance-header-actions">
        <ElTooltip content="刷新班次" placement="bottom">
          <ElButton :icon="Refresh" :loading="isLoading" aria-label="刷新班次" @click="loadShifts" />
        </ElTooltip>
        <ElButton v-if="canCreate" type="primary" :icon="Plus" @click="openCreateDialog">新增班次</ElButton>
      </div>
    </header>

    <div class="shift-maintenance-toolbar" aria-label="班次查询">
      <ElSelect v-model="statusFilter" class="shift-status-filter" aria-label="启用状态" placeholder="全部状态" @change="searchShifts">
        <ElOption label="全部状态" value="" />
        <ElOption label="仅启用" value="1" />
        <ElOption label="仅停用" value="0" />
      </ElSelect>
      <ElInput
        v-model="keyword"
        clearable
        class="shift-name-filter"
        :prefix-icon="Search"
        placeholder="搜索班次名称"
        @keyup.enter="searchShifts"
        @clear="searchShifts"
      />
      <ElButton type="primary" @click="searchShifts">查询</ElButton>
      <ElButton :disabled="!hasFilters" @click="resetFilters">重置</ElButton>
      <span class="shift-maintenance-total">共 {{ total }} 个班次</span>
    </div>

    <ElAlert
      v-if="errorMessage"
      class="shift-maintenance-alert"
      :type="permissionDenied ? 'warning' : 'error'"
      :closable="false"
      :title="errorMessage"
      show-icon
    />

    <div class="shift-maintenance-table-wrap">
      <ElTable v-loading="isLoading" :data="shifts" row-key="banciId" height="100%">
        <template #empty>
          <ElEmpty :description="permissionDenied ? '当前账号没有班次查询权限' : (errorMessage ? '班次数据加载失败' : '暂无班次')">
            <ElButton v-if="!errorMessage && canCreate" type="primary" :icon="Plus" @click="openCreateDialog">新增班次</ElButton>
          </ElEmpty>
        </template>

        <ElTableColumn label="顺序" width="138" fixed>
          <template #default="scope">
            <div class="shift-order-actions">
              <ElTooltip content="移到最前" placement="top">
                <span><ElButton circle text :icon="Top" :disabled="!canMove(shiftFromRow(scope.row), 'top')" aria-label="移到最前" @click="moveShift(shiftFromRow(scope.row), 'top')" /></span>
              </ElTooltip>
              <ElTooltip content="上移" placement="top">
                <span><ElButton circle text :icon="ArrowUp" :disabled="!canMove(shiftFromRow(scope.row), 'up')" aria-label="上移" @click="moveShift(shiftFromRow(scope.row), 'up')" /></span>
              </ElTooltip>
              <ElTooltip content="下移" placement="top">
                <span><ElButton circle text :icon="ArrowDown" :disabled="!canMove(shiftFromRow(scope.row), 'down')" aria-label="下移" @click="moveShift(shiftFromRow(scope.row), 'down')" /></span>
              </ElTooltip>
              <ElTooltip content="移到最后" placement="top">
                <span><ElButton circle text :icon="Bottom" :disabled="!canMove(shiftFromRow(scope.row), 'bottom')" aria-label="移到最后" @click="moveShift(shiftFromRow(scope.row), 'bottom')" /></span>
              </ElTooltip>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="班次" min-width="210">
          <template #default="scope">
            <div class="shift-name-cell">
              <span class="shift-preview-chip" :style="rowPreviewStyle(shiftFromRow(scope.row))">{{ scope.row.banciName }}</span>
              <span class="shift-name-meta">
                <strong>{{ scope.row.banciName }}</strong>
                <small>#{{ scope.row.banciId }} · 排序 {{ scope.row.sortNum }}</small>
              </span>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="时段" min-width="190">
          <template #default="scope">
            <div class="shift-time-cell">
              <span><Clock />{{ timeRange(shiftFromRow(scope.row)) }}</span>
              <small>{{ durationText(shiftFromRow(scope.row)) }}</small>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="显示样式" min-width="180">
          <template #default="scope">
            <div class="shift-style-cell">
              <span class="shift-color-pair">
                <i :style="{backgroundColor: scope.row.qjColor}" />
                <i :style="{backgroundColor: scope.row.bjColor}" />
              </span>
              <span>{{ scope.row.typefaceSize }}px · {{ scope.row.bold ? '加粗' : '常规' }}</span>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="状态" width="132">
          <template #default="scope">
            <div class="shift-state-cell">
              <ElSwitch
                :model-value="scope.row.useflag === 1"
                :loading="isRowBusy(scope.row.banciId)"
                :disabled="!canUpdate || isRowBusy(scope.row.banciId)"
                aria-label="班次启用状态"
                @change="toggleShiftState(shiftFromRow(scope.row), $event)"
              />
              <ElTag :type="scope.row.useflag === 1 ? 'success' : 'info'" size="small" effect="plain">
                {{ scope.row.useflag === 1 ? '启用' : '停用' }}
              </ElTag>
            </div>
          </template>
        </ElTableColumn>

        <ElTableColumn label="更新时间" min-width="150">
          <template #default="scope"><span class="shift-updated-at">{{ updatedAt(scope.row.updateTime) }}</span></template>
        </ElTableColumn>

        <ElTableColumn label="操作" width="104" fixed="right">
          <template #default="scope">
            <div class="shift-row-actions">
              <ElTooltip :content="scope.row.useflag === 1 ? '停用后可编辑' : '编辑班次'" placement="top">
                <span>
                  <ElButton
                    circle
                    text
                    type="primary"
                    :icon="Edit"
                    :disabled="!canUpdate || scope.row.useflag === 1 || isRowBusy(scope.row.banciId)"
                    aria-label="编辑班次"
                    @click="openEditDialog(shiftFromRow(scope.row))"
                  />
                </span>
              </ElTooltip>
              <ElTooltip :content="scope.row.useflag === 1 ? '停用后可删除' : '删除班次'" placement="top">
                <span>
                  <ElButton
                    circle
                    text
                    type="danger"
                    :icon="Delete"
                    :disabled="!canDelete || scope.row.useflag === 1 || isRowBusy(scope.row.banciId)"
                    aria-label="删除班次"
                    @click="removeShift(shiftFromRow(scope.row))"
                  />
                </span>
              </ElTooltip>
            </div>
          </template>
        </ElTableColumn>
      </ElTable>
    </div>

    <footer class="shift-maintenance-footer">
      <ElPagination
        v-model:current-page="pageNum"
        v-model:page-size="pageSize"
        background
        layout="total, sizes, prev, pager, next"
        :total="total"
        :page-sizes="[20, 50, 100, 200]"
        @current-change="handlePageChange"
        @size-change="handlePageSizeChange"
      />
    </footer>

    <EmisDialog v-model="dialogOpen" :title="dialogTitle" width="min(760px, calc(100vw - 32px))" :close-on-click-modal="false">
      <ElAlert v-if="formError" class="shift-form-error" type="error" :closable="false" :title="formError" show-icon />
      <ElForm label-position="top" class="shift-form">
        <ElFormItem label="班次名称" required class="shift-form-wide">
          <ElInput v-model="shiftForm.banciName" maxlength="100" show-word-limit placeholder="例如：白班" />
        </ElFormItem>

        <ElFormItem label="开始时间" required>
          <ElTimeSelect v-model="shiftForm.startBsz" start="00:00" step="00:15" end="23:45" placeholder="选择开始时间" />
        </ElFormItem>
        <ElFormItem label="结束时间" required>
          <ElTimeSelect v-model="shiftForm.endBsz" start="00:00" step="00:15" end="23:45" placeholder="选择结束时间" />
        </ElFormItem>

        <div class="shift-duration-summary shift-form-wide">
          <span><Clock />班次时长</span>
          <strong>{{ durationLabel }}</strong>
          <ElTag v-if="overnight" size="small" type="warning" effect="plain">跨日</ElTag>
        </div>

        <ElFormItem label="文字颜色" required>
          <div class="shift-color-control">
            <ElColorPicker v-model="shiftForm.qjColor" aria-label="文字颜色选择器" />
            <ElInput v-model="shiftForm.qjColor" maxlength="7" aria-label="文字颜色色值" @blur="normalizeFormColor('qjColor')" />
          </div>
        </ElFormItem>
        <ElFormItem label="背景颜色" required>
          <div class="shift-color-control">
            <ElColorPicker v-model="shiftForm.bjColor" aria-label="背景颜色选择器" />
            <ElInput v-model="shiftForm.bjColor" maxlength="7" aria-label="背景颜色色值" @blur="normalizeFormColor('bjColor')" />
          </div>
        </ElFormItem>

        <ElFormItem label="字号">
          <ElInputNumber v-model="shiftForm.typefaceSize" :min="8" :max="72" :step="1" step-strictly controls-position="right" />
        </ElFormItem>
        <ElFormItem label="文字样式">
          <div class="shift-binary-control"><span>加粗</span><ElSwitch v-model="shiftForm.bold" aria-label="文字加粗" /></div>
        </ElFormItem>
        <ElFormItem label="启用状态" class="shift-form-wide">
          <div class="shift-binary-control shift-enabled-control">
            <span>{{ formEnabled ? '启用' : '停用' }}</span>
            <ElSwitch v-model="formEnabled" aria-label="启用班次" />
          </div>
        </ElFormItem>

        <div class="shift-live-preview shift-form-wide">
          <span class="shift-live-preview-label">效果预览</span>
          <div :style="previewStyle">{{ shiftForm.banciName || '班次' }}</div>
          <small>{{ shiftForm.startBsz }}-{{ shiftForm.endBsz }} · {{ durationLabel }}</small>
        </div>
      </ElForm>

      <template #footer>
        <ElButton @click="closeDialog()">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="saveShift">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.shift-maintenance-page { display: flex; min-height: 100%; flex-direction: column; color: #172f3b; background: #f5f8fa; }
.shift-maintenance-header { display: flex; min-height: 76px; align-items: center; justify-content: space-between; gap: 18px; padding: 16px 24px; border-bottom: 1px solid #dce6ea; background: #fff; }
.shift-maintenance-title { display: flex; min-width: 0; align-items: center; gap: 18px; }
.shift-maintenance-title h1 { margin: 0; color: #17313e; font-size: 20px; line-height: 1.3; letter-spacing: 0; }
.shift-maintenance-counts { display: flex; align-items: center; gap: 14px; color: #667b85; font-size: 12px; }
.shift-maintenance-counts span { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.shift-maintenance-counts i { width: 7px; height: 7px; border-radius: 50%; }
.shift-maintenance-counts i.is-active { background: #1d8a61; }
.shift-maintenance-counts i.is-disabled { background: #9aa8ae; }
.shift-maintenance-header-actions, .shift-row-actions, .shift-order-actions, .shift-state-cell { display: flex; align-items: center; }
.shift-maintenance-header-actions { gap: 8px; }
.shift-maintenance-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 24px; border-bottom: 1px solid #e2e9ed; background: #fff; }
.shift-status-filter { width: 132px; }
.shift-name-filter { width: min(320px, 100%); }
.shift-maintenance-total { margin-left: auto; color: #6f818a; font-size: 12px; white-space: nowrap; }
.shift-maintenance-alert { margin: 14px 24px 0; }
.shift-maintenance-table-wrap { min-height: 380px; flex: 1 1 auto; padding: 16px 24px 0; }
.shift-maintenance-table-wrap :deep(.el-table) { height: 100%; border: 1px solid #e0e8ec; }
.shift-maintenance-table-wrap :deep(.el-table__header th) { color: #526973; background: #f6f9fa; font-size: 12px; font-weight: 700; }
.shift-maintenance-table-wrap :deep(.el-table__cell) { padding-top: 8px; padding-bottom: 8px; }
.shift-order-actions { width: 120px; justify-content: center; gap: 1px; }
.shift-order-actions :deep(.el-button), .shift-row-actions :deep(.el-button) { width: 28px; height: 28px; margin: 0; }
.shift-name-cell { display: flex; min-width: 0; align-items: center; gap: 10px; }
.shift-preview-chip { display: grid; width: 82px; height: 32px; flex: 0 0 auto; place-items: center; overflow: hidden; border: 1px solid rgb(23 48 61 / 12%); border-radius: 5px; text-overflow: ellipsis; white-space: nowrap; }
.shift-name-meta { display: grid; min-width: 0; gap: 3px; }
.shift-name-meta strong { overflow: hidden; color: #1c3946; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.shift-name-meta small, .shift-time-cell small, .shift-updated-at { color: #839199; font-size: 11px; }
.shift-time-cell { display: grid; gap: 4px; }
.shift-time-cell > span { display: flex; align-items: center; gap: 6px; color: #294754; font-variant-numeric: tabular-nums; }
.shift-time-cell svg { width: 14px; height: 14px; color: #4d8793; }
.shift-style-cell { display: flex; align-items: center; gap: 9px; color: #4f6670; font-size: 12px; }
.shift-color-pair { display: inline-flex; overflow: hidden; border: 1px solid #d7e0e4; border-radius: 4px; }
.shift-color-pair i { display: block; width: 18px; height: 18px; }
.shift-state-cell { gap: 8px; }
.shift-row-actions { justify-content: center; gap: 4px; }
.shift-maintenance-footer { display: flex; min-height: 62px; align-items: center; justify-content: flex-end; padding: 10px 24px 14px; background: #fff; }
.shift-form-error { margin-bottom: 14px; }
.shift-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 18px; }
.shift-form-wide { grid-column: 1 / -1; }
.shift-form :deep(.el-select), .shift-form :deep(.el-input-number) { width: 100%; }
.shift-duration-summary { display: flex; min-height: 50px; align-items: center; gap: 10px; margin: -2px 0 18px; padding: 10px 12px; border: 1px solid #dbe6ea; border-radius: 6px; background: #f7fafb; }
.shift-duration-summary > span { display: flex; align-items: center; gap: 6px; color: #5d727c; font-size: 12px; }
.shift-duration-summary svg { width: 14px; }
.shift-duration-summary strong { color: #173946; font-size: 14px; }
.shift-color-control { display: grid; width: 100%; grid-template-columns: 40px minmax(0, 1fr); gap: 8px; }
.shift-color-control :deep(.el-color-picker), .shift-color-control :deep(.el-color-picker__trigger) { width: 40px; }
.shift-binary-control { display: flex; min-height: 32px; align-items: center; justify-content: space-between; gap: 12px; padding: 0 2px; color: #425c68; font-size: 13px; }
.shift-enabled-control { justify-content: flex-start; }
.shift-live-preview { display: grid; min-height: 128px; place-items: center; align-content: center; gap: 8px; overflow: hidden; padding: 18px; border: 1px solid #d7e3e7; border-radius: 6px; background: #f8fafb; }
.shift-live-preview-label { justify-self: start; color: #74858d; font-size: 11px; font-weight: 700; }
.shift-live-preview > div { display: grid; width: min(360px, 100%); min-height: 58px; place-items: center; overflow: hidden; border: 1px solid rgb(23 48 61 / 12%); border-radius: 5px; padding: 8px 14px; text-align: center; }
.shift-live-preview small { color: #74858d; font-size: 11px; font-variant-numeric: tabular-nums; }

@media (max-width: 760px) {
  .shift-maintenance-header { align-items: flex-start; flex-direction: column; padding: 14px 16px; }
  .shift-maintenance-title { width: 100%; align-items: flex-start; flex-direction: column; gap: 8px; }
  .shift-maintenance-header-actions { width: 100%; justify-content: flex-end; }
  .shift-maintenance-toolbar { padding-inline: 16px; }
  .shift-status-filter, .shift-name-filter { width: 100%; }
  .shift-maintenance-total { width: 100%; margin-left: 0; }
  .shift-maintenance-alert { margin-inline: 16px; }
  .shift-maintenance-table-wrap { padding-inline: 16px; }
  .shift-maintenance-footer { justify-content: flex-start; overflow-x: auto; padding-inline: 16px; }
  .shift-name-meta { display: none; }
  .shift-preview-chip { width: 96px; }
  .shift-form { grid-template-columns: 1fr; }
  .shift-form-wide { grid-column: auto; }
}

@media (prefers-reduced-motion: reduce) {
  .shift-maintenance-page :deep(*) { scroll-behavior: auto !important; transition-duration: 0s !important; animation-duration: 0s !important; }
}
</style>
