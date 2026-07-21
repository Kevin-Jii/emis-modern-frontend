<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, reactive, ref, watch} from 'vue';
import type {AuthUser} from '@emis/shared-store';
import {Pagination, type PaginationModel} from '@emis/ui-vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElDialog,
  ElEmpty,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
  ElSkeleton,
  ElTag
} from 'element-plus';
import {
  Check,
  Download,
  Printer,
  Refresh,
  Search,
  View
} from '@element-plus/icons-vue';
import * as QRCode from 'qrcode';
import {
  createInfusionLabelPrintJob,
  InfusionLabelApiError,
  listInfusionLabels,
  updateInfusionLabelSort,
  type InfusionLabel,
  type InfusionLabelApiContext,
  type InfusionLabelPermissionSet,
  type InfusionLabelPrintResult
} from './infusion-label-api';
import {
  listNursePatients,
  type NursePatient
} from './nurse-workstation-api';

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

const INFUSION_LABEL_MODULE = 'NURSE_INFUSION_LABEL';
const DEFAULT_PAGE_SIZE = 15;
const props = defineProps<Props>();

const context = computed<InfusionLabelApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const filters = reactive({
  bedArea: '',
  patientSearch: '',
  executionDate: localDateText(new Date()),
  printStatus: 'UNPRINTED' as 'UNPRINTED' | 'PRINTED',
  pageNum: 1,
  pageSize: DEFAULT_PAGE_SIZE
});
const patients = ref<NursePatient[]>([]);
const labels = ref<InfusionLabel[]>([]);
const total = ref(0);
const selectedEncounterSequence = ref<number>();
const selectedPrescriptionNumbers = ref<string[]>([]);
const permissions = ref<InfusionLabelPermissionSet>({
  query: false,
  create: false,
  update: false,
  delete: false,
  export: false
});
const qrCodeUrls = ref<Record<string, string>>({});
const isInitialLoading = ref(true);
const isPatientLoading = ref(false);
const isLabelLoading = ref(false);
const isSorting = ref(false);
const printModeInProgress = ref<'PREVIEW' | 'PRINT'>();
const listError = ref('');
const patientError = ref('');
const listErrorCode = ref('');
const draggingPrescriptionNumber = ref('');
const previewVisible = ref(false);
const previewUrl = ref('');
const previewFileName = ref('输液贴预览.pdf');

const visiblePatients = computed(() => {
  const keyword = filters.patientSearch.trim().toLowerCase();
  return patients.value.filter(patient => {
    const inArea = !filters.bedArea || patientBedArea(patient) === filters.bedArea;
    if (!inArea) {
      return false;
    }
    if (!keyword) {
      return true;
    }
    return [patient.cstNam, patient.vstCad, patientBed(patient)]
      .some(value => String(value || '').toLowerCase().includes(keyword));
  });
});
const selectedPatient = computed(() => patients.value.find(patient => Number(patient.emgSeq) === selectedEncounterSequence.value));
const allPageLabelsSelected = computed(() => (
  labels.value.length > 0 && labels.value.every(label => selectedPrescriptionNumbers.value.includes(label.prescriptionNumber))
));
const isPrintSubmitting = computed(() => Boolean(printModeInProgress.value));
const isPermissionDenied = computed(() => listErrorCode.value === 'PERMISSION_DENIED');
const isExternalUnavailable = computed(() => [
  'EXTERNAL_SYSTEM_UNAVAILABLE',
  'EXTERNAL_SYSTEM_TIMEOUT',
  'EXTERNAL_SYSTEM_ERROR'
].includes(listErrorCode.value));
const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: value => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize;
  }
});

