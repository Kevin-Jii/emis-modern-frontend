<script setup lang="ts">
import {computed, onMounted, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {
  doctorWorkstationPageContracts,
  type BusinessApplicationProps, type DoctorWorkstationPageContract
} from '@emis/runtime-contract';
import {
  ElAlert, ElButton, ElDatePicker, ElEmpty, ElForm, ElFormItem, ElInput, ElInputNumber,
  ElLoading, ElOption, ElPagination, ElRadioButton, ElRadioGroup, ElSelect,
  ElSkeleton, ElTable, ElTableColumn, ElTag
} from 'element-plus';
import {Delete, Download, Edit, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDialog, WorkstationPatientList} from '@emis/ui-vue';
import type {DoctorWorkstationApiContext} from './doctor-workstation-api';
import {
  money, numeric, orderCategory, orderType, patientBed, stateLabel, stateTagType
} from './composables/doctor-workstation-shared';
import {useDoctorWorkstationList} from './composables/useDoctorWorkstationList';
import {useDoctorOrderEditor} from './composables/useDoctorOrderEditor';
import {useDoctorRecordActions} from './composables/useDoctorRecordActions';

type Props = BusinessApplicationProps;

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const vLoading = ElLoading.directive;
const context = computed<DoctorWorkstationApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken
}));
const currentPage = computed<DoctorWorkstationPageContract>(() => {
  const path = route.path.replace(/\/+$/, '') || '/';
  return doctorWorkstationPageContracts.find(page => (
    page.routePath === path || `/${page.componentPath}` === path
    || `/src/${page.componentPath}` === path || `/${page.legacyRouteName}` === path
  )) || doctorWorkstationPageContracts[0];
});

const {
  patients, rows, total, selectedEmgSeq, patientSearch, loadingPatients, loadingRows,
  initialLoading, errorMessage, permissions, filters, selectedRevocations,
  selectedPatient, isOrderPage, isRevocationPage, isChargePage, stateOptions,
  loadRows, loadPage, selectPatient, submitFilters, resetFilters, exportCsv
} = useDoctorWorkstationList({props, context, currentPage});

const {
  orderDialogVisible, orderSaving, orderMode, orderForm,
  supplyOptions, supplyLoading, supplyDictionaryError,
  supplyFieldError, supplySelectDisabled,
  loadSupplyDictionary, changeSupplyCode, openCreateOrder, openEditOrder, saveOrder, removeOrder
} = useDoctorOrderEditor({context, selectedPatient, loadRows, route, router});

const {
  actionDialogVisible, actionSaving, actionKind, actionForm, actionDialogTitle,
  openAction, submitAction, handleRevocationSelection, selectableForRevocation,
  canEdit, canDelete, canStop, canRevoke, canCancelCharge
} = useDoctorRecordActions({context, currentPage, permissions, selectedRevocations, loadRows});

watch(() => [props.projectId, props.accessToken, currentPage.value.key], () => {
  filters.pageNum = 1;
  filters.state = '';
  void loadPage();
});
watch(() => [props.projectId, props.accessToken], () => void loadSupplyDictionary());
onMounted(() => {
  void loadPage();
  void loadSupplyDictionary();
});
</script>

