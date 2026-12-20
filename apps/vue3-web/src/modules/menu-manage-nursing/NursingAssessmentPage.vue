<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {Plus, Printer, View} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElEmpty,
  ElMessage,
  ElMessageBox,
  ElSkeleton,
  ElTable,
  ElTableColumn
} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import {EmisDrawer, Pagination, type PaginationModel} from '@emis/ui-vue';
import {
  createRemoteDynamicFormRepository,
  DynamicFormPreview,
  DynamicFormRecordTable,
  flattenFormFields,
  type DynamicFormDefinition,
  type DynamicFormValues
} from '@emis/dynamic-form-vue';
import {
  ADMISSION_NURSING_ASSESSMENT_FORM_CODE,
  mapAdmissionAssessmentRecord,
  resolvePublishedAdmissionAssessmentForm
} from './admission-assessment-form';
import {
  createAdmissionAssessment,
  createSystemAssessment,
  deleteAdmissionAssessment,
  deleteSystemAssessment,
  getAdmissionAssessment,
  listAdmissionAssessments,
  listSystemAssessments,
  updateAdmissionAssessment,
  updateSystemAssessment,
  NursingApiError,
  type NursingApiContext,
  type NursingRecord
} from './nursing-api';
import NursingPatientContextMenu from './components/NursingPatientContextMenu.vue';
import NursingRecordCreateDialog from './NursingRecordCreateDialog.vue';
import {
  nursingCreateOccurredAt,
  nursingCreatePayloadFields,
  nursingRecordId,
  nursingRecordVersion,
  nursingUpdatePayloadFields,
  validateNursingCreateForm
} from './nursing-record-create';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const context = computed<NursingApiContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken}));
const formRepository = computed(() => createRemoteDynamicFormRepository({
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));
const isSystemAssessment = computed(() => {
  const path = route.path.toLowerCase();
  return path.includes('nursing-sys-assessment') || path.includes('nursing_sys_assessment')
    || path.includes('system-assessment') || path.includes('sysassess');
});
const title = computed(() => isSystemAssessment.value ? '系统评估' : '入院护理评估单');
const description = computed(() => isSystemAssessment.value
  ? '按时间维护系统评估、护士和安全措施，支持新增、编辑和删除'
  : '查看、编辑和打印当前患者的入院护理评估单');
const emgSeq = computed(() => String(route.query.emgSeq || '').trim());
const patientName = computed(() => String(route.query.cstNam || route.query.patientName || '').trim());
const patientId = computed(() => String(route.query.cstSeq || route.query.patientId || '').trim());
const visitCard = computed(() => String(route.query.vstCad || route.query.visitCard || '').trim());
const businessNo = computed(() => String(route.query.mzh || route.query.businessNo || '').trim());
const currentNurseName = computed(() => String(props.user?.empName ?? props.user?.userName ?? '').trim());

const rows = ref<NursingRecord[]>([]);
const total = ref(0);
const pagination = ref<PaginationModel>({total: 0, currentPage: 1, pageSize: 15});
const isLoading = ref(false);
const isSaving = ref(false);
const errorMessage = ref('');
const assessmentForm = ref<DynamicFormDefinition | null>(null);
const isFormLoading = ref(false);
const formErrorMessage = ref('');
const editorVisible = ref(false);
const systemCreateVisible = ref(false);
const systemCreateError = ref('');
const editingSystemRecord = ref<NursingRecord | null>(null);
const editingAdmissionRecord = ref<NursingRecord | null>(null);
const deletingKey = ref<string | null>(null);
const systemDialogTitle = computed(() => editingSystemRecord.value ? '编辑系统评估' : '新增系统评估');
const admissionDrawerTitle = computed(() => editingAdmissionRecord.value ? '编辑入院护理评估单' : '新增入院护理评估单');
const detailVisible = ref(false);
const selectedRecord = ref<NursingRecord>({});
const editorInitialValues = ref<DynamicFormValues>({});
const detailPrintContent = ref<HTMLElement | null>(null);
const selectedValues = computed(() => assessmentForm.value
  ? mapAdmissionAssessmentRecord(selectedRecord.value, currentNurseName.value, assessmentForm.value)
  : {});
const detailPatientName = computed(() => patientName.value || firstValue(selectedRecord.value, ['patientName', 'cstNam', 'name']));
const detailVisitCard = computed(() => visitCard.value || firstValue(selectedRecord.value, ['vstCad', 'visitCard', 'cardNo']));
const detailBusinessNo = computed(() => businessNo.value || firstValue(selectedRecord.value, ['businessNo', 'mzh', 'visitNo']));
const detailAssessmentTime = computed(() => firstValue(selectedRecord.value, ['homeDate', 'assessmentTime', 'createTime']));
let formLoadSequence = 0;

function errorText(error: unknown, fallback: string) { return error instanceof NursingApiError ? error.message : error instanceof Error ? error.message : fallback; }
function valueOf(record: NursingRecord, key: string) { const value = record[key]; return value === undefined || value === null || value === '' ? '未填写' : String(value); }
function firstValue(record: NursingRecord, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null && value !== '') return String(value);
  }
  return '未填写';
}
function rowKey(record: NursingRecord) { return String(record.recordId ?? record.assessmentId ?? record.xtpgSeq ?? record.id ?? JSON.stringify(record)); }