/** 将本地日期转换为后端约定的 YYYY-MM-DD，避免 UTC 导致日期偏移。 */
function localDateText(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 查询当前权限范围内的在床患者，供输液贴按急诊序号筛选。 */
async function loadPatients() {
  if (!props.projectId) {
    patients.value = [];
    patientError.value = '缺少项目上下文';
    return;
  }
  isPatientLoading.value = true;
  patientError.value = '';
  try {
    const result = await listNursePatients(context.value, INFUSION_LABEL_MODULE, {
      pageNum: 1,
      pageSize: 100,
      startDate: '',
      endDate: ''
    });
    patients.value = result.rows || [];
    if (selectedEncounterSequence.value && !patients.value.some(patient => Number(patient.emgSeq) === selectedEncounterSequence.value)) {
      selectedEncounterSequence.value = undefined;
    }
  } catch (error) {
    patients.value = [];
    patientError.value = error instanceof Error ? error.message : '在床患者查询失败';
  } finally {
    isPatientLoading.value = false;
  }
}

/** 按患者、执行日期和打印状态查询输液贴，并重建当前页二维码。 */
async function loadLabels() {
  if (!props.projectId) {
    labels.value = [];
    total.value = 0;
    listError.value = '缺少项目上下文';
    listErrorCode.value = 'PROJECT_CONTEXT_MISSING';
    isInitialLoading.value = false;
    return;
  }
  isLabelLoading.value = true;
  listError.value = '';
  listErrorCode.value = '';
  selectedPrescriptionNumbers.value = [];
  try {
    const result = await listInfusionLabels(context.value, {
      emgSeq: selectedEncounterSequence.value,
      executionDate: filters.executionDate,
      printStatus: filters.printStatus,
      pageNum: filters.pageNum,
      pageSize: filters.pageSize
    });
    labels.value = result.rows || [];
    total.value = result.total || 0;
    permissions.value = result.permissions || permissions.value;
    await buildQrCodes(labels.value);
  } catch (error) {
    labels.value = [];
    total.value = 0;
    qrCodeUrls.value = {};
    listError.value = error instanceof Error ? error.message : '输液贴查询失败';
    listErrorCode.value = error instanceof InfusionLabelApiError ? error.code : 'INFUSION_LABEL_ERROR';
  } finally {
    isLabelLoading.value = false;
    isInitialLoading.value = false;
  }
}

/** 并行生成当前页处方二维码，二维码只包含 cfh 兼容标识与处方号。 */
async function buildQrCodes(rows: InfusionLabel[]) {
  const entries = await Promise.all(rows.map(async label => {
    try {
      const url = await QRCode.toDataURL(`cfh:${label.prescriptionNumber}`, {
        width: 88,
        margin: 0,
        errorCorrectionLevel: 'M',
        color: {dark: '#172033', light: '#FFFFFF'}
      });
      return [label.prescriptionNumber, url] as const;
    } catch {
      return [label.prescriptionNumber, ''] as const;
    }
  }));
  qrCodeUrls.value = Object.fromEntries(entries);
}

/** 选择患者并回到第一页，随后只查询该次急诊就诊的输液贴。 */
function selectPatient(patient?: NursePatient) {
  selectedEncounterSequence.value = patient?.emgSeq ? Number(patient.emgSeq) : undefined;
  filters.pageNum = 1;
  void loadLabels();
}

/** 提交顶部筛选条件，保留当前患者并回到第一页。 */
function submitFilters() {
  filters.pageNum = 1;
  void loadLabels();
}

/** 恢复当天未打印条件并清除患者筛选。 */
function resetFilters() {
  Object.assign(filters, {
    bedArea: '',
    patientSearch: '',
    executionDate: localDateText(new Date()),
    printStatus: 'UNPRINTED',
    pageNum: 1,
    pageSize: DEFAULT_PAGE_SIZE
  });
  selectedEncounterSequence.value = undefined;
  void loadLabels();
}

/** 切换单张输液贴选择状态，选择结果仅作用于当前页打印。 */
function toggleLabel(label: InfusionLabel) {
  const selected = new Set(selectedPrescriptionNumbers.value);
  if (selected.has(label.prescriptionNumber)) {
    selected.delete(label.prescriptionNumber);
  } else {
    selected.add(label.prescriptionNumber);
  }
  selectedPrescriptionNumbers.value = [...selected];
}

/** 在当前页全选和全不选之间切换，不跨页隐式打印。 */
function toggleAllPageLabels() {
  selectedPrescriptionNumbers.value = allPageLabelsSelected.value
    ? []
    : labels.value.map(label => label.prescriptionNumber);
}

/** 记录正在拖拽的处方号，实际排序只在放置后提交。 */
function startLabelDrag(label: InfusionLabel) {
  if (!permissions.value.update || isSorting.value) {
    return;
  }
  draggingPrescriptionNumber.value = label.prescriptionNumber;
}

/** 将拖拽标签移动到目标排序值；后端会再次验证目标处方的数据范围。 */
async function dropLabel(target: InfusionLabel) {
  const source = draggingPrescriptionNumber.value;
  draggingPrescriptionNumber.value = '';
  if (!source || source === target.prescriptionNumber || !permissions.value.update || isSorting.value) {
    return;
  }
  isSorting.value = true;
  try {
    await updateInfusionLabelSort(context.value, source, target.sortOrder);
    ElMessage.success('排序已保存');
    await loadLabels();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '排序保存失败');
  } finally {
    isSorting.value = false;
  }
}

