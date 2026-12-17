<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import type {BusinessApplicationProps} from '@emis/runtime-contract';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElLoading,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {Check, CopyDocument, Delete, Edit, Plus, Printer, Refresh} from '@element-plus/icons-vue';
import type {DoctorWorkstationApiContext} from './doctor-workstation-api';
import {numberValue, textValue} from './doctor-order-entry';
import {vEnterNext} from './directives/enter-next';
import {itemIdentity, kindLabel, orderField, stateLabel, stateTagType} from './composables/doctor-order-shared';
import {useOrderEntryForm} from './composables/useOrderEntryForm';
import {useDoctorOrderList} from './composables/useDoctorOrderList';

type Props = BusinessApplicationProps;

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const vLoading = ElLoading.directive;
const context = computed<DoctorWorkstationApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const emgSeq = computed(() => numberValue(route.query.emgSeq));

const loading = ref(true);
const errorMessage = ref('');
const navbarContextTarget = ref<HTMLElement | null>(null);

const {
  catalogLoading, optionMessage, editingOrder, catalogItems, parentOrders,
  orderTypes, medicationSystems, dosageUnits, routes, frequencies,
  pickupFrequencies, physicianInstructions, form,
  loadOptions, loadParentOrders, resetForm, changeKind, changeSystem,
  searchCatalog, searchCatalogNow, selectCatalogItem, changeRoute,
  changeFrequency, changePickupFrequency, selectParent, clearParent,
  orderInput, editOrder, copyOrder
} = useOrderEntryForm({context, emgSeq});

const {
  saving, batchSaving, patient, permissions, orderView, visibleOrders,
  canSubmitSelection, canStopSelection, canDeleteSelection, hasDiagnosis,
  patientSex, patientAge, patientBed, loadPatient, loadOrders, saveOrder,
  selectionChanged, submitSelected, stopSelected, deleteSelected,
  printOrders, openPatientDocument
} = useDoctorOrderList({context, emgSeq, route, router, form, editingOrder, resetForm, loadParentOrders, orderInput});

