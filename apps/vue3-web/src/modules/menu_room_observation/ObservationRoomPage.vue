<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {Delete, Edit, Grid, Menu, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElDialog,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElSelect,
  ElSkeleton,
  ElTable,
  ElTableColumn
} from 'element-plus';
import {BedCardList, Pagination, WorkstationPatientOperations} from '@emis/ui-vue';
import type {ObservationPatient, ObservationRoomApiContext} from './observation-room-api';
import PatientDetailDrawer from '../patient-detail/PatientDetailDrawer.vue';
import {patientGreenChannelFlag, patientListVersion} from '../patient-detail/patient-detail-write-api';
import {
  bedGradeLabel,
  bedIsOccupied,
  bedOccupancyLabel,
  bedOperationGroups,
  initialSection,
  patientAge,
  patientBed,
  patientGenderLabel,
  roomMeta,
  type ObservationRoomProps,
  type Section
} from './composables/observation-room-shared';
import {useObservationBeds} from './composables/useObservationBeds';
import {useObservationPatients} from './composables/useObservationPatients';

const props = defineProps<ObservationRoomProps>();

const apiContext = computed<ObservationRoomApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken,
  user: props.user
}));

const section = ref<Section>(initialSection());

const {
  roomKey, inBed, bedSearch, bedViewMode, beds, selectedBed, bedError, isLoadingBeds,
  isUpdatingBed, bedDialogVisible, bedDialogMode, isSavingBed, patientOperationsRef, bedForm,
  roomBeds, occupiedBeds, bedCount, filteredRoomBeds, selectedBedId, bedDialogTitle,
  selectedBedOccupied, bedStayLabel, loadBeds, selectRoom, selectBed, selectBedRow,
  bedRowClassName, resetBedSearch, operationButtonTitle, openBedOperation,
  handlePatientOperationChanged, openCreateBed, openEditBed, saveBed, removeSelectedBed,
  handleBedDrop
} = useObservationBeds(apiContext);

const {
  patientRows, patientTotal, patientError, isLoadingPatients, patientQuery, pageConfig,
  dateRange, queryPatients, resetPatientQuery, updateDateRange, loadPatients, changePage,
  changePageSize
} = useObservationPatients(apiContext, section);

const sectionTitle = computed(() => section.value === 'beds' ? '床位卡' : section.value === 'patients' ? '留观患者' : '待分配患者');
const selectedPatientEmgSeq = ref<string | number>('');
const selectedPatientName = ref('');
const selectedPatientVersion = ref(0);
const selectedGreenChannel = ref('');
const detailOpen = ref(false);

function openPatientDetail(row: ObservationPatient) {
  selectedPatientEmgSeq.value = row.emgSeq ?? '';
  selectedPatientName.value = String(row.cstNam || '');
  selectedPatientVersion.value = patientListVersion(row);
  selectedGreenChannel.value = patientGreenChannelFlag(row);
  if (selectedPatientEmgSeq.value) detailOpen.value = true;
}

function switchSection(nextSection: Section) {
  section.value = nextSection;
  if (nextSection === 'beds') {
    void loadBeds();
    return;
  }
  // 不再在进入待分配页时清空患者类型，否则会覆盖该页约定的默认留观筛选。
  if (nextSection === 'patients') patientQuery.cstDspCod = '11';
  patientQuery.pageNum = 1;
  void loadPatients();
}

watch(() => [props.projectId, props.accessToken], () => {
  patientRows.value = [];
  beds.value = [];
  selectedBed.value = null;
  if (section.value === 'beds') void loadBeds();
  else void loadPatients();
});

onMounted(() => {
  if (section.value === 'beds') void loadBeds();
  else void loadPatients();
});
</script>