async function loadAdmissionForm() {
  const sequence = ++formLoadSequence;
  assessmentForm.value = null;
  formErrorMessage.value = '';
  editorVisible.value = false;
  detailVisible.value = false;
  if (isSystemAssessment.value) {
    isFormLoading.value = false;
    return;
  }
  isFormLoading.value = true;
  try {
    const forms = await formRepository.value.list();
    if (sequence !== formLoadSequence) return;
    assessmentForm.value = resolvePublishedAdmissionAssessmentForm(forms);
  } catch (error) {
    if (sequence !== formLoadSequence) return;
    formErrorMessage.value = errorText(error, `动态表单 ${ADMISSION_NURSING_ASSESSMENT_FORM_CODE} 加载失败`);
  } finally {
    if (sequence === formLoadSequence) isFormLoading.value = false;
  }
}

async function loadAssessment() {
  errorMessage.value = '';
  rows.value = [];
  total.value = 0;
  if (!emgSeq.value) { errorMessage.value = ''; return; }
  isLoading.value = true;
  try {
    const pageNum = Number(pagination.value.currentPage ?? pagination.value.pageNum ?? 1);
    const pageSize = Number(pagination.value.pageSize || 15);
    const page = isSystemAssessment.value
      ? await listSystemAssessments(context.value, emgSeq.value, pageNum, pageSize)
      : await loadAdmissionPage(pageNum, pageSize);
    rows.value = page.rows;
    total.value = page.total;
    pagination.value = {...pagination.value, total: page.total, currentPage: pageNum, pageSize};
  } catch (error) {
    errorMessage.value = errorText(error, `${title.value}加载失败`);
  } finally {
    isLoading.value = false;
  }
}

async function loadAdmissionPage(pageNum: number, pageSize: number) {
  try {
    return await listAdmissionAssessments(context.value, emgSeq.value, pageNum, pageSize);
  } catch (error) {
    if (!(error instanceof NursingApiError) || error.status !== 404) throw error;
    const legacy = await getAdmissionAssessment(context.value, emgSeq.value);
    const hasValues = Object.keys(legacy).length > 0;
    return {rows: hasValues ? [legacy] : [], total: hasValues ? 1 : 0};
  }
}

function openNurseWorkstation() {
  void router.push({path: '/nurse/order-execution', query: route.query});
}

function openSystemCreate() {
  editingSystemRecord.value = null;
  systemCreateError.value = '';
  systemCreateVisible.value = true;
}