/** 创建预览或打印任务，防止同一批处方在请求处理中重复提交。 */
async function submitPrint(mode: 'PREVIEW' | 'PRINT') {
  if (isPrintSubmitting.value || selectedPrescriptionNumbers.value.length === 0) {
    return;
  }
  printModeInProgress.value = mode;
  try {
    const result = await createInfusionLabelPrintJob(context.value, selectedPrescriptionNumbers.value, mode);
    if (mode === 'PREVIEW') {
      openPreview(result);
    } else {
      ElMessage.success(`打印任务已提交，共 ${result.labelCount} 张`);
      await loadLabels();
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : mode === 'PREVIEW' ? '预览生成失败' : '打印任务提交失败');
  } finally {
    printModeInProgress.value = undefined;
  }
}

/** 将后端 base64 预览转为临时 Blob URL，并释放上一份预览资源。 */
function openPreview(result: InfusionLabelPrintResult) {
  if (!result.previewContent || !result.contentType) {
    ElMessage.error('打印服务未返回可预览文件');
    return;
  }
  releasePreviewUrl();
  const binary = window.atob(result.previewContent);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  previewUrl.value = URL.createObjectURL(new Blob([bytes], {type: result.contentType}));
  previewFileName.value = result.fileName || '输液贴预览.pdf';
  previewVisible.value = true;
}

/** 下载当前已生成的预览文件，不重新请求 PrintService。 */
function downloadPreview() {
  if (!previewUrl.value) {
    return;
  }
  const anchor = document.createElement('a');
  anchor.href = previewUrl.value;
  anchor.download = previewFileName.value;
  anchor.click();
}

/** 释放浏览器生成的预览 URL，避免连续预览占用内存。 */
function releasePreviewUrl() {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = '';
  }
}

/** 切换页码后重新查询，选中状态不会跨页保留。 */
function changePage(page: number) {
  filters.pageNum = page;
  void loadLabels();
}

/** 切换每页数量后回到第一页，避免请求不存在的页码。 */
function changePageSize(pageSize: number) {
  filters.pageSize = pageSize;
  filters.pageNum = 1;
  void loadLabels();
}

/** 读取患者当前床位，兼容留观、留抢、复苏和通用床位字段。 */
function patientBed(patient: NursePatient) {
  return String(patient.lqBedNam || patient.lgBedNam || patient.fssBedNam || patient.bedNum || '未分床');
}

/** 根据已占用床位字段归类患者区域，用于复刻旧页面床位筛选。 */
function patientBedArea(patient: NursePatient) {
  if (patient.lqBedNam) {
    return '290';
  }
  if (patient.lgBedNam) {
    return '291';
  }
  if (patient.fssBedNam) {
    return '292';
  }
  return '';
}