<template>
  <section class="observation-room-page" :class="{'is-bed-section': section === 'beds'}">
    <header class="page-header">
      <div class="page-title-block">
        <span class="page-title-icon" aria-hidden="true"><Grid /></span>
        <div>
          <h1>{{ sectionTitle }}</h1>
          <p v-if="section === 'beds'" aria-live="polite">{{ roomMeta[roomKey].label }} · {{ occupiedBeds }} 人在床</p>
          <p v-else aria-live="polite">当前查询共 {{ patientTotal }} 人</p>
        </div>
      </div>
    </header>

    <nav class="section-tabs" aria-label="留观病区工作区">
      <button type="button" :class="{active: section === 'beds'}" @click="switchSection('beds')">床位卡</button>
      <button type="button" :class="{active: section === 'patients'}" @click="switchSection('patients')">留观患者</button>
      <button type="button" :class="{active: section === 'waiting'}" @click="switchSection('waiting')">待分配患者</button>
    </nav>

    <template v-if="section === 'beds'">
      <div class="workspace-toolbar">
        <div class="room-tabs" role="tablist" aria-label="床位区域">
          <button v-for="(meta, key) in roomMeta" :key="key" type="button" :class="{active: roomKey === key}" role="tab" :aria-selected="roomKey === key" @click="selectRoom(key)">
            {{ meta.label }}
          </button>
        </div>
        <ElInput v-model="bedSearch" class="bed-search" clearable placeholder="搜索姓名 / 就诊号 / 床位号" aria-label="搜索床位">
          <template #prefix><Search /></template>
        </ElInput>
        <div class="bed-view-actions">
          <ElCheckbox v-model="inBed" true-value="1" false-value="2" @change="loadBeds">仅显示在床患者</ElCheckbox>
          <div class="view-switch" role="group" aria-label="床位显示方式">
            <button type="button" :class="{active: bedViewMode === 'cards'}" :aria-pressed="bedViewMode === 'cards'" title="卡片视图" @click="bedViewMode = 'cards'">
              <Grid aria-hidden="true" />
            </button>
            <button type="button" :class="{active: bedViewMode === 'list'}" :aria-pressed="bedViewMode === 'list'" title="列表视图" @click="bedViewMode = 'list'">
              <Menu aria-hidden="true" />
            </button>
          </div>
          <div class="bed-admin-actions" aria-label="床位管理">
            <ElButton :icon="Refresh" :loading="isLoadingBeds" title="刷新床位" aria-label="刷新床位" @click="loadBeds" />
            <ElButton :icon="Edit" :disabled="!selectedBed || isUpdatingBed" title="编辑床位" aria-label="编辑床位" @click="openEditBed" />
            <ElButton :icon="Delete" type="danger" plain :disabled="!selectedBed || selectedBedOccupied || isUpdatingBed" title="删除床位" aria-label="删除床位" @click="removeSelectedBed" />
            <ElButton type="primary" :icon="Plus" @click="openCreateBed">新增床位</ElButton>
          </div>
        </div>
      </div>

      <ElAlert v-if="bedError" class="page-alert" type="error" :closable="false" :title="bedError" />
      <div class="bed-workspace">
        <div class="bed-board" aria-live="polite">
          <div class="bed-results-meta">
            <strong>{{ roomMeta[roomKey].label }}</strong>
            <span>显示 {{ filteredRoomBeds.length }} / {{ bedCount }} 张床位</span>
          </div>
          <ElSkeleton v-if="isLoadingBeds" class="bed-skeleton" :rows="8" animated />
          <ElEmpty v-else-if="!bedError && !filteredRoomBeds.length" :description="roomBeds.length ? '没有匹配搜索的床位' : '当前区域暂无床位'">
            <ElButton v-if="roomBeds.length" @click="resetBedSearch">清除搜索</ElButton>
            <ElButton v-else type="primary" :icon="Plus" @click="openCreateBed">新增床位</ElButton>
          </ElEmpty>
          <BedCardList
            v-else-if="!bedError && bedViewMode === 'cards'"
            :beds="filteredRoomBeds"
            :room-type="roomMeta[roomKey].type"
            patient-number-id="0"
            :active-bed-id="selectedBedId"
            :enable-drag="true"
            :show-empty-state="true"
            @selected="selectBed"
            @drop="handleBedDrop"
            @copy-success="ElMessage.success('就诊卡号已复制')"
          />
          <div v-else-if="!bedError" class="bed-list-view">
            <ElTable
              :data="filteredRoomBeds"
              row-key="bedid"
              size="small"
              :row-class-name="bedRowClassName"
              highlight-current-row
              @row-click="selectBedRow"
            >
              <ElTableColumn prop="bedNum" label="床位" width="90" />
              <ElTableColumn label="状态" width="92"><template #default="{row}">{{ bedOccupancyLabel(row) }}</template></ElTableColumn>
              <ElTableColumn prop="cstNam" label="患者" min-width="100" show-overflow-tooltip />
              <ElTableColumn label="性别 / 年龄" width="108"><template #default="{row}">{{ bedIsOccupied(row) ? `${patientGenderLabel(row)} / ${patientAge(row)}` : '/' }}</template></ElTableColumn>
              <ElTableColumn label="分级" width="82"><template #default="{row}">{{ bedGradeLabel(row) }}</template></ElTableColumn>
              <ElTableColumn label="留观时长" width="100"><template #default="{row}">{{ bedIsOccupied(row) ? bedStayLabel(row) : '/' }}</template></ElTableColumn>
              <ElTableColumn prop="vstCad" label="就诊卡号" min-width="120" show-overflow-tooltip />
              <ElTableColumn prop="doctorName" label="主诊医生" min-width="96" show-overflow-tooltip />
              <ElTableColumn prop="preDgnCod" label="初步诊断" min-width="160" show-overflow-tooltip />
            </ElTable>
          </div>
        </div>
        <aside class="bed-detail" aria-label="床位操作">
          <div class="panel-heading">
            <h2>床位操作</h2>
          </div>
          <div class="operation-groups">
            <section v-for="(group, groupIndex) in bedOperationGroups" :key="group.label" class="operation-group" :class="`operation-group--${groupIndex}`">
              <h3>{{ group.label }}</h3>
              <div class="operation-grid">
                <ElButton
                  v-for="action in group.actions"
                  :key="action.key"
                  class="operation-action"
                  :class="{'is-danger-action': action.danger}"
                  :type="action.danger ? 'danger' : undefined"
                  :plain="Boolean(action.danger)"
                  :icon="action.icon"
                  :disabled="!selectedBedOccupied || isUpdatingBed"
                  :loading="action.key === 'clear-bed' && isUpdatingBed"
                  :title="operationButtonTitle(action)"
                  @click="openBedOperation(action)"
                >
                  {{ action.label }}
                </ElButton>
              </div>
            </section>
          </div>
        </aside>
      </div>
    </template>

    <template v-else>
      <form class="filter-bar" @submit.prevent="queryPatients">
        <div class="filter-field date-field"><label for="observation-date">预检日期</label><ElDatePicker id="observation-date" :model-value="dateRange" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" @update:model-value="updateDateRange" /></div>
        <div class="filter-field"><label for="observation-name">患者姓名</label><ElInput id="observation-name" v-model="patientQuery.cstNam" clearable placeholder="按姓名查询" /></div>
        <div class="filter-field"><label for="observation-card">就诊卡号</label><ElInput id="observation-card" v-model="patientQuery.vstCad" clearable placeholder="按就诊卡查询" /></div>
        <div class="filter-field"><label for="observation-status">患者类型</label><ElSelect id="observation-status" v-model="patientQuery.cstDspCod" clearable><ElOption label="全部" value="" /><ElOption label="留观患者" value="11" /><ElOption label="留抢患者" value="6" /></ElSelect></div>
        <div class="filter-checks"><ElCheckbox v-model="patientQuery.usingBed">已占用床位</ElCheckbox><ElCheckbox v-model="patientQuery.noWriteWs">未写病历</ElCheckbox></div>
        <div class="filter-actions"><ElButton @click="resetPatientQuery">重置</ElButton><ElButton type="primary" native-type="submit" :loading="isLoadingPatients">查询</ElButton></div>
      </form>
      <ElAlert v-if="patientError" class="page-alert" type="error" :closable="false" :title="patientError" />
      <section class="table-section" aria-labelledby="patient-table-title">
        <div class="panel-heading"><div><h2 id="patient-table-title">{{ sectionTitle }}</h2><span>患者数据由服务端按项目与岗位权限返回。</span></div><span v-if="isLoadingPatients" class="loading-label" role="status">正在加载</span></div>
        <div class="table-wrap">
          <ElTable :data="patientRows" row-key="emgSeq" height="100%" size="small" :empty-text="patientError ? '接口请求失败' : '当前查询暂无患者记录'">
            <ElTableColumn type="index" label="#" width="52" align="center" />
            <ElTableColumn prop="emgDat" label="预检时间" min-width="150" show-overflow-tooltip />
            <ElTableColumn prop="vstCad" label="就诊卡号" min-width="120" show-overflow-tooltip />
            <ElTableColumn prop="cstNam" label="姓名" width="88" show-overflow-tooltip />
            <ElTableColumn prop="cstSexCodName" label="性别" width="68" />
            <ElTableColumn label="年龄" width="82"><template #default="{row}">{{ patientAge(row) }}</template></ElTableColumn>
            <ElTableColumn prop="emgDepCodName" label="分级" width="88" show-overflow-tooltip />
            <ElTableColumn label="床位" min-width="110" show-overflow-tooltip><template #default="{row}">{{ patientBed(row) }}</template></ElTableColumn>
            <ElTableColumn prop="cstDspCodName" label="患者类型" min-width="100" show-overflow-tooltip />
            <ElTableColumn prop="preDgnCod" label="初步印象" min-width="180" show-overflow-tooltip />
            <ElTableColumn prop="doctorName" label="负责医生" min-width="100" show-overflow-tooltip />
            <ElTableColumn label="操作" width="88" fixed="right">
              <template #default="{row}">
                <ElButton link type="primary" @click.stop="openPatientDetail(row)">详情</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </div>
      </section>
      <footer class="pagination-footer"><Pagination v-model="pageConfig" :page-sizes="[20, 50, 100]" @turning-page="changePage" @turning-size="changePageSize" /></footer>
    </template>

    <ElDialog v-model="bedDialogVisible" :title="bedDialogTitle" width="min(520px, calc(100vw - 32px))" destroy-on-close align-center>
      <ElForm class="bed-form" label-position="top" @submit.prevent="saveBed">
        <ElFormItem label="床位号" required>
          <ElInput v-model="bedForm.bedNum" maxlength="64" autofocus :disabled="bedDialogMode === 'edit' && selectedBedOccupied" @keyup.enter="saveBed" />
        </ElFormItem>
        <ElFormItem label="床位区域" required>
          <ElSelect v-model="bedForm.type" :disabled="bedDialogMode === 'edit' && selectedBedOccupied">
            <ElOption v-for="meta in roomMeta" :key="meta.bedType" :label="meta.label" :value="meta.bedType" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="床位位置">
          <ElInput v-model="bedForm.bedPlace" maxlength="150" placeholder="例如：留观区 A 区" />
        </ElFormItem>
        <ElFormItem label="显示顺序">
          <ElInputNumber v-model="bedForm.orderNum" :min="0" :max="9999" controls-position="right" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="bedDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="isSavingBed" @click="saveBed">保存</ElButton>
      </template>
    </ElDialog>

    <WorkstationPatientOperations
      ref="patientOperationsRef"
      role="nurse"
      :project-id="projectId"
      :api-base-url="apiBaseUrl"
      :access-token="accessToken"
      :hospital-code="user?.hospitalCode"
      @changed="handlePatientOperationChanged"
    />
    <PatientDetailDrawer
      v-model="detailOpen"
      :project-id="projectId"
      :api-base-url="apiBaseUrl"
      :access-token="accessToken"
      :emg-seq="selectedPatientEmgSeq"
      :patient-name="selectedPatientName"
      :patient-version="selectedPatientVersion"
      :green-channel="selectedGreenChannel"
      :user="user"
      @changed="loadPatients"
    />
  </section>
