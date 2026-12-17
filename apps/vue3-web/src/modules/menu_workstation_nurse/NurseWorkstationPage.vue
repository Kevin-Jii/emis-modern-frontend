<script setup lang="ts">
import {computed, onMounted, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {Pagination, WorkstationPatientList} from '@emis/ui-vue';
import {
  ElAlert, ElButton, ElDatePicker, ElDialog, ElDropdown, ElDropdownItem, ElDropdownMenu, ElForm,
  ElFormItem, ElIcon, ElInput, ElInputNumber, ElLoading, ElOption, ElSelect,
  ElSkeleton, ElTable, ElTableColumn
} from 'element-plus';
import {ArrowDown, Delete, Download, Edit, Plus, Refresh, Search, Tickets} from '@element-plus/icons-vue';
import {defineDocumentAsyncComponent} from '../document-center/document-async-component';
import {nursingSheetNavigation} from '../menu-manage-nursing/nursing-sheet-navigation';
import type {NurseWorkstationApiContext} from './nurse-workstation-api';
import {
  nurseWorkstationPageContracts, type NurseWorkstationPageContract
} from './nurse-workstation-contract';
import {patientBed, readValue, rowKey, stateClass, type Props} from './composables/nurse-workstation-shared';
import {useNurseWorkstationList} from './composables/nurse-workstation-use-list';
import {useNurseWorkstationForm} from './composables/nurse-workstation-use-form';
import {useNurseWorkstationActions} from './composables/nurse-workstation-use-actions';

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

const {
  filters, patients, rows, total, permissions, selectedEmgSeq, patientSearch,
  loadingPatients, loadingRows, initialLoading, errorMessage,
  selectedPatient, showPatientPanel, canCreate, hasRowOperations, pageConfig,
  loadRows, loadPage, selectPatient,
  submitFilters, resetFilters, handlePageChange, handlePageSizeChange, exportCsv
} = useNurseWorkstationList({props, context, currentPage, isDocumentPrintingPage});

const {
  formVisible, formSaving, formMode, editingRecord,
  openCreate, openEdit, saveForm, textField, numberField, setField
} = useNurseWorkstationForm({context, currentPage, selectedPatient, loadRows});

const {openNursingSheet, runAction, removeRecord, actionDisabled} = useNurseWorkstationActions({
  context, currentPage, permissions, selectedPatient, loadRows, route, router
});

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