<template>
  <section class="doctor-page" :aria-busy="initialLoading || loadingRows">
    <WorkstationPatientList
      v-model:search="patientSearch"
      :patients="patients"
      :selected-emg-seq="selectedEmgSeq"
      :loading="loadingPatients"
      @patient-selected="selectPatient"
      @refresh="loadPage"
    />

    <main class="clinical-pane">
      <header class="clinical-header">
        <div class="clinical-title">
          <div>
            <h1>{{ currentPage.title }}</h1>
            <p v-if="selectedPatient">
              <strong>{{ selectedPatient.cstNam }}</strong>
              <span>{{ patientBed(selectedPatient) }}</span>
              <span>{{ selectedPatient.vstCad || '无就诊卡号' }}</span>
              <span v-if="selectedPatient.hisYsZd">{{ selectedPatient.hisYsZd }}</span>
            </p>
            <p v-else>请选择左侧患者</p>
          </div>
        </div>
        <div class="header-actions">
          <ElButton v-if="isRevocationPage && permissions.update" type="danger" plain :disabled="!selectedRevocations.length" @click="openAction('revoke', selectedRevocations)">
            撤销所选{{ selectedRevocations.length ? `（${selectedRevocations.length}）` : '' }}
          </ElButton>
          <ElButton v-if="permissions.export" :icon="Download" @click="exportCsv">导出</ElButton>
          <ElButton v-if="isOrderPage && permissions.create" type="primary" :icon="Plus" :disabled="!selectedPatient" @click="openCreateOrder">开立医嘱</ElButton>
        </div>
      </header>

      <section class="filter-bar" aria-label="查询条件">
        <ElInput v-model="filters.condition" class="filter-keyword" clearable :prefix-icon="Search" :placeholder="isChargePage ? '费用名称或编号' : '医嘱名称或编号'" @keyup.enter="submitFilters" />
        <ElDatePicker
          v-model="filters.dateRange" type="daterange" value-format="YYYY-MM-DD" unlink-panels
          range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期"
        />
        <ElSelect v-model="filters.state" class="filter-state" clearable placeholder="全部状态">
          <ElOption v-for="item in stateOptions" :key="item[0]" :label="item[1]" :value="item[0]" />
        </ElSelect>
        <ElButton type="primary" :icon="Search" @click="submitFilters">查询</ElButton>
        <ElButton :icon="Refresh" @click="resetFilters">重置</ElButton>
      </section>

      <ElAlert v-if="errorMessage" class="page-alert" type="error" :closable="false" :title="errorMessage" show-icon />

      <section v-if="initialLoading" class="loading-state" aria-label="正在加载">
        <ElSkeleton :rows="8" animated />
      </section>
      <section v-else class="table-region" v-loading="loadingRows">
        <ElTable
          v-if="rows.length" :data="rows" height="100%" border stripe row-key="recordId"
          @selection-change="handleRevocationSelection"
        >
          <ElTableColumn v-if="isRevocationPage" type="selection" width="44" :selectable="selectableForRevocation" />

          <template v-if="!isChargePage">
            <ElTableColumn prop="businessNo" label="医嘱编号" min-width="178" show-overflow-tooltip />
            <ElTableColumn label="医嘱内容" min-width="210" show-overflow-tooltip>
              <template #default="{row}">
                <div class="order-name"><strong>{{ row.orderName || '-' }}</strong><span>{{ row.ypgg || '' }}</span></div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="类别" width="86"><template #default="{row}">{{ orderCategory(row.orderFlag) }}</template></ElTableColumn>
            <ElTableColumn label="类型" width="68"><template #default="{row}">{{ orderType(row.yzlx) }}</template></ElTableColumn>
            <ElTableColumn label="剂量" width="92"><template #default="{row}">{{ row.drugQuan || '-' }} {{ row.zxdw || '' }}</template></ElTableColumn>
            <ElTableColumn prop="frequName" label="频次" min-width="88" show-overflow-tooltip />
            <ElTableColumn prop="supplyName" label="给药方式" min-width="96" show-overflow-tooltip />
            <ElTableColumn prop="startTime" label="开始时间" min-width="148" />
            <ElTableColumn prop="physicianName" label="开立医生" width="90" />
            <ElTableColumn label="状态" width="86" fixed="right">
              <template #default="{row}"><ElTag size="small" effect="plain" :type="stateTagType(row.state)">{{ stateLabel(row.state) }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="操作" :width="isOrderPage ? 190 : 84" fixed="right">
              <template #default="{row}">
                <div class="row-actions">
                  <template v-if="isOrderPage">
                    <ElButton link type="primary" :icon="Edit" :disabled="!canEdit(row)" @click="openEditOrder(row)">修改</ElButton>
                    <ElButton link type="warning" :disabled="!canStop(row)" @click="openAction('stop', [row])">停止</ElButton>
                    <ElButton link type="danger" :icon="Delete" :disabled="!canDelete(row)" @click="removeOrder(row)">删除</ElButton>
                  </template>
                  <ElButton v-else link type="danger" :disabled="!canRevoke(row)" @click="openAction('revoke', [row])">撤销</ElButton>
                </div>
              </template>
            </ElTableColumn>
          </template>

          <template v-else>
            <ElTableColumn prop="businessNo" label="费用编号" min-width="158" show-overflow-tooltip />
            <ElTableColumn label="费用项目" min-width="210" show-overflow-tooltip>
              <template #default="{row}"><div class="order-name"><strong>{{ row.xmmc || row.fymc || row.chargeName || '-' }}</strong><span>{{ row.ypgg || '' }}</span></div></template>
            </ElTableColumn>
            <ElTableColumn label="分类" width="90"><template #default="{row}">{{ orderCategory(row.orderFlag) }}</template></ElTableColumn>
            <ElTableColumn label="数量" width="82"><template #default="{row}">{{ row.sl || '-' }} {{ row.dw || '' }}</template></ElTableColumn>
            <ElTableColumn label="单价" width="88"><template #default="{row}">¥ {{ money(row.dj) }}</template></ElTableColumn>
            <ElTableColumn label="金额" width="96"><template #default="{row}"><strong>¥ {{ money(row.jine || row.money) }}</strong></template></ElTableColumn>
            <ElTableColumn label="发药" width="72"><template #default="{row}">{{ numeric(row.fypb) > 0 ? '已发药' : '未发药' }}</template></ElTableColumn>
            <ElTableColumn label="收费" width="72"><template #default="{row}">{{ numeric(row.sfbz) > 0 ? '已收费' : numeric(row.sfbz) < 0 ? '已退费' : '未收费' }}</template></ElTableColumn>
            <ElTableColumn prop="occurredAt" label="业务时间" min-width="148" />
            <ElTableColumn label="状态" width="86" fixed="right">
              <template #default="{row}"><ElTag size="small" effect="plain" :type="stateTagType(row.state)">{{ stateLabel(row.state) }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="操作" width="84" fixed="right">
              <template #default="{row}"><ElButton link type="danger" :disabled="!canCancelCharge(row)" @click="openAction('cancel', [row])">撤销</ElButton></template>
            </ElTableColumn>
          </template>
        </ElTable>
        <ElEmpty v-else :image-size="72" :description="selectedPatient ? `暂无${currentPage.title}记录` : '请先选择患者'" />
      </section>

      <footer class="pagination-bar">
        <span>共 {{ total }} 条</span>
        <ElPagination
          v-model:current-page="filters.pageNum" v-model:page-size="filters.pageSize"
          :page-sizes="[10, 20, 50, 100]" :total="total" layout="sizes, prev, pager, next"
          @current-change="loadRows" @size-change="filters.pageNum = 1; loadRows()"
        />
      </footer>
    </main>

    <EmisDialog
      v-model="orderDialogVisible" :title="orderMode === 'create' ? '开立医嘱' : '修改医嘱'"
      width="min(760px, calc(100vw - 32px))" destroy-on-close append-to-body :close-on-click-modal="false"
    >
      <ElForm label-position="top" class="order-form">
        <ElFormItem label="医嘱类型" required>
          <ElRadioGroup v-model="orderForm.yzlx">
            <ElRadioButton value="0">临时医嘱</ElRadioButton>
            <ElRadioButton value="1">长期医嘱</ElRadioButton>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="医嘱分类" required>
          <ElSelect v-model="orderForm.orderFlag">
            <ElOption label="西药" value="1" /><ElOption label="成药" value="2" /><ElOption label="中药" value="4" />
            <ElOption label="医疗收费" value="5" /><ElOption label="检查" value="6" /><ElOption label="检验" value="7" /><ElOption label="文本" value="8" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="开始时间" required><ElDatePicker v-model="orderForm.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem>
        <ElFormItem label="医嘱名称" required class="span-2"><ElInput v-model="orderForm.orderName" maxlength="200" show-word-limit /></ElFormItem>
        <ElFormItem label="规格"><ElInput v-model="orderForm.ypgg" maxlength="100" /></ElFormItem>
        <ElFormItem label="单次剂量"><ElInputNumber v-model="orderForm.drugQuan" :min="0" :precision="2" controls-position="right" /></ElFormItem>
        <ElFormItem label="剂量单位"><ElInput v-model="orderForm.zxdw" maxlength="30" /></ElFormItem>
        <ElFormItem label="执行频次"><ElInput v-model="orderForm.frequName" maxlength="80" /></ElFormItem>
        <ElFormItem label="给药方式" :error="supplyFieldError">
          <div class="supply-field">
            <ElSelect
              v-model="orderForm.supplyCode" filterable :loading="supplyLoading" :disabled="supplySelectDisabled"
              placeholder="请选择给药方式" no-data-text="字典暂无数据" @change="changeSupplyCode"
            >
              <ElOption v-for="option in supplyOptions" :key="option.value" :label="option.label" :value="option.value" />
            </ElSelect>
            <ElButton v-if="supplyDictionaryError" link type="primary" @click="loadSupplyDictionary">重新加载</ElButton>
          </div>
        </ElFormItem>
        <ElFormItem label="天数"><ElInputNumber v-model="orderForm.tianshu" :min="1" :max="365" controls-position="right" /></ElFormItem>
        <ElFormItem label="医嘱说明" class="span-2"><ElInput v-model="orderForm.yizhums" type="textarea" :rows="2" maxlength="500" show-word-limit /></ElFormItem>
        <ElFormItem label="医生嘱托" class="span-2"><ElInput v-model="orderForm.physicianInstruction" type="textarea" :rows="2" maxlength="500" show-word-limit /></ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="orderDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="orderSaving" @click="saveOrder">保存</ElButton>
      </template>
    </EmisDialog>

    <EmisDialog
      v-model="actionDialogVisible" :title="actionDialogTitle" width="min(440px, calc(100vw - 32px))" destroy-on-close
      append-to-body :close-on-click-modal="false"
    >
      <ElForm label-position="top">
        <ElFormItem v-if="actionKind === 'stop'" label="停止时间" required>
          <ElDatePicker v-model="actionForm.stopTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
        </ElFormItem>
        <ElFormItem :label="actionKind === 'stop' ? '停止原因' : '撤销原因'" required>
          <ElInput v-model="actionForm.reason" type="textarea" :rows="4" maxlength="300" show-word-limit />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="actionDialogVisible = false">取消</ElButton>
        <ElButton :type="actionKind === 'stop' ? 'warning' : 'danger'" :loading="actionSaving" @click="submitAction">确认{{ actionKind === 'stop' ? '停止' : '撤销' }}</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.doctor-page {
  display: grid;
  height: calc(100vh - 168px);
  min-height: 580px;
  grid-template-columns: 252px minmax(0, 1fr);
  overflow: hidden;
  border-top: 1px solid #dcdfe6;
  background: #fff;
  color: #303133;
}