</template>

<style scoped>
.observation-room-page {
  min-height: 100%;
  color: #28364a;
  background: #f5f7fb;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
}
.observation-room-page.is-bed-section {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
}

.page-header {
  display: flex;
  min-height: 62px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 10px 18px;
  border-bottom: 1px solid #e3e8ef;
  background: #fff;
}
.page-title-block { display: flex; min-width: 0; align-items: center; gap: 11px; }
.page-title-icon {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  border-radius: 7px;
  color: #0c68d6;
  background: #edf5ff;
}
.page-title-icon svg { width: 19px; height: 19px; }
.page-title-block h1 { margin: 0; color: #1f2e43; font-size: 18px; font-weight: 750; line-height: 1.2; }
.page-title-block p { margin: 4px 0 0; color: #728095; font-size: 11px; }
.bed-search { width: 238px; flex: 0 1 238px; }
.bed-search :deep(.el-input__wrapper) { min-height: 30px; border-radius: 5px; }

.section-tabs {
  display: flex;
  min-height: 40px;
  flex: 0 0 auto;
  align-items: flex-end;
  gap: 4px;
  padding: 0 18px;
  border-bottom: 1px solid #dfe5ed;
  background: #fff;
}
.section-tabs button {
  position: relative;
  min-height: 39px;
  border: 0;
  padding: 0 16px;
  color: #596a7f;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
}
.section-tabs button::after { position: absolute; right: 14px; bottom: -1px; left: 14px; height: 2px; background: transparent; content: ''; }
.section-tabs button:hover { color: #0c68d6; }
.section-tabs button:focus-visible { outline: 2px solid rgb(12 104 214 / 28%); outline-offset: -3px; }
.section-tabs button.active { color: #0c68d6; font-weight: 700; }
.section-tabs button.active::after { background: #0c68d6; }

.workspace-toolbar,
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 18px;
  border-bottom: 1px solid #e1e6ed;
  background: #fff;
}
.workspace-toolbar { flex: 0 0 auto; }
.room-tabs { display: flex; min-width: 0; flex: 1 1 auto; align-items: center; gap: 5px; }
.room-tabs button {
  min-height: 30px;
  border: 1px solid #dce3ec;
  border-radius: 5px;
  padding: 0 10px;
  color: #56677c;
  background: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  white-space: nowrap;
}
.room-tabs button:hover { border-color: #93bcea; color: #0c68d6; }
.room-tabs button:focus-visible,
.view-switch button:focus-visible { outline: 2px solid rgb(12 104 214 / 24%); outline-offset: 2px; }
.room-tabs button.active { border-color: #0c68d6; color: #fff; background: #0c68d6; }
.bed-view-actions { display: flex; min-width: 0; flex: 0 0 auto; align-items: center; gap: 8px; }
.view-switch { display: inline-flex; overflow: hidden; border: 1px solid #d7e0ea; border-radius: 5px; background: #f8fafc; }
.view-switch button {
  display: inline-flex;
  width: 32px;
  min-height: 30px;
  align-items: center;
  justify-content: center;
  border: 0;
  padding: 0;
  color: #6a788a;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
}
.view-switch button + button { border-left: 1px solid #d7e0ea; }
.view-switch button svg { width: 14px; height: 14px; }
.view-switch button.active { color: #0c68d6; background: #eaf4ff; font-weight: 650; }
.bed-admin-actions { display: flex; align-items: center; gap: 6px; }
.bed-admin-actions :deep(.el-button) { min-height: 30px; margin-left: 0; border-radius: 5px; }
.bed-admin-actions :deep(.el-button:not(:last-child)) { width: 30px; padding: 0; }

.page-alert { flex: 0 0 auto; margin: 8px 18px 0; border-radius: 5px; }
.bed-workspace {
  display: grid;
  min-width: 0;
  min-height: 0;
  flex: 1 1 auto;
  grid-template-columns: minmax(0, 1fr) 320px;
  align-items: stretch;
  gap: 12px;
  overflow: hidden;
  padding: 12px 18px 16px;
}
.bed-board {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding: 10px;
  border: 1px solid #dce4ed;
  border-radius: 6px;
  background: #eef3f8;
  scrollbar-gutter: stable;
}
.bed-results-meta { display: flex; min-height: 30px; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.bed-results-meta strong { color: #33445a; font-size: 12px; }
.bed-results-meta span { color: #7c8999; font-size: 10px; }
.bed-skeleton { padding: 10px; border: 1px solid #e1e7ee; border-radius: 7px; background: #fff; }
.bed-list-view { overflow: hidden; border: 1px solid #dfe5ed; border-radius: 7px; background: #fff; }
.bed-list-view :deep(.el-table th.el-table__cell) { height: 38px; color: #56677a; background: #f6f8fb; }
.bed-list-view :deep(.el-table td.el-table__cell) { height: 39px; cursor: pointer; }
.bed-list-view :deep(.el-table .is-selected-bed td.el-table__cell) { background: #edf5ff; }

.bed-detail {
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  border: 1px solid #dce3eb;
  border-radius: 6px;
  background: #fff;
  scrollbar-gutter: stable;
}
.panel-heading {
  position: sticky;
  z-index: 2;
  top: 0;
  display: flex;
  min-height: 46px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border-bottom: 1px solid #e8edf2;
  background: #fff;
}
.panel-heading h2 { margin: 0; color: #27374d; font-size: 13px; font-weight: 750; }
.panel-heading span { display: block; margin-top: 3px; color: #7b8898; font-size: 10px; }
.panel-heading .loading-label { flex: 0 0 auto; margin: 0; color: #0c68d6; }
.operation-group h3 { margin: 0 0 8px; color: #47576c; font-size: 10px; font-weight: 750; }

.operation-groups { padding: 10px 10px 12px; }
.operation-group + .operation-group { margin-top: 10px; padding-top: 10px; border-top: 1px solid #edf1f5; }
.operation-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; }
.operation-grid :deep(.el-button) {
  display: flex;
  min-width: 0;
  min-height: 58px;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  margin: 0;
  border-color: #dfe6ee;
  border-radius: 6px;
  padding: 5px 2px;
  color: #3e70aa;
  background: #fff;
}
.operation-grid :deep(.el-button + .el-button) { margin-left: 0; }
.operation-grid :deep(.el-button:hover) { border-color: #a9c9eb; color: #0c68d6; background: #f4f9ff; }
.operation-grid :deep(.el-button .el-icon) { margin-right: 0; font-size: 18px; }
.operation-grid :deep(.el-button > span) { max-width: 100%; font-size: 9px; line-height: 1.2; white-space: normal; }
.operation-group--1 .operation-grid :deep(.el-button) { color: #397fc0; }
.operation-group--2 .operation-grid :deep(.el-button) { color: #7658bb; }
.operation-group--3 .operation-grid :deep(.el-button) { color: #567292; }
.operation-grid :deep(.is-danger-action) { border-color: #f2d6d6; color: #d83b3b; background: #fffafa; }

.filter-bar { flex-wrap: wrap; }
.filter-actions,
.filter-checks { display: flex; align-items: center; gap: 8px; }
.filter-checks { min-height: 32px; }
.filter-field { min-width: 142px; flex: 1 1 142px; }
.date-field { flex-basis: 260px; }
.filter-field label { display: block; margin-bottom: 5px; color: #536579; font-size: 11px; line-height: 1; }
.filter-field :deep(.el-input),
.filter-field :deep(.el-select),
.filter-field :deep(.el-date-editor) { width: 100%; }
.filter-field :deep(.el-input__wrapper),
.filter-field :deep(.el-range-editor.el-input__wrapper) { min-height: 32px; border-radius: 5px; }
.bed-form :deep(.el-select),
.bed-form :deep(.el-input-number) { width: 100%; }
.table-section { display: flex; min-width: 0; min-height: 360px; flex-direction: column; margin: 14px 22px 0; overflow: hidden; border: 1px solid #dce3eb; border-radius: 7px; background: #fff; }
.table-wrap { min-width: 0; min-height: 0; flex: 1 1 auto; overflow: auto; }
.table-wrap :deep(.el-table) { height: 100%; }
.table-wrap :deep(.el-table th.el-table__cell) { height: 36px; padding: 5px 0; color: #536579; font-weight: 700; background: #f7f9fb; }
.table-wrap :deep(.el-table td.el-table__cell) { height: 36px; padding: 4px 0; }
.table-wrap :deep(.el-table .cell) { padding: 0 8px; font-size: 11px; line-height: 24px; }
.pagination-footer { display: flex; min-height: 48px; align-items: center; justify-content: flex-end; padding: 2px 22px; border-top: 1px solid #dce3eb; background: #fff; }

@media (max-width: 1180px) {
  .bed-search { width: 200px; flex-basis: 200px; }
  .workspace-toolbar { gap: 8px; }
}

@media (max-width: 980px) {
  .observation-room-page.is-bed-section { height: auto; min-height: 100%; overflow: visible; }
  .workspace-toolbar { flex-wrap: wrap; }
  .room-tabs { flex-basis: calc(100% - 220px); }
  .bed-search { flex: 1 1 200px; }
  .bed-view-actions { width: 100%; justify-content: flex-end; }
  .bed-workspace { grid-template-columns: 1fr; overflow: visible; }
  .bed-board,
  .bed-detail { width: 100%; overflow: visible; }
  .operation-grid { grid-template-columns: repeat(auto-fit, minmax(74px, 1fr)); }
}

@media (max-width: 760px) {
  .page-header,
  .workspace-toolbar,
  .filter-bar { padding-right: 12px; padding-left: 12px; }
  .bed-search { width: 100%; flex-basis: auto; }
  .section-tabs { overflow-x: auto; padding-right: 12px; padding-left: 12px; }
  .workspace-toolbar { align-items: stretch; flex-direction: column; }
  .room-tabs { width: 100%; flex-basis: auto; overflow-x: auto; }
  .bed-view-actions { width: 100%; flex-wrap: wrap; justify-content: space-between; }
  .page-alert { margin-right: 12px; margin-left: 12px; }
  .bed-workspace { padding-right: 12px; padding-left: 12px; }
  .filter-actions,
  .filter-checks { width: 100%; }
  .filter-actions { justify-content: flex-end; }
  .filter-field,
  .date-field { width: 100%; min-width: 100%; }
  .table-section { margin-right: 12px; margin-left: 12px; }
  .pagination-footer { justify-content: flex-start; overflow-x: auto; padding-right: 12px; padding-left: 12px; }
}

@media (max-width: 420px) {
  .bed-admin-actions { width: 100%; }
  .bed-admin-actions :deep(.el-button:last-child) { flex: 1 1 auto; }
  .operation-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