async function loadPage() {
  if (!props.projectId || !emgSeq.value) {
    errorMessage.value = !props.projectId ? '缺少项目上下文' : '缺少患者就诊序号 emgSeq';
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMessage.value = '';
  try {
    await Promise.all([loadPatient(), loadOrders(), loadOptions()]);
    await Promise.all([loadParentOrders(), searchCatalogNow('')]);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '医嘱开设页面加载失败';
  } finally {
    loading.value = false;
  }
}

watch(() => route.query.emgSeq, () => void loadPage());
onMounted(() => {
  navbarContextTarget.value = document.getElementById('business-navbar-context');
  void loadPage();
});
</script>

<template>
  <section v-loading="loading" class="doctor-order-entry-page" aria-label="开设医嘱">
    <main class="order-entry-main">
      <Teleport v-if="patient" :to="navbarContextTarget || 'body'" :disabled="!navbarContextTarget">
        <div class="patient-navbar-context" :class="{'is-inline': !navbarContextTarget}" aria-label="当前患者信息">
          <strong class="patient-name">{{ patient.cstNam || route.query.patientName || '-' }}</strong>
          <span>性别：{{ patientSex() }}</span>
          <span>年龄：{{ patientAge() }}</span>
          <span class="patient-department">科室/床位：{{ patient.emgFkCodName || '-' }}/{{ patientBed() }}</span>
          <span class="patient-balance">余额：{{ patient.yjkzye || patient.yjkzje || 0 }} 元</span>
          <span class="green-channel">绿通：<ElTag v-if="Number(patient.grnChl) === 1 || Number(patient.grnChlPat) === 1" size="small" type="success" effect="dark">绿</ElTag><b v-else>/</b></span>
          <span class="patient-nature">病人性质：{{ patient.brxz || '/' }}</span>
          <span class="patient-diagnosis" :title="textValue(patient.jbzdDes || patient.hisYsZd || patient.preDgnCod)">诊断：{{ patient.jbzdDes || patient.hisYsZd || patient.preDgnCod || '/' }}</span>
        </div>
      </Teleport>

      <ElAlert v-if="errorMessage" class="order-entry-alert" type="error" :closable="false" show-icon :title="errorMessage" />
      <ElAlert v-else-if="optionMessage" class="order-entry-alert" type="warning" :closable="false" show-icon :title="`部分医嘱选项未加载：${optionMessage}`" />

      <template v-if="!errorMessage && patient">
        <section v-if="!hasDiagnosis" class="clinical-prerequisite" role="alert">
          <span>患者尚未记录诊断，完成病历或诊断后才能开设医嘱。</span>
          <ElButton type="warning" plain size="small" @click="openPatientDocument">去填写病历</ElButton>
        </section>

        <section class="order-list-panel">
          <div class="panel-toolbar">
            <div class="toolbar-group">
              <ElRadioGroup v-model="orderView" size="small">
                <ElRadioButton value="current">当前医嘱</ElRadioButton>
                <ElRadioButton value="history">历史医嘱</ElRadioButton>
              </ElRadioGroup>
              <ElButton :icon="Refresh" :loading="loading" @click="loadPage">查询</ElButton>
            </div>
            <div class="selection-actions">
              <ElButton :icon="Check" type="primary" :disabled="!canSubmitSelection || !permissions.update" :loading="batchSaving" @click="submitSelected">提交</ElButton>
              <ElButton :disabled="!canStopSelection || !permissions.update" :loading="batchSaving" @click="stopSelected">停止</ElButton>
              <ElButton :icon="Delete" type="danger" plain :disabled="!canDeleteSelection || !permissions.delete" :loading="batchSaving" @click="deleteSelected">批量删除</ElButton>
              <ElButton :icon="Printer" @click="printOrders">打印</ElButton>
            </div>
          </div>

          <ElTable
            :data="visibleOrders"
            row-key="recordId"
            border
            size="small"
            height="100%"
            empty-text="暂无医嘱记录"
            @selection-change="selectionChanged"
          >
            <ElTableColumn type="selection" width="40" />
            <ElTableColumn label="医嘱名称" min-width="230" show-overflow-tooltip>
              <template #default="{row}">
                <div class="order-content-cell">
                  <strong>{{ orderField(row, 'orderName', 'mc') }}{{ orderField(row, 'spec', 'ypgg') }}</strong>
                  <small>{{ kindLabel(orderField(row, 'orderKind')) }} · {{ row.businessNo }}</small>
                </div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="状态" width="70"><template #default="{row}"><ElTag size="small" :type="stateTagType(row.state)">{{ stateLabel(row.state) }}</ElTag></template></ElTableColumn>
            <ElTableColumn label="起始时间" width="142" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'startTime', 'occurredAt') }}</template></ElTableColumn>
            <ElTableColumn label="单次剂量" width="92" align="center"><template #default="{row}">{{ orderField(row, 'dosage', 'drugQuan', 'smallSl') || '-' }}{{ orderField(row, 'dosageUnit', 'zxdw', 'smallDw') }}</template></ElTableColumn>
            <ElTableColumn label="频次" width="84" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'frequencyName', 'frequName') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="给药方式" width="92" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'routeName', 'supplyName') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="父医嘱" width="130" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'parentOrderName', 'fuyzmc') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="强制自费" width="72" align="center"><template #default="{row}">{{ Boolean(orderField(row, 'forceSelfPay')) || textValue(orderField(row, 'sfkz')) === '10' ? '是' : '否' }}</template></ElTableColumn>
            <ElTableColumn label="皮试" width="58" align="center"><template #default="{row}">{{ Boolean(orderField(row, 'skinTest')) || textValue(orderField(row, 'psbz')) === '1' ? '是' : '否' }}</template></ElTableColumn>
            <ElTableColumn label="医生嘱托" width="140" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'physicianInstruction') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="停止时间" width="142" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'stopTime') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="药房名称" width="110" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'systemName') || '-' }}</template></ElTableColumn>
            <ElTableColumn fixed="right" label="操作" width="118">
              <template #default="{row}">
                <ElButton link type="primary" :icon="Edit" :disabled="!permissions.update || !['PENDING', 'ACTIVE'].includes(row.state)" @click="editOrder(row)">编辑</ElButton>
                <ElButton link type="primary" :icon="CopyDocument" @click="copyOrder(row)">复制</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </section>

        <footer class="order-editor-panel">
          <div class="editor-heading">
            <div>
              <strong>{{ editingOrder ? '修改医嘱' : '医嘱录入' }}</strong>
              <span v-if="editingOrder">{{ editingOrder.businessNo }}</span>
            </div>
            <div class="editor-actions">
              <ElButton size="small" @click="resetForm">清空</ElButton>
              <ElButton size="small" type="primary" :icon="Plus" :loading="saving" :disabled="!hasDiagnosis || (editingOrder ? !permissions.update : !permissions.create)" @click="saveOrder">
                {{ editingOrder ? '保存修改' : '暂存医嘱' }}
              </ElButton>
            </div>
          </div>

          <div v-enter-next="{onEnd: saveOrder}" class="editor-form-shell">
            <ElForm class="legacy-order-form" label-position="right" label-width="72px" size="small" @submit.prevent="saveOrder">
              <ElFormItem label="医嘱分类" required class="form-kind">
                <ElRadioGroup :model-value="form.orderKind" @update:model-value="changeKind">
                  <ElRadioButton value="MEDICATION">药品</ElRadioButton>
                  <ElRadioButton value="SERVICE">收费</ElRadioButton>
                  <ElRadioButton value="TEXT">文本</ElRadioButton>
                </ElRadioGroup>
              </ElFormItem>

              <ElFormItem label="医嘱名称" required class="form-name">
                <div class="order-name-field">
                  <ElSelect v-if="form.orderKind === 'MEDICATION'" v-model="form.systemCode" class="pharmacy-select" placeholder="药房" @change="changeSystem">
                    <ElOption v-for="item in medicationSystems" :key="item.value" :label="item.label" :value="item.value" />
                  </ElSelect>
                  <ElSelect
                    v-if="form.orderKind !== 'TEXT'"
                    v-model="form.itemCode"
                    filterable remote reserve-keyword clearable
                    :remote-method="searchCatalog"
                    :loading="catalogLoading"
                    placeholder="输入名称、拼音码或项目编码"
                    @change="selectCatalogItem"
                  >
                    <ElOption v-for="item in catalogItems" :key="itemIdentity(item)" :label="item.name" :value="itemIdentity(item)">
                      <div class="catalog-option">
                        <span :class="{warning: item.warning}">{{ item.name }}</span>
                        <small>{{ item.spec || item.dosageForm || '-' }} · {{ item.quantityUnit || item.dosageUnit || '-' }} · 库存 {{ item.stock ?? '-' }}</small>
                      </div>
                    </ElOption>
                  </ElSelect>
                  <ElInput v-else v-model="form.orderName" maxlength="200" placeholder="输入文本医嘱" />
                </div>
              </ElFormItem>

              <ElFormItem label="药品规格" class="form-spec"><ElInput v-model="form.spec" disabled /></ElFormItem>
              <ElFormItem label="剂型类别" class="form-dosage-form"><ElInput v-model="form.dosageForm" disabled /></ElFormItem>

              <ElFormItem label="父医嘱名称" class="form-parent">
                <ElSelect
                  :model-value="form.parentOrderId || form.parentOrderNo"
                  filterable remote clearable reserve-keyword
                  :remote-method="loadParentOrders"
                  placeholder="请选择"
                  @change="selectParent"
                  @clear="clearParent"
                >
                  <ElOption v-for="item in parentOrders" :key="itemIdentity(item)" :label="item.name" :value="itemIdentity(item)">
                    <div class="catalog-option"><span>{{ item.name }}</span><small>{{ item.spec || '-' }} · {{ item.frequencyName || '-' }} · {{ item.routeName || '-' }}</small></div>
                  </ElOption>
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="给药方式" class="form-route">
                <ElSelect v-model="form.routeCode" filterable @change="changeRoute">
                  <ElOption v-for="item in routes" :key="item.value" :label="item.label" :value="item.value" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="单次剂量" class="form-dose">
                <div class="compound-field">
                  <ElInputNumber v-model="form.dosage" :min="0.001" :max="99999" :precision="3" :controls="false" />
                  <ElSelect v-model="form.dosageUnit" filterable allow-create default-first-option>
                    <ElOption v-for="item in dosageUnits" :key="item.value" :label="item.label" :value="item.value" />
                  </ElSelect>
                </div>
              </ElFormItem>
              <ElFormItem label="一次领量" class="form-quantity">
                <ElInput :model-value="`${form.quantity} ${form.quantityUnit}`" disabled />
              </ElFormItem>
              <ElFormItem label="用药频率" class="form-frequency">
                <ElSelect v-model="form.frequencyCode" filterable @change="changeFrequency">
                  <ElOption v-for="item in frequencies" :key="item.value" :label="item.label" :value="item.value" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="天数" class="form-days"><ElInputNumber v-model="form.days" :min="1" :max="999" :controls="false" /></ElFormItem>

              <ElFormItem label="开始时间" class="form-start">
                <ElDatePicker v-model="form.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" :clearable="false" />
              </ElFormItem>
              <ElFormItem label="领药频次" class="form-pickup">
                <ElSelect v-model="form.pickupFrequencyCode" filterable @change="changePickupFrequency">
                  <ElOption v-for="item in pickupFrequencies" :key="item.value" :label="item.label" :value="item.value" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="医生嘱托" class="form-instruction">
                <ElSelect v-model="form.physicianInstruction" filterable allow-create default-first-option clearable>
                  <ElOption v-for="item in physicianInstructions" :key="item.value" :label="item.label" :value="item.label" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="医嘱描述" class="form-description"><ElInput v-model="form.description" maxlength="500" placeholder="医嘱描述" /></ElFormItem>
              <ElFormItem label="医嘱类型" class="form-order-type">
                <ElSelect v-model="form.orderType">
                  <ElOption v-for="item in orderTypes" :key="item.value" :label="item.label" :value="item.value" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="费用标志" class="form-flags">
                <div class="order-flags">
                  <ElCheckbox v-model="form.infusionFee">输液诊疗费</ElCheckbox>
                  <ElCheckbox v-model="form.skinTest">皮试</ElCheckbox>
                  <ElCheckbox v-model="form.forceSelfPay">强制自费</ElCheckbox>
                </div>
              </ElFormItem>
            </ElForm>
          </div>
        </footer>
      </template>

      <ElEmpty v-else-if="!loading && !errorMessage" description="未找到患者信息" />
    </main>
  </section>
