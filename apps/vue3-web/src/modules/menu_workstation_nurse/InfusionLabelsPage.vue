<script setup lang="ts">
import {onBeforeUnmount, onMounted, watch} from 'vue';
import {Pagination} from '@emis/ui-vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElDialog,
  ElEmpty,
  ElInput,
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
import {
  labelAge,
  patientBed,
  patientMeta,
  printStatusText,
  type Props
} from './composables/infusion-labels-shared';
import {useInfusionLabelsState} from './composables/infusion-labels-use-state';
import {useInfusionLabelsLoading} from './composables/infusion-labels-use-loading';
import {useInfusionLabelsSelection} from './composables/infusion-labels-use-selection';
import {useInfusionLabelsPrint} from './composables/infusion-labels-use-print';

const props = defineProps<Props>();

const state = useInfusionLabelsState({props});
const {
  filters, labels, total, selectedEncounterSequence, selectedPrescriptionNumbers,
  permissions, qrCodeUrls, isInitialLoading, isPatientLoading, isLabelLoading,
  isSorting, printModeInProgress, listError, patientError,
  draggingPrescriptionNumber, previewVisible, previewUrl, previewFileName,
  visiblePatients, selectedPatient, allPageLabelsSelected, isPrintSubmitting,
  isPermissionDenied, isExternalUnavailable, pageConfig
} = state;

const loading = useInfusionLabelsLoading({props, state});
const {
  loadPatients, loadLabels, selectPatient, submitFilters, resetFilters,
  changePage, changePageSize
} = loading;

const {toggleLabel, toggleAllPageLabels, startLabelDrag, dropLabel} =
  useInfusionLabelsSelection({state, loading});

const {submitPrint, downloadPreview, releasePreviewUrl} =
  useInfusionLabelsPrint({state, loading});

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
