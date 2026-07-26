<script setup lang="ts">
import {computed, onMounted, ref} from 'vue';
import type {AuthUser} from '@emis/shared-store';
import {ElAlert, ElForm, ElMessage, type FormInstance} from 'element-plus';
import ClinicalAssessmentsSection from './components/ClinicalAssessmentsSection.vue';
import MassCasualtySection from './components/MassCasualtySection.vue';
import NrsAssessmentSection from './components/NrsAssessmentSection.vue';
import OtherAssessmentsSection from './components/OtherAssessmentsSection.vue';
import PatientConditionSection from './components/PatientConditionSection.vue';
import PatientDispositionSection from './components/PatientDispositionSection.vue';
import PatientInformationSection from './components/PatientInformationSection.vue';
import PreliminaryImpressionSection from './components/PreliminaryImpressionSection.vue';
import RegistrationActions from './components/RegistrationActions.vue';
import TriageOptionsSection from './components/TriageOptionsSection.vue';
import TriageScoreSection from './components/TriageScoreSection.vue';
import TriageSidebar from './components/TriageSidebar.vue';
import VitalSignsSection from './components/VitalSignsSection.vue';
import {
  createPreTriageRegistration,
  getPreTriageDictionaries,
  getPreTriageFormParameters,
  preTriageOptionLabel,
  preTriageOptionValue,
  type PreTriageApiContext,
  type PreTriageDictionaryOption,
  type PreTriageFormParameter,
  type PreTriageRegistrationInput
} from './pre-triage-api';
import {
  createEmptyPreTriageForm,
  createPreTriageRules,
  dictionaryOptions
} from './pre-triage-form';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
type PrintMode = 'vitals' | 'temperature' | 'wristband';

const props = defineProps<Props>();
const apiContext = computed<PreTriageApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const formRef = ref<FormInstance>();
const form = ref<PreTriageRegistrationInput>(createEmptyPreTriageForm());
const rules = createPreTriageRules(form);
const dictionaries = ref<Record<string, PreTriageDictionaryOption[]>>({});
const formParameters = ref<PreTriageFormParameter[]>([]);
const loadingDictionaries = ref(false);
const saving = ref(false);
const feverScreeningOpen = ref(false);
const errorMessage = ref('');
const dictionaryIncomplete = computed(() => {
  const arrival = dictionaryOptions(dictionaries.value, 'dyfs', 'arv_chl_cod', 'arvchlcod');
  const destination = dictionaryOptions(dictionaries.value, 'brqx', 'fzbrqx', 'cst_dsp_cod', 'cstdspcod');
  const department = dictionaryOptions(dictionaries.value, 'fenke', 'emg_fk_cod', 'emgfkcod');
  const triageLevel = dictionaryOptions(dictionaries.value, 'YJFZ_FZDJ');
  return !arrival.length || !destination.length || !department.length || !triageLevel.length;
});

function triageLevelName(code: string) {
  const selected = dictionaryOptions(dictionaries.value, 'YJFZ_FZDJ')
    .find(option => preTriageOptionValue(option) === code);
  return selected ? preTriageOptionLabel(selected) : '-';
}

// 并行请求预检页面字典和真实表单规则；规则接口失败不影响已成功加载的业务字典。
async function loadPageConfiguration() {
  loadingDictionaries.value = true;
  try {
    const [dictionaryResult, parameterResult] = await Promise.allSettled([
      getPreTriageDictionaries(apiContext.value),
      getPreTriageFormParameters(apiContext.value)
    ]);
    if (dictionaryResult.status === 'rejected') throw dictionaryResult.reason;
    dictionaries.value = dictionaryResult.value || {};
    formParameters.value = parameterResult.status === 'fulfilled' && Array.isArray(parameterResult.value)
      ? parameterResult.value
      : [];
  } catch (error) {
    dictionaries.value = {};
    formParameters.value = [];
    errorMessage.value = error instanceof Error ? error.message : '预检分诊字典请求失败';
  } finally {
    loadingDictionaries.value = false;
  }
}

// 接收业务子组件的接口错误，并统一显示在页面顶部，避免每个模块重复渲染提示条。
function setErrorMessage(message: string) {
  errorMessage.value = message;
}