function openSystemEdit(record: NursingRecord) {
  editingSystemRecord.value = record;
  systemCreateError.value = '';
  systemCreateVisible.value = true;
}

function openCreate() {
  if (!emgSeq.value) {
    ElMessage.warning('请先选择患者');
    return;
  }
  if (!assessmentForm.value) {
    ElMessage.error(formErrorMessage.value || `动态表单 ${ADMISSION_NURSING_ASSESSMENT_FORM_CODE} 尚未加载完成`);
    return;
  }
  editingAdmissionRecord.value = null;
  const initial = mapAdmissionAssessmentRecord({}, currentNurseName.value, assessmentForm.value);
  if (flattenFormFields(assessmentForm.value.fields).some(field => field.key === 'homeDate')) {
    initial.homeDate = new Date().toISOString().slice(0, 19).replace('T', ' ');
  }
  editorInitialValues.value = initial;
  editorVisible.value = true;
}

function openAdmissionEdit(record: NursingRecord) {
  if (!assessmentForm.value) {
    ElMessage.error(formErrorMessage.value || `动态表单 ${ADMISSION_NURSING_ASSESSMENT_FORM_CODE} 尚未加载完成`);
    return;
  }
  editingAdmissionRecord.value = record;
  editorInitialValues.value = mapAdmissionAssessmentRecord(record, currentNurseName.value, assessmentForm.value);
  detailVisible.value = false;
  editorVisible.value = true;
}

function isCancel(error: unknown) { return error === 'cancel' || error === 'close'; }

async function removeAssessment(record: NursingRecord) {
  const key = rowKey(record);
  const recordId = isSystemAssessment.value
    ? nursingRecordId('system', record)
    : (record.recordId ?? record.assessmentId ?? record.id);
  if (recordId === undefined || recordId === null || deletingKey.value) {
    errorMessage.value = '记录缺少可删除的主键，未发送删除请求。';
    return;
  }
  try {
    await ElMessageBox.confirm(`确认删除这条${title.value}吗？`, '删除记录', {type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'});
  } catch (error) {
    if (!isCancel(error)) errorMessage.value = errorText(error, '删除确认失败');
    return;
  }
  deletingKey.value = key;
  try {
    if (isSystemAssessment.value) await deleteSystemAssessment(context.value, recordId);
    else await deleteAdmissionAssessment(context.value, recordId);
    ElMessage.success(`${title.value}已删除`);
    await loadAssessment();
  } catch (error) {
    errorMessage.value = errorText(error, `${title.value}删除失败`);
  } finally {
    deletingKey.value = null;
  }
}

function openDetail(record: NursingRecord) {
  if (!assessmentForm.value) {
    ElMessage.error(formErrorMessage.value || `动态表单 ${ADMISSION_NURSING_ASSESSMENT_FORM_CODE} 尚未加载完成`);
    return;
  }
  selectedRecord.value = record;
  detailVisible.value = true;
}

function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[character] || character));
}

async function waitForPrintAssets(printWindow: Window) {
  const imageReady = Promise.all(Array.from(printWindow.document.images).map(image => {
    if (image.complete) return Promise.resolve();
    return new Promise<void>(resolve => {
      const done = () => resolve();
      image.addEventListener('load', done, {once: true});
      image.addEventListener('error', done, {once: true});
    });
  }));
  await Promise.race([
    imageReady,
    new Promise<void>(resolve => window.setTimeout(resolve, 1800))
  ]);
  try { await printWindow.document.fonts.ready; } catch { /* Browser print can continue with fallback fonts. */ }
  await new Promise<void>(resolve => printWindow.requestAnimationFrame(() => resolve()));
}