</template>

<style scoped>
.doctor-order-entry-page {
  display: flex;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 620px;
  overflow: hidden;
  color: #263746;
  background: #fff;
}

.order-entry-main {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
}
.order-entry-alert { flex: 0 0 auto; border-radius: 0; }

.patient-navbar-context {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: 14px;
  overflow: hidden;
  color: #fff;
  font-size: 11px;
  line-height: 1.2;
}
.patient-navbar-context.is-inline { min-height: 50px; flex: 0 0 50px; padding: 0 12px; background: #409eff; }
.patient-navbar-context > * { flex: 0 0 auto; white-space: nowrap; }
.patient-navbar-context .patient-name { overflow: hidden; max-width: 14ch; text-overflow: ellipsis; font-size: 15px; }
.patient-navbar-context .green-channel { display: inline-flex; align-items: center; gap: 4px; }
.patient-navbar-context .green-channel b { font-weight: 400; }
.patient-navbar-context .patient-diagnosis { min-width: 80px; flex: 1 1 160px; overflow: hidden; text-overflow: ellipsis; }
.clinical-prerequisite { display: flex; min-height: 38px; flex: 0 0 auto; align-items: center; justify-content: center; gap: 12px; padding: 4px 12px; border-bottom: 1px solid #f1d29a; color: #875a11; background: #fff7e6; font-size: 12px; }

.order-list-panel {
  display: flex;
  min-width: 0;
  min-height: 220px;
  flex: 1 1 auto;
  flex-direction: column;
  padding: 6px 8px 8px;
  overflow: hidden;
  background: #fff;
}
.panel-toolbar { display: flex; min-height: 42px; flex: 0 0 42px; align-items: center; justify-content: space-between; gap: 10px; }
.toolbar-group,
.selection-actions { display: flex; min-width: 0; align-items: center; gap: 6px; }
.order-list-panel :deep(.el-table) { flex: 1 1 auto; }
.order-list-panel :deep(.el-table th.el-table__cell) { padding: 4px 0; color: #506675; background: #f5f8fa; }
.order-list-panel :deep(.el-table td.el-table__cell) { padding: 4px 0; }
.order-content-cell { display: grid; min-width: 0; gap: 1px; }
.order-content-cell strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.order-content-cell small { overflow: hidden; color: #8a96a0; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; }

.order-editor-panel {
  min-width: 0;
  min-height: 200px;
  flex: 0 0 200px;
  overflow: hidden;
  border: 1px solid #ddd;
  background: #fff;
}
.editor-heading {
  display: flex;
  min-height: 34px;
  align-items: center;
  justify-content: space-between;
  padding: 3px 8px;
  border-bottom: 1px solid #ddd;
  background: #f5f7fa;
}
.editor-heading > div:first-child { display: flex; align-items: baseline; gap: 8px; }
.editor-heading strong { color: #303133; font-size: 13px; }
.editor-heading span { color: #8996a0; font-size: 11px; }
.editor-actions { display: flex; align-items: center; gap: 6px; }
.editor-form-shell { height: calc(100% - 34px); overflow: auto hidden; }
.legacy-order-form {
  display: grid;
  min-width: 820px;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 6px 8px;
  padding: 7px 8px;
  font-weight: 600;
}
.legacy-order-form :deep(.el-form-item) { min-width: 0; margin: 0; }
.legacy-order-form :deep(.el-form-item__label) { height: 28px; padding-right: 5px; color: #4f5966; font-size: 11px; line-height: 28px; }
.legacy-order-form :deep(.el-form-item__content) { min-width: 0; line-height: 28px; }
.legacy-order-form :deep(.el-select),
.legacy-order-form :deep(.el-date-editor),
.legacy-order-form :deep(.el-input-number) { width: 100%; }
.legacy-order-form :deep(.el-input__wrapper),
.legacy-order-form :deep(.el-select__wrapper) { min-height: 28px; }
.legacy-order-form :deep(.el-input-number .el-input__inner) { text-align: left; }
.form-kind { grid-column: span 3; }
.form-name { grid-column: span 5; }
.form-spec,
.form-dosage-form { grid-column: span 2; }
.form-parent { grid-column: span 3; }
.form-route { grid-column: span 2; }
.form-dose { grid-column: span 3; }
.form-quantity,
.form-days { grid-column: span 2; }
.form-start { grid-column: span 3; }
.form-frequency,
.form-pickup,
.form-instruction { grid-column: span 2; }
.form-description { grid-column: span 3; }
.form-order-type { grid-column: span 2; }
.form-flags { grid-column: span 5; }
.form-kind :deep(.el-radio-group) { display: flex; flex-wrap: nowrap; }
.form-kind :deep(.el-radio-button__inner) { padding: 6px 10px; }
.order-name-field { display: flex; width: 100%; min-width: 0; gap: 4px; }
.order-name-field > :deep(.el-select),
.order-name-field > :deep(.el-input) { min-width: 0; flex: 1 1 auto; }
.order-name-field > :deep(.pharmacy-select) { width: 118px; flex: 0 0 118px; }
.compound-field { display: grid; width: 100%; grid-template-columns: minmax(0, 1fr) 68px; gap: 4px; }
.compound-field :deep(.el-input-number) { width: 100%; }
.order-flags { display: flex; min-width: 0; align-items: center; gap: 8px; white-space: nowrap; }
.order-flags :deep(.el-checkbox) { height: 28px; margin-right: 0; }
.order-flags :deep(.el-checkbox__label) { padding-left: 4px; font-size: 11px; }
.catalog-option { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 16px; }
.catalog-option span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.catalog-option span.warning { color: #b42318; font-weight: 650; }
.catalog-option small { flex: 0 0 auto; color: #8a96a0; font-size: 10px; }

@media (max-width: 1180px) {
  .patient-navbar-context { gap: 10px; }
  .patient-navbar-context .patient-balance,
  .patient-navbar-context .patient-nature { display: none; }
}

@media (max-width: 900px) {
  .doctor-order-entry-page { height: auto; min-height: 900px; overflow: visible; }
  .order-entry-main { min-height: 680px; }
  .patient-navbar-context { overflow-x: auto; }
  .patient-navbar-context .patient-department,
  .patient-navbar-context .green-channel { display: none; }
  .order-editor-panel { flex-basis: 210px; }
}
</style>