// 清空本次登记并生成新的当前预检时间，各子组件会从统一表单模型自动重置状态。
function resetForm() {
  form.value = createEmptyPreTriageForm();
  feverScreeningOpen.value = false;
  errorMessage.value = '';
  formRef.value?.clearValidate();
}

// 转义打印文档中的患者文本，防止业务字段被浏览器当作 HTML 执行。
function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
  }[character] || character));
}

// 找出项目配置中第一个未填写的必填字段，0 和 false 均视为有效业务值。
function firstMissingConfiguredParameter() {
  const values = form.value as unknown as Record<string, unknown>;
  return formParameters.value.find(rule => {
    if (!rule.isRequired || !rule.isShow) return false;
    const value = rule.paramCode === 'ksfz' ? form.value.quickTriage : values[rule.paramCode];
    return value === null || value === undefined || String(value).trim() === ''
      || (Array.isArray(value) && value.length === 0);
  });
}

// 使用浏览器真实打印能力输出腕带、生命体征或体温单，不伪造打印服务成功。
function printClinicalDocument(mode: PrintMode, source = form.value) {
  const title = mode === 'wristband' ? '预检腕带' : mode === 'temperature' ? '体温记录' : '生命体征记录';
  const details = mode === 'wristband'
    ? [`姓名：${source.cstNam}`, `性别：${source.cstSexCod === '1' ? '女' : '男'}`, `就诊卡：${source.vstCad}`, `分级：${triageLevelName(source.chkLvlCod)}`]
    : mode === 'temperature'
      ? [`姓名：${source.cstNam}`, `体温：${source.tmpNbr ?? '-'} ℃`, `预检时间：${source.emgDat}`]
      : [`姓名：${source.cstNam}`, `体温：${source.tmpNbr ?? '-'} ℃`, `心率：${source.hrtRte ?? '-'} 次/分`, `呼吸：${source.breNbr ?? '-'} 次/分`, `血压：${source.sbpupNbr ?? '-'}/${source.sbpdownNbr ?? '-'} mmHg`, `血氧：${source.oxyNbr ?? '-'} %`, `预检时间：${source.emgDat}`];
  const printWindow = window.open('', '_blank', 'popup,width=560,height=720');
  if (!printWindow) {
    ElMessage.error('浏览器阻止了打印窗口，请允许弹出窗口后重试');
    return;
  }
  printWindow.document.write(`<title>${escapeHtml(title)}</title><style>body{font:14px/1.8 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:24px;color:#222}h1{font-size:20px;border-bottom:1px solid #bbb;padding-bottom:10px}p{margin:5px 0}</style><h1>${escapeHtml(title)}</h1>${details.map(item => `<p>${escapeHtml(item)}</p>`).join('')}`);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

// 校验并保存完整登记；保存成功后按按钮语义选择是否继续打印。
async function saveRegistration(printMode?: PrintMode) {
  errorMessage.value = '';
  try {
    await formRef.value?.validate();
  } catch {
    ElMessage.warning('请补全必填信息');
    return;
  }
  const missingParameter = firstMissingConfiguredParameter();
  if (missingParameter) {
    ElMessage.error(`请输入${missingParameter.info || missingParameter.paramCode}`);
    return;
  }
  if (form.value.nrsSco === null) {
    ElMessage.warning('请选择 NRS 评分');
    return;
  }
  saving.value = true;
  const snapshot = {...form.value};
  try {
    const created = await createPreTriageRegistration(apiContext.value, form.value);
    ElMessage.success(`保存成功，就诊序号 ${created.emgSeq}`);
    if (printMode) printClinicalDocument(printMode, snapshot);
    resetForm();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '预检登记保存失败';
  } finally {
    saving.value = false;
  }
}

onMounted(() => { void loadPageConfiguration(); });
</script>

<template>
  <section class="pre-triage-register" style="--emis-primary: #0c68d6">
    <ElAlert v-if="errorMessage" class="page-alert" type="error" show-icon :title="errorMessage" @close="errorMessage = ''" />
    <ElAlert v-else-if="dictionaryIncomplete && !loadingDictionaries" class="page-alert" type="warning" :closable="false" show-icon title="当前项目的到院方式、病人去向、分科或预检分诊等级字典未完整配置" />

    <ElForm ref="formRef" class="register-form" :model="form" :rules="rules" size="small" label-position="right" label-suffix="：">
      <header class="register-header">
        <PatientInformationSection v-model="form" :context="apiContext" @error="setErrorMessage" />
        <TriageScoreSection v-model="form" :dictionaries="dictionaries" />
      </header>

      <div class="register-content">
        <main class="register-main">
          <TriageOptionsSection v-model="form" :dictionaries="dictionaries" />
          <section class="clinical-form">
            <VitalSignsSection v-model="form" :form-parameters="formParameters" @request-fever-screening="feverScreeningOpen = true" />
            <PatientConditionSection v-model="form" :dictionaries="dictionaries" />
            <ClinicalAssessmentsSection v-model="form" :dictionaries="dictionaries" />
            <PreliminaryImpressionSection v-model="form" :context="apiContext" :dictionaries="dictionaries" @error="setErrorMessage" />
            <PatientDispositionSection v-model="form" :dictionaries="dictionaries" />
            <MassCasualtySection v-model="form" :context="apiContext" />
            <NrsAssessmentSection v-model="form" :dictionaries="dictionaries" />
            <OtherAssessmentsSection v-model="form" v-model:fever-open="feverScreeningOpen" :context="apiContext" :dictionaries="dictionaries" :user="user" @error="setErrorMessage" />
          </section>
        </main>
        <aside class="register-tools" aria-label="预检分诊操作区">
          <TriageSidebar v-model="form" :dictionaries="dictionaries" />
          <RegistrationActions :saving="saving" @save="saveRegistration" @print="printClinicalDocument" @reset="resetForm" />
        </aside>
      </div>
    </ElForm>
  </section>
</template>

<style scoped>
.pre-triage-register { display: flex; min-width: 900px; height: 100%; min-height: 0; flex-direction: column; overflow: hidden; color: #303133; background: #f5f7fa; font-size: 12px; }
.page-alert { flex: 0 0 auto; margin: 6px 8px 0; }
.register-form { display: flex; min-height: 0; flex: 1; flex-direction: column; overflow: hidden; }
.register-header { display: grid; min-height: 108px; flex: 0 0 auto; grid-template-columns: minmax(290px, 7fr) minmax(390px, 9fr) minmax(250px, 6fr); gap: 6px; padding: 6px 8px; border-bottom: 1px solid #dce2e9; background: #fff; }
.register-content { display: grid; min-height: 0; flex: 1; grid-template-columns: minmax(0, 1fr) 246px; align-items: stretch; gap: 6px; padding: 6px 8px 8px; overflow: hidden; }
.register-main { min-width: 0; min-height: 0; overflow: auto; overscroll-behavior: contain; border: 1px solid #dde3ea; border-radius: 4px; background: #fff; scrollbar-gutter: stable; }
.register-tools { display: flex; min-width: 0; min-height: 0; flex-direction: column; gap: 6px; overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; }
.clinical-form { padding: 6px 9px 1px; }
.clinical-form :deep(.form-section) { margin-top: 4px; padding-top: 5px; }
.clinical-form :deep(h3) { margin-bottom: 4px; }
.pre-triage-register :deep(.el-form-item) { margin-bottom: 4px; }
.pre-triage-register :deep(.el-form-item__label) { height: auto; padding: 0 5px 0 0; color: #5e6b7b; font-size: 11px; line-height: 28px; }
.pre-triage-register :deep(.el-form-item__content) { min-width: 0; }
.pre-triage-register :deep(.el-input-number), .pre-triage-register :deep(.el-date-editor.el-input), .pre-triage-register :deep(.el-select) { width: 100%; }
.pre-triage-register :deep(.el-input__wrapper), .pre-triage-register :deep(.el-select__wrapper), .pre-triage-register :deep(.el-textarea__inner) { border-radius: 3px; }
@media (max-width: 1100px) {
  .register-header { grid-template-columns: 1fr 1.35fr; }
  .register-header :deep(.score-section) { grid-column: 1 / -1; }
}
@media (max-width: 900px) {
  .pre-triage-register { min-width: 720px; }
  .register-header { grid-template-columns: 1fr; }
  .register-header :deep(.score-section) { grid-column: auto; }
  .register-content { grid-template-columns: minmax(0, 1fr) 220px; }
}
</style>