async function printAssessment() {
  const content = detailPrintContent.value;
  if (!content) {
    ElMessage.warning('评估详情尚未加载完成');
    return;
  }
  const printWindow = window.open('', '_blank', 'popup,width=980,height=900');
  if (!printWindow) {
    ElMessage.error('浏览器阻止了打印窗口，请允许弹出窗口后重试');
    return;
  }
  const documentTitle = `${detailPatientName.value === '未填写' ? '' : `${detailPatientName.value}-`}入院护理评估单`;
  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(documentTitle)}</title>
  <style>
    @page { size: A4 portrait; margin: 7mm 7mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; color: #16191b; background: #fff; font: 8.5pt/1.25 "SimSun", "Songti SC", "PingFang SC", serif; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    .assessment-detail-paper { width: 100%; margin: 0; padding: 0; border: 0; box-shadow: none; }
    .assessment-print-header { margin-bottom: 3mm; text-align: center; }
    .assessment-print-header h1 { margin: 0 0 2.5mm; font-size: 16pt; font-weight: 700; letter-spacing: 1mm; }
    .assessment-print-meta { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border-top: .75pt solid #555; border-bottom: .75pt solid #555; text-align: left; }
    .assessment-print-meta span { min-width: 0; padding: 1.4mm 2mm; border-right: .5pt solid #aaa; overflow-wrap: anywhere; }
    .assessment-print-meta span:last-child { border-right: 0; }
    .dynamic-record-table { display: block; }
    .record-section { margin: 0 0 2.2mm; break-inside: auto; }
    .record-section > header { display: block; margin: 0; padding: 1mm 1.5mm; border: 0; border-left: 2.5pt solid #50565a; background: #eceeef; break-after: avoid; }
    .record-section > header strong { font-size: 9.5pt; }
    .record-section > header span { display: none; }
    .record-compact-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: .5pt solid #858b8f; border-left: .5pt solid #858b8f; }
    .record-compact-item { display: grid; min-width: 0; min-height: 0; grid-template-columns: minmax(18mm, 38%) minmax(0, 1fr); border-right: .5pt solid #858b8f; border-bottom: .5pt solid #858b8f; break-inside: avoid; }
    .record-compact-item.is-wide { grid-column: 1 / -1; grid-template-columns: 29mm minmax(0, 1fr); }
    .record-compact-label, .record-compact-value { min-width: 0; padding: .9mm 1.3mm; overflow-wrap: anywhere; }
    .record-compact-label { display: flex; align-items: center; border-right: .5pt solid #a8adaf; color: #202426; background: #f0f1f2; font-weight: 600; }
    .record-compact-value { color: #111; background: #fff; }
    .el-table, .el-table__inner-wrapper, .el-table__header-wrapper, .el-table__body-wrapper, .el-scrollbar, .el-scrollbar__wrap, .el-scrollbar__view { width: 100% !important; height: auto !important; overflow: visible !important; }
    .el-table__inner-wrapper::before, .el-table__border-left-patch, .el-scrollbar__bar, .el-table__empty-block { display: none !important; }
    table { width: 100% !important; border-collapse: collapse !important; table-layout: fixed !important; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th, td { height: auto !important; padding: .9mm 1.2mm !important; border: .5pt solid #858b8f !important; color: #111 !important; background: #fff !important; vertical-align: top; overflow-wrap: anywhere; }
    .nested-record-table { width: 100%; }
    .nested-record-table th { text-align: left; background: #f0f1f2 !important; }
    .record-images { display: flex; flex-wrap: wrap; gap: 3mm; }
    .record-images img { width: 22mm; height: 22mm; border: .5pt solid #858b8f; object-fit: contain; }
    .record-signature { display: flex; min-height: 12mm; align-items: center; }
    .record-signature img { display: block; width: auto; max-width: 48mm; height: 12mm; object-fit: contain; }
    .el-tag { display: inline-block; padding: .5mm 1mm; border: .5pt solid #999; }
    .assessment-print-signature { display: flex; justify-content: flex-end; gap: 14mm; margin-top: 3mm; font-size: 8.5pt; break-inside: avoid; }
  </style>
</head>
<body>${content.innerHTML}</body>
</html>`);
  printWindow.document.close();
  await waitForPrintAssets(printWindow);
  printWindow.addEventListener('afterprint', () => printWindow.close(), {once: true});
  printWindow.focus();
  printWindow.print();
}

async function submitSystemAssessment(form: Record<string, string>) {
  const validationError = validateNursingCreateForm('system', form);
  if (validationError) {
    systemCreateError.value = validationError;
    return;
  }
  if (isSaving.value) return;
  isSaving.value = true;
  systemCreateError.value = '';
  try {
    const patientIdValue = Number(patientId.value);
    const fields = editingSystemRecord.value ? nursingUpdatePayloadFields(form) : nursingCreatePayloadFields(form);
    if (!fields.xtpgHs && currentNurseName.value) fields.xtpgHs = currentNurseName.value;
    const payload = {
      emgSeq: Number(emgSeq.value),
      patientId: Number.isFinite(patientIdValue) && patientIdValue > 0 ? patientIdValue : undefined,
      vstCad: visitCard.value || undefined,
      patientName: patientName.value || undefined,
      businessNo: businessNo.value || undefined,
      occurredAt: nursingCreateOccurredAt('system', form) || undefined,
      fields
    };
    if (editingSystemRecord.value) {
      const recordId = nursingRecordId('system', editingSystemRecord.value);
      const version = nursingRecordVersion(editingSystemRecord.value);
      if (recordId === undefined || recordId === null || !version) {
        systemCreateError.value = '记录缺少主键或 version，未发送更新请求。';
        return;
      }
      await updateSystemAssessment(context.value, recordId, {...payload, version});
    } else {
      await createSystemAssessment(context.value, payload);
    }
    ElMessage.success('系统评估已保存');
    systemCreateVisible.value = false;
    editingSystemRecord.value = null;
    pagination.value = {...pagination.value, currentPage: 1};
    await loadAssessment();
  } catch (error) {
    systemCreateError.value = errorText(error, '系统评估保存失败');
  } finally {
    isSaving.value = false;
  }
}

async function submitAssessment(values: DynamicFormValues) {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    const patientIdValue = Number(patientId.value);
    const payload = {
      emgSeq: Number(emgSeq.value),
      patientId: Number.isFinite(patientIdValue) && patientIdValue > 0 ? patientIdValue : undefined,
      vstCad: visitCard.value || undefined,
      patientName: patientName.value || undefined,
      businessNo: businessNo.value || undefined,
      occurredAt: typeof values.homeDate === 'string' ? values.homeDate : undefined,
      fields: values
    };
    if (editingAdmissionRecord.value) {
      const recordId = editingAdmissionRecord.value.recordId ?? editingAdmissionRecord.value.assessmentId ?? editingAdmissionRecord.value.id;
      const version = nursingRecordVersion(editingAdmissionRecord.value);
      if (recordId === undefined || recordId === null || !version) {
        ElMessage.error('记录缺少主键或 version，未发送更新请求。');
        return;
      }
      await updateAdmissionAssessment(context.value, recordId, {...payload, version});
    } else {
      await createAdmissionAssessment(context.value, payload);
    }
    ElMessage.success('入院护理评估已保存');
    editorVisible.value = false;
    editingAdmissionRecord.value = null;
    pagination.value = {...pagination.value, currentPage: 1};
    await loadAssessment();
  } catch (error) {
    ElMessage.error(errorText(error, '入院护理评估保存失败'));
  } finally {
    isSaving.value = false;
  }
}

function changePage(page: number) {
  pagination.value = {...pagination.value, currentPage: page};
  void loadAssessment();
}

function changeSize(size: number) {
  pagination.value = {...pagination.value, currentPage: 1, pageSize: size};
  void loadAssessment();
}

async function refreshPage() {
  await Promise.all([loadAssessment(), loadAdmissionForm()]);
}

watch(() => [props.projectId, props.apiBaseUrl, props.accessToken, route.query.emgSeq, isSystemAssessment.value], () => {
  pagination.value = {...pagination.value, currentPage: 1};
  void loadAssessment();
});
watch(() => [props.projectId, props.apiBaseUrl, props.accessToken, isSystemAssessment.value], () => {
  void loadAdmissionForm();
});
onMounted(() => {
  void Promise.all([loadAssessment(), loadAdmissionForm()]);
});
</script>

<template>
  <section class="nursing-assessment-page">
    <NursingPatientContextMenu />
    <header class="nursing-assessment-header">
      <div>
        <h1>{{ title }}</h1>
        <p>{{ description }}</p>
      </div>
      <div class="nursing-assessment-header__actions">
        <ElButton :loading="isLoading || isFormLoading" :disabled="!emgSeq" @click="refreshPage">刷新</ElButton>
        <ElButton
          v-if="!isSystemAssessment"
          type="primary"
          :icon="Plus"
          :loading="isFormLoading"
          :disabled="!emgSeq || !assessmentForm"
          @click="openCreate"
        >新增评估单</ElButton>
        <ElButton
          v-else
          type="primary"
          :icon="Plus"
          :disabled="!emgSeq"
          @click="openSystemCreate"
        >新增系统评估</ElButton>
      </div>
    </header>
    <section v-if="!emgSeq" class="nursing-assessment-missing">
      <strong>请先选择患者</strong>
      <span>评估单必须携带患者就诊序号，请从护士工作站或患者详情进入。</span>
      <ElButton type="primary" @click="openNurseWorkstation">进入护士工作站</ElButton>
    </section>
    <section v-else class="nursing-assessment-content" :aria-busy="isLoading">
      <ElAlert v-if="errorMessage" class="nursing-assessment-alert" type="error" :closable="false" :title="errorMessage" />
      <ElAlert
        v-if="formErrorMessage && !isSystemAssessment"
        class="nursing-assessment-alert"
        type="error"
        :closable="false"
        :title="formErrorMessage"
      />
      <ElSkeleton v-if="isLoading" :rows="8" animated />
      <ElTable v-else-if="rows.length" :data="rows" :row-key="rowKey" border stripe height="100%">
        <ElTableColumn type="index" label="#" width="52" />
        <template v-if="isSystemAssessment">
          <ElTableColumn label="护理单时间" min-width="150"><template #default="{row}">{{ valueOf(row, 'hlDate') }}</template></ElTableColumn>
          <ElTableColumn label="评估情况" min-width="240" show-overflow-tooltip><template #default="{row}">{{ valueOf(row, 'xtpgJlhz') }}</template></ElTableColumn>
          <ElTableColumn label="护士" min-width="110"><template #default="{row}">{{ valueOf(row, 'xtpgHs') }}</template></ElTableColumn>
          <ElTableColumn label="上级护士" min-width="110"><template #default="{row}">{{ valueOf(row, 'xtpgSjhs') }}</template></ElTableColumn>
          <ElTableColumn label="安全措施" min-width="180" show-overflow-tooltip><template #default="{row}">{{ valueOf(row, 'xtpgAqcsCod') }}</template></ElTableColumn>
          <ElTableColumn label="操作" width="128" fixed="right" align="center">
            <template #default="{row}">
              <ElButton link type="primary" @click="openSystemEdit(row)">编辑</ElButton>
              <ElButton link type="danger" :loading="deletingKey === rowKey(row)" @click="removeAssessment(row)">删除</ElButton>
            </template>
          </ElTableColumn>
        </template>
        <template v-else>
          <ElTableColumn label="评估时间" min-width="158"><template #default="{row}">{{ firstValue(row, ['homeDate', 'assessmentTime', 'createTime']) }}</template></ElTableColumn>
          <ElTableColumn label="入院诊断" min-width="220" show-overflow-tooltip><template #default="{row}">{{ firstValue(row, ['diagnosis', 'ryzd', 'admissionDiagnosis']) }}</template></ElTableColumn>
          <ElTableColumn label="主要病情" min-width="260" show-overflow-tooltip><template #default="{row}">{{ firstValue(row, ['mainCondition', 'zybq', 'chiefComplaint']) }}</template></ElTableColumn>
          <ElTableColumn label="Braden" width="92" align="center"><template #default="{row}">{{ firstValue(row, ['bradenScore']) }}</template></ElTableColumn>
          <ElTableColumn label="跌倒/坠床" width="105" align="center"><template #default="{row}">{{ firstValue(row, ['fallRiskScore']) }}</template></ElTableColumn>
          <ElTableColumn label="评估护士" min-width="112"><template #default="{row}">{{ firstValue(row, ['createName', 'assessorName']) }}</template></ElTableColumn>
          <ElTableColumn label="操作" width="168" fixed="right" align="center">
            <template #default="{row}">
              <ElButton link type="primary" :icon="View" :disabled="!assessmentForm" @click="openDetail(row)">查看</ElButton>
              <ElButton link type="primary" :disabled="!assessmentForm" @click="openAdmissionEdit(row)">编辑</ElButton>
              <ElButton link type="danger" :loading="deletingKey === rowKey(row)" @click="removeAssessment(row)">删除</ElButton>
            </template>
          </ElTableColumn>
        </template>
      </ElTable>
      <ElEmpty v-else :description="isSystemAssessment ? '暂无系统评估记录' : '当前患者暂无入院评估记录'">
        <ElButton
          v-if="isSystemAssessment"
          type="primary"
          :icon="Plus"
          @click="openSystemCreate"
        >新增系统评估</ElButton>
        <ElButton
          v-else
          type="primary"
          :icon="Plus"
          :disabled="!assessmentForm"
          @click="openCreate"
        >新增评估单</ElButton>
      </ElEmpty>
    </section>
    <footer v-if="emgSeq" class="nursing-assessment-footer">
      <span v-if="isSystemAssessment">系统评估签名仍等待对应业务接口迁移。</span>
      <Pagination
        v-if="total > 0"
        class="assessment-pagination"
        :model-value="pagination"
        :page-sizes="[15, 30, 60, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        @turning-page="changePage"
        @turning-size="changeSize"
      />
    </footer>

    <NursingRecordCreateDialog
      v-model="systemCreateVisible"
      mode="system"
      :title="systemDialogTitle"
      :saving="isSaving"
      :error="systemCreateError"
      :initial-values="editingSystemRecord"
      @submit="submitSystemAssessment"
    />

    <EmisDrawer v-model="editorVisible" :title="admissionDrawerTitle" size="min(1180px, 94vw)" append-to-body destroy-on-close>
      <ElAlert v-if="isSaving" type="info" :closable="false" title="正在保存评估数据，请稍候" />
      <DynamicFormPreview
        v-if="assessmentForm"
        :form="assessmentForm"
        :project-id="projectId"
        :api-base-url="apiBaseUrl"
        :access-token="accessToken"
        :initial-values="editorInitialValues"
        interactive
        @submit="submitAssessment"
      />
    </EmisDrawer>

    <EmisDrawer v-model="detailVisible" title="入院护理评估详情" size="min(1080px, 94vw)" append-to-body destroy-on-close>
      <article ref="detailPrintContent" class="assessment-detail-paper">
        <header class="assessment-print-header">
          <h1>入院护理评估单</h1>
          <div class="assessment-print-meta">
            <span>姓名：{{ detailPatientName }}</span>
            <span>就诊卡号：{{ detailVisitCard }}</span>
            <span>业务号：{{ detailBusinessNo }}</span>
            <span>评估时间：{{ detailAssessmentTime }}</span>
          </div>
        </header>
        <DynamicFormRecordTable v-if="assessmentForm" compact :form="assessmentForm" :values="selectedValues" />
        <footer class="assessment-print-signature">
          <span>评估护士：{{ firstValue(selectedRecord, ['createName', 'assessorName']) }}</span>
          <span>签名：________________</span>
        </footer>
      </article>
      <template #footer>
        <div class="assessment-drawer-actions">
          <ElButton @click="detailVisible = false">关闭</ElButton>
          <ElButton :disabled="!assessmentForm" @click="openAdmissionEdit(selectedRecord)">编辑</ElButton>
          <ElButton type="primary" :icon="Printer" :disabled="!assessmentForm" @click="printAssessment">打印 A4</ElButton>
        </div>
      </template>
    </EmisDrawer>
  </section>
</template>

<style scoped>
.nursing-assessment-page { display: grid; min-width: 0; min-height: 100%; grid-template-rows: auto auto minmax(320px, 1fr) auto; overflow: hidden; background: #fff; color: #172b36; }
.nursing-assessment-header { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 22px; border-bottom: 1px solid #dbe4e8; background: #fff; }
.nursing-assessment-header h1 { margin: 0; color: #1f3641; font-size: 17px; }
.nursing-assessment-header p { margin: 4px 0 0; color: #6b7c84; font-size: 12px; overflow-wrap: anywhere; }
.nursing-assessment-header__actions { display: flex; flex-wrap: wrap; gap: 8px; }
.nursing-assessment-missing { display: grid; justify-items: center; gap: 8px; padding: 72px 24px; color: #687981; text-align: center; }
.nursing-assessment-missing strong { color: #294752; font-size: 15px; }
.nursing-assessment-missing span { max-width: 420px; font-size: 12px; line-height: 1.6; }
.nursing-assessment-alert { max-width: 100%; margin-bottom: 12px; overflow-wrap: anywhere; }
.nursing-assessment-content { min-width: 0; min-height: 0; padding: 12px 22px 0; overflow: auto; }
.nursing-assessment-content :deep(.el-skeleton) { padding-top: 8px; }
.nursing-assessment-footer { display: flex; min-height: 58px; align-items: center; gap: 10px; padding: 8px 22px; border-top: 1px solid #dbe4e8; color: #657983; background: #fff; font-size: 12px; }
.assessment-pagination { margin-left: auto; }
.assessment-detail-paper { width: min(100%, 210mm); margin: 0 auto; padding: 20px; border: 1px solid #dbe4e8; background: #fff; box-shadow: 0 8px 24px rgb(36 56 66 / 8%); }
.assessment-print-header { margin-bottom: 20px; text-align: center; }
.assessment-print-header h1 { margin: 0 0 16px; color: #1f3641; font-size: 24px; font-weight: 700; }
.assessment-print-meta { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border: 1px solid #cbd7dd; border-right: 0; border-bottom: 0; color: #425964; font-size: 12px; text-align: left; }
.assessment-print-meta span { min-width: 0; padding: 8px 10px; border-right: 1px solid #cbd7dd; border-bottom: 1px solid #cbd7dd; overflow-wrap: anywhere; }
.assessment-print-signature { display: flex; justify-content: flex-end; gap: 56px; margin-top: 28px; color: #354b56; font-size: 12px; }
.assessment-drawer-actions { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 900px) {
  .nursing-assessment-header { align-items: stretch; flex-direction: column; padding: 12px 12px; }
  .nursing-assessment-header__actions { justify-content: stretch; }
  .nursing-assessment-header__actions :deep(.el-button) { flex: 1; }
  .nursing-assessment-content { padding-right: 12px; padding-left: 12px; overflow: auto; }
  .nursing-assessment-footer { align-items: stretch; flex-direction: column; padding-right: 12px; padding-left: 12px; }
  .assessment-pagination { max-width: 100%; margin-left: 0; overflow-x: auto; }
  .assessment-detail-paper { padding: 12px; border: 0; box-shadow: none; }
  .assessment-print-meta { grid-template-columns: minmax(0, 1fr); }
  .assessment-print-signature { align-items: flex-end; flex-direction: column; gap: 10px; }
}
</style>