/** 组合患者列表的就诊卡、性别和年龄摘要。 */
function patientMeta(patient: NursePatient) {
  const age = `${patient.cstAge || ''}${patient.cstAgeCodeNam || ''}`;
  return [patient.vstCad, patient.cstSexCodName, age].filter(Boolean).join(' / ');
}

/** 优先显示年龄，HIS 未返回年龄时回退到出生日期。 */
function labelAge(label: InfusionLabel) {
  const age = `${label.ageValue || ''}${label.ageUnit || ''}`;
  return age || label.birthDate || '/';
}

/** 将打印状态编码转换为护士可读文案。 */
function printStatusText(status: string) {
  return status === 'PRINTED' ? '已打印' : '未打印';
}

watch(() => [props.projectId, props.accessToken], () => {
  filters.pageNum = 1;
  selectedEncounterSequence.value = undefined;
  void Promise.all([loadPatients(), loadLabels()]);
});
watch(previewVisible, visible => {
  if (!visible) {
    releasePreviewUrl();
  }
});
onMounted(async () => {
  await Promise.all([loadPatients(), loadLabels()]);
});
onBeforeUnmount(releasePreviewUrl);
</script>

<template>
  <section class="infusion-label-page" :aria-busy="isInitialLoading || isLabelLoading">
    <header class="infusion-label-header">
      <div>
        <h1>输液贴</h1>
        <span>{{ total }} 张标签<span v-if="selectedPatient">，当前患者：{{ selectedPatient.cstNam }}</span></span>
      </div>
      <div class="header-actions">
        <ElButton :icon="Refresh" size="small" :disabled="isLabelLoading" @click="resetFilters">重置</ElButton>
        <ElButton
          :icon="Check"
          size="small"
          :disabled="labels.length === 0 || isLabelLoading"
          @click="toggleAllPageLabels"
        >
          {{ allPageLabelsSelected ? '取消全选' : '全选本页' }}
        </ElButton>
        <ElButton
          v-if="permissions.export"
          :icon="View"
          size="small"
          :loading="printModeInProgress === 'PREVIEW'"
          :disabled="selectedPrescriptionNumbers.length === 0 || isPrintSubmitting"
          @click="submitPrint('PREVIEW')"
        >预览</ElButton>
        <ElButton
          v-if="permissions.export"
          :icon="Printer"
          size="small"
          type="primary"
          :loading="printModeInProgress === 'PRINT'"
          :disabled="selectedPrescriptionNumbers.length === 0 || isPrintSubmitting"
          @click="submitPrint('PRINT')"
        >打印</ElButton>
      </div>
    </header>

    <div class="infusion-label-workspace">
      <aside class="patient-sidebar" aria-label="在床患者筛选">
        <div class="patient-sidebar-heading">
          <strong>在床患者</strong>
          <span>{{ visiblePatients.length }}</span>
        </div>
        <div class="patient-filters">
          <label>
            <span>床位区域</span>
            <ElSelect v-model="filters.bedArea" size="small" clearable placeholder="全部区域">
              <ElOption label="留观" value="290" />
              <ElOption label="留抢" value="291" />
              <ElOption label="复苏" value="292" />
            </ElSelect>
          </label>
          <label>
            <span>患者检索</span>
            <ElInput v-model="filters.patientSearch" size="small" clearable placeholder="姓名 / 就诊卡 / 床位" />
          </label>
        </div>
        <ElAlert v-if="patientError" class="patient-error" type="error" :closable="false" :title="patientError" show-icon />
        <div v-if="isPatientLoading" class="patient-skeleton" aria-label="正在加载患者">
          <span v-for="placeholder in 7" :key="placeholder"></span>
        </div>
        <div v-else class="patient-list">
          <button
            type="button"
            :class="{selected: !selectedEncounterSequence}"
            @click="selectPatient()"
          >
            <strong>全部患者</strong>
            <small>当前数据权限范围</small>
          </button>
          <button
            v-for="patient in visiblePatients"
            :key="String(patient.emgSeq)"
            type="button"
            :class="{selected: Number(patient.emgSeq) === selectedEncounterSequence}"
            @click="selectPatient(patient)"
          >
            <span><strong>{{ patient.cstNam || '未命名患者' }}</strong><b>{{ patientBed(patient) }}</b></span>
            <small>{{ patientMeta(patient) }}</small>
          </button>
          <ElEmpty v-if="visiblePatients.length === 0" :image-size="48" description="暂无匹配患者" />
        </div>
      </aside>

      <main class="label-panel">
        <form class="label-filters" @submit.prevent="submitFilters">
          <label>
            <span>打印状态</span>
            <ElSelect v-model="filters.printStatus" size="small">
              <ElOption label="未打印" value="UNPRINTED" />
              <ElOption label="已打印" value="PRINTED" />
            </ElSelect>
          </label>
          <label>
            <span>执行日期</span>
            <ElDatePicker
              v-model="filters.executionDate"
              type="date"
              size="small"
              value-format="YYYY-MM-DD"
              format="YYYY-MM-DD"
              placeholder="选择执行日期"
            />
          </label>
          <ElButton native-type="submit" :icon="Search" size="small" type="primary" :loading="isLabelLoading">查询</ElButton>
          <span class="selection-summary" aria-live="polite">已选 {{ selectedPrescriptionNumbers.length }} 张</span>
          <span v-if="permissions.update" class="sort-hint">拖动标签可调整顺序</span>
        </form>

        <ElAlert
          v-if="listError"
          class="label-alert"
          :type="isExternalUnavailable ? 'warning' : 'error'"
          :closable="false"
          :title="listError"
          :description="isExternalUnavailable ? '请检查 HIS 与打印服务配置后重试。' : ''"
          show-icon
        />

        <ElSkeleton v-if="isInitialLoading" class="label-page-skeleton" :rows="9" animated />
        <div v-else-if="isLabelLoading" class="label-grid" aria-label="正在加载输液贴">
          <div v-for="placeholder in 8" :key="placeholder" class="label-card-placeholder">
            <span></span><span></span><span></span><span></span>
          </div>
        </div>
        <div v-else-if="labels.length" class="label-grid">
          <article
            v-for="label in labels"
            :key="label.prescriptionNumber"
            class="infusion-label-card"
            :class="{
              selected: selectedPrescriptionNumbers.includes(label.prescriptionNumber),
              dragging: draggingPrescriptionNumber === label.prescriptionNumber
            }"
            :draggable="permissions.update && !isSorting"
            role="checkbox"
            tabindex="0"
            :aria-checked="selectedPrescriptionNumbers.includes(label.prescriptionNumber)"
            @click="toggleLabel(label)"
            @keydown.space.prevent="toggleLabel(label)"
            @dragstart="startLabelDrag(label)"
            @dragover.prevent
            @drop.prevent="dropLabel(label)"
          >
            <div class="label-card-topline">
              <strong>{{ label.departmentName || '/' }}</strong>
              <span>{{ label.printHour || '' }}</span>
              <span>{{ label.printDate || '' }}</span>
            </div>
            <div class="label-identity">
              <div>
                <strong>{{ label.patientName || '/' }}</strong>
                <span>{{ label.patientId || '/' }}</span>
                <small>{{ label.medicalRecordNumber || label.outpatientNumber || '/' }}</small>
              </div>
              <img
                v-if="qrCodeUrls[label.prescriptionNumber]"
                :src="qrCodeUrls[label.prescriptionNumber]"
                :alt="`${label.prescriptionNumber} 处方二维码`"
                width="64"
                height="64"
              />
            </div>
            <div class="label-patient-meta">
              <b>{{ label.bedNumber || '/' }}</b>
              <span>{{ labelAge(label) }}</span>
              <ElTag size="small" effect="plain" :type="label.printStatus === 'PRINTED' ? 'success' : 'info'">
                {{ printStatusText(label.printStatus) }}
              </ElTag>
            </div>
            <div class="label-route">
              <strong>{{ label.medications[0]?.administrationRoute || label.administrationRoute || '/' }}</strong>
              <span>{{ label.administrationRoute || '/' }}</span>
              <small>{{ label.infusionDrops || ' ' }}</small>
            </div>
            <div class="medication-heading"><span>药名 / 规格</span><span>剂量</span></div>
            <div class="medication-list">
              <div v-for="medication in label.medications" :key="`${label.prescriptionNumber}-${medication.orderName}-${medication.dosage}`" :class="{warning: medication.warning}">
                <span>{{ medication.orderName || '/' }}</span>
                <b>{{ medication.dosage || '/' }}</b>
              </div>
              <span v-if="label.medications.length === 0" class="medication-empty">暂无药品明细</span>
            </div>
            <footer>
              <span>开单时间：{{ label.startedAt || '/' }}</span>
              <span>打印时间：{{ label.printedAt || '/' }}</span>
            </footer>
            <span class="selection-mark" aria-hidden="true"><Check /></span>
          </article>
        </div>
        <div v-else class="label-empty">
          <ElEmpty :description="isPermissionDenied ? '没有输液贴查询权限' : listError ? '输液贴加载失败' : '当前条件下暂无输液贴'">
            <ElButton v-if="listError && !isPermissionDenied" :icon="Refresh" size="small" @click="loadLabels">重试</ElButton>
          </ElEmpty>
        </div>

        <footer class="label-pagination">
          <Pagination
            v-model="pageConfig"
            :page-sizes="[15, 30, 60, 100]"
            @turning-page="changePage"
            @turning-size="changePageSize"
          />
        </footer>
      </main>
    </div>

    <ElDialog v-model="previewVisible" title="输液贴预览" width="min(980px, calc(100vw - 32px))" destroy-on-close align-center>
      <div class="preview-toolbar">
        <span>{{ previewFileName }}</span>
        <ElButton :icon="Download" size="small" @click="downloadPreview">下载</ElButton>
      </div>
      <iframe v-if="previewUrl" class="preview-frame" :src="previewUrl" title="输液贴 PDF 预览"></iframe>
    </ElDialog>
  </section>