.doctor-page > :deep(.workstation-patient-list) { border-right: 1px solid #dcdfe6; background: #f7f8fa; }

.clinical-header,
.filter-bar,
.pagination-bar {
  display: flex;
  align-items: center;
}

.clinical-header h1 {
  margin: 0;
  letter-spacing: 0;
}

.clinical-pane {
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
}

.clinical-header {
  min-height: 72px;
  justify-content: space-between;
  gap: 20px;
  padding: 10px 18px;
  border-bottom: 1px solid #e4e7ed;
}

.clinical-header h1 {
  font-size: 18px;
}

.clinical-title p {
  display: flex;
  flex-wrap: wrap;
  gap: 0;
  margin: 6px 0 0;
  color: #606266;
  font-size: 12px;
}

.clinical-title p span::before {
  margin: 0 7px;
  color: #c0c4cc;
  content: '·';
}

.clinical-title p span:last-child {
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-actions,
.row-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.header-actions {
  flex: none;
}

.filter-bar {
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 18px;
  border-bottom: 1px solid #e4e7ed;
  background: #fafafa;
}

.filter-keyword {
  width: 220px;
}

.filter-state {
  width: 126px;
}

.page-alert {
  margin: 10px 18px 0;
}

.loading-state {
  flex: 1;
  padding: 24px;
}

.table-region {
  min-height: 0;
  flex: 1;
  padding: 10px 18px 0;
}

.order-name {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.order-name strong,
.order-name span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-name span {
  color: #909399;
  font-size: 12px;
}

.pagination-bar {
  min-height: 54px;
  justify-content: space-between;
  padding: 8px 18px;
  color: #73767a;
  font-size: 12px;
}

.order-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 16px;
}

.order-form .span-2 {
  grid-column: span 2;
}

.supply-field {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 8px;
}

.supply-field :deep(.el-select) {
  min-width: 0;
  flex: 1;
}

.order-form :deep(.el-select),
.order-form :deep(.el-date-editor),
.order-form :deep(.el-input-number),
:deep(.el-dialog .el-date-editor) {
  width: 100%;
}

@media (max-width: 900px) {
  .doctor-page {
    display: flex;
    height: auto;
    min-height: 0;
    flex-direction: column;
    overflow: visible;
  }

  .patient-pane {
    max-height: 230px;
    border-right: 0;
    border-bottom: 1px solid #dcdfe6;
  }

  .patient-list {
    display: flex;
    min-height: 92px;
    gap: 6px;
    overflow-x: auto;
  }

  .patient-item {
    width: 210px;
    flex: 0 0 210px;
    border: 1px solid #e4e7ed;
  }

  .clinical-pane {
    min-height: 650px;
  }

  .clinical-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .header-actions {
    width: 100%;
    overflow-x: auto;
  }

  .filter-keyword,
  .filter-state,
  .filter-bar :deep(.el-date-editor) {
    width: 100%;
  }

  .order-form {
    grid-template-columns: 1fr;
  }

  .order-form .span-2 {
    grid-column: auto;
  }
}
</style>