</template>

<style scoped>
.infusion-label-page {
  --infusion-accent: #1769aa;
  --infusion-accent-soft: #eaf3fb;
  display: grid;
  min-width: 0;
  min-height: 100%;
  grid-template-rows: auto minmax(0, 1fr);
  color: #263447;
  background: #f3f5f8;
}

.infusion-label-header {
  display: flex;
  min-height: 58px;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 10px 18px;
  border-bottom: 1px solid #dfe5ec;
  background: #fff;
}
.infusion-label-header > div:first-child { display: flex; min-width: 0; align-items: baseline; gap: 10px; }
.infusion-label-header h1 { margin: 0; color: #1f2f43; font-size: 17px; line-height: 1.2; }
.infusion-label-header span { color: #7b8797; font-size: 11px; }
.header-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7px; }
.header-actions :deep(.el-button + .el-button) { margin-left: 0; }

.infusion-label-workspace {
  display: grid;
  min-width: 0;
  min-height: 0;
  grid-template-columns: 254px minmax(0, 1fr);
  gap: 10px;
  padding: 10px;
  overflow: hidden;
}

.patient-sidebar,
.label-panel {
  min-width: 0;
  min-height: 0;
  border: 1px solid #dfe5ec;
  border-radius: 6px;
  background: #fff;
}
.patient-sidebar { display: grid; grid-template-rows: auto auto auto minmax(0, 1fr); overflow: hidden; }
.patient-sidebar-heading {
  display: flex;
  min-height: 42px;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  border-bottom: 1px solid #e8edf2;
}
.patient-sidebar-heading strong { color: #29394d; font-size: 13px; }
.patient-sidebar-heading span { min-width: 24px; color: #758296; font-size: 11px; text-align: right; }
.patient-filters { display: grid; gap: 8px; padding: 10px; border-bottom: 1px solid #edf1f5; background: #fafbfd; }
.patient-filters label,
.label-filters label { display: grid; gap: 4px; color: #687689; font-size: 10px; }
.patient-error { margin: 8px; }
.patient-list { min-height: 0; padding: 6px; overflow-y: auto; }
.patient-list button {
  display: grid;
  width: 100%;
  min-height: 54px;
  gap: 5px;
  padding: 8px 9px;
  border: 1px solid transparent;
  border-radius: 5px;
  color: #3d4b5e;
  background: transparent;
  cursor: pointer;
  font: inherit;
  text-align: left;
}
.patient-list button:hover,
.patient-list button:focus-visible { border-color: #d8e3ee; background: #f6f9fc; outline: 0; }
.patient-list button:active { transform: translateY(1px); }
.patient-list button.selected { border-color: #bad5ec; color: #124f82; background: var(--infusion-accent-soft); }
.patient-list button > span { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 8px; }
.patient-list strong { overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.patient-list b { flex: 0 0 auto; color: #1769aa; font-size: 11px; }
.patient-list small { overflow: hidden; color: #8a95a4; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.patient-skeleton { display: grid; gap: 7px; padding: 10px; }
.patient-skeleton span { height: 49px; border-radius: 5px; background: #edf1f5; }

.label-panel { display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto; overflow: hidden; }
.label-filters {
  display: flex;
  min-height: 58px;
  align-items: end;
  gap: 10px;
  padding: 8px 12px;
  border-bottom: 1px solid #e7ecf1;
  background: #fafbfd;
}
.label-filters label { width: 150px; flex: 0 0 150px; }
.label-filters :deep(.el-date-editor) { width: 150px; }
.selection-summary { margin-left: auto; color: #245d8d; font-size: 11px; font-weight: 650; white-space: nowrap; }
.sort-hint { color: #8b96a4; font-size: 10px; white-space: nowrap; }
.label-alert { margin: 10px 12px 0; }
.label-page-skeleton { padding: 18px; }

.label-grid {
  display: grid;
  min-width: 0;
  min-height: 0;
  align-content: start;
  grid-template-columns: repeat(auto-fill, minmax(238px, 260px));
  gap: 12px;
  padding: 12px;
  overflow: auto;
}
.infusion-label-card,
.label-card-placeholder {
  position: relative;
  width: 100%;
  height: 342px;
  border: 1px solid #aeb8c4;
  border-radius: 5px;
  background: #fff;
}
.infusion-label-card {
  display: grid;
  grid-template-rows: auto auto auto auto auto minmax(0, 1fr) auto;
  padding: 8px;
  overflow: hidden;
  cursor: pointer;
  box-shadow: 0 2px 8px rgb(32 55 78 / 7%);
  transition: border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease;
}
.infusion-label-card:hover,
.infusion-label-card:focus-visible { border-color: #568bb6; outline: 0; box-shadow: 0 5px 16px rgb(29 83 126 / 13%); transform: translateY(-1px); }
.infusion-label-card:active { transform: translateY(1px); }
.infusion-label-card.selected { border: 2px solid var(--infusion-accent); padding: 7px; background: #f7fbff; box-shadow: 0 0 0 2px rgb(23 105 170 / 10%); }
.infusion-label-card.selected .label-card-topline { padding-right: 22px; }
.infusion-label-card.dragging { opacity: 0.55; }
.label-card-topline { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 7px; color: #566477; font-size: 10px; }
.label-card-topline strong { overflow: hidden; color: #243448; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.label-identity { display: grid; min-height: 70px; grid-template-columns: minmax(0, 1fr) 64px; gap: 8px; padding: 7px 0 5px; }
.label-identity > div { display: grid; min-width: 0; align-content: start; gap: 3px; }
.label-identity strong { overflow: hidden; color: #17263a; font-size: 15px; text-overflow: ellipsis; white-space: nowrap; }
.label-identity span { color: #566477; font-size: 10px; }
.label-identity small { overflow: hidden; color: #758296; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.label-identity img { width: 64px; height: 64px; image-rendering: pixelated; }
.label-patient-meta { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 7px; padding: 5px 0; border-top: 1px solid #dce2e8; color: #526074; font-size: 10px; }
.label-patient-meta b { color: #1c2d43; font-size: 12px; }
.label-route { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 3px 8px; padding: 5px 0; color: #4f5d70; font-size: 10px; }
.label-route strong { color: #1f3147; }
.label-route small { grid-column: 1 / -1; min-height: 12px; color: #758296; }
.medication-heading,
.medication-list > div { display: grid; grid-template-columns: minmax(0, 1fr) 54px; gap: 8px; }
.medication-heading { padding: 4px 0; border-bottom: 1px solid #bac3cd; color: #354559; font-size: 10px; font-weight: 700; }
.medication-heading span:last-child { text-align: right; }
.medication-list { min-height: 0; padding: 4px 0; overflow-y: auto; }
.medication-list > div { padding: 3px 0; color: #354458; font-size: 10px; line-height: 1.25; }
.medication-list > div.warning { color: #b42318; }
.medication-list b { font-weight: 600; text-align: right; }
.medication-empty { display: block; padding: 8px 0; color: #9aa4b0; font-size: 10px; text-align: center; }
.infusion-label-card footer { display: grid; gap: 2px; padding-top: 5px; border-top: 1px solid #dce2e8; color: #69778a; font-size: 9px; }
.selection-mark {
  position: absolute;
  top: 7px;
  right: 7px;
  display: none;
  width: 20px;
  height: 20px;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: var(--infusion-accent);
}
.selection-mark svg { width: 13px; height: 13px; }
.selected .selection-mark { display: grid; }
.label-card-placeholder { display: grid; align-content: start; gap: 14px; padding: 14px; border-color: #e2e7ec; }
.label-card-placeholder span { display: block; height: 18px; border-radius: 4px; background: linear-gradient(90deg, #edf1f5, #f8fafc, #edf1f5); background-size: 220% 100%; }
.label-card-placeholder span:nth-child(2) { width: 68%; height: 60px; }
.label-card-placeholder span:nth-child(3) { height: 110px; }
.label-card-placeholder span:last-child { width: 78%; }
.label-empty { display: grid; min-height: 260px; place-items: center; }
.label-pagination { display: flex; min-height: 48px; align-items: center; justify-content: flex-end; padding: 4px 12px; border-top: 1px solid #e7ecf1; }

.preview-toolbar { display: flex; min-height: 38px; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px; color: #526074; font-size: 12px; }
.preview-frame { display: block; width: 100%; height: min(72vh, 760px); border: 1px solid #dce2e8; border-radius: 5px; background: #eef1f4; }

@media (prefers-reduced-motion: no-preference) {
  .patient-skeleton span,
  .label-card-placeholder span { animation: infusion-skeleton 1.2s ease-in-out infinite; }
}
@keyframes infusion-skeleton { to { background-position: -120% 0; } }

@media (max-width: 980px) {
  .infusion-label-workspace { grid-template-columns: 220px minmax(0, 1fr); }
  .label-filters { flex-wrap: wrap; }
  .selection-summary { margin-left: 0; }
  .sort-hint { width: 100%; }
}

@media (max-width: 720px) {
  .infusion-label-page { min-height: 100dvh; }
  .infusion-label-header { align-items: flex-start; flex-direction: column; }
  .header-actions { width: 100%; justify-content: flex-start; }
  .infusion-label-workspace { grid-template-columns: minmax(0, 1fr); overflow: visible; }
  .patient-sidebar { max-height: 340px; }
  .label-panel { min-height: 680px; }
  .label-filters label,
  .label-filters :deep(.el-date-editor) { width: 100%; flex-basis: 100%; }
  .label-grid { grid-template-columns: minmax(0, 1fr); overflow: visible; }
  .infusion-label-card,
  .label-card-placeholder { width: 100%; max-width: 360px; justify-self: center; }
  .label-pagination { overflow-x: auto; }
}
</style>
