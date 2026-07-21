<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import type {AuthUser} from '@emis/shared-store';
import {
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElFormItem,
  ElInput,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect,
  ElTag
} from 'element-plus';
import FallRiskDrawer from '../drawer/FallRiskDrawer.vue';
import FeverScreeningDrawer from '../drawer/FeverScreeningDrawer.vue';
import {
  preTriageOptionLabel,
  preTriageOptionValue,
  searchPreTriageUsers,
  type PreTriageApiContext,
  type PreTriageDictionaryOption,
  type PreTriageRegistrationInput,
  type PreTriageUserOption
} from '../pre-triage-api';
import {applyQuickTriageSelection, dictionaryOptions} from '../pre-triage-form';

const props = defineProps<{
  context: PreTriageApiContext;
  dictionaries: Record<string, PreTriageDictionaryOption[]>;
  user?: AuthUser | null;
}>();
const emit = defineEmits<{error: [message: string]}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const feverOpen = defineModel<boolean>('feverOpen', {default: false});
const fallRiskOpen = ref(false);
const doctorLoading = ref(false);
const doctorOptions = ref<PreTriageUserOption[]>([]);
const allergyDrugSelection = ref<string[]>([]);
const abnormalItemSelection = ref<string[]>([]);
const pastHistorySelection = ref<string[]>([]);
const allergyDrugOptions = computed(() => dictionaryOptions(props.dictionaries, 'gmyw'));
const menstruationOptions = computed(() => dictionaryOptions(props.dictionaries, 'nxyjs'));
const greenChannelReasonOptions = computed(() => dictionaryOptions(props.dictionaries, 'lstdyy'));
const abnormalItemOptions = computed(() => dictionaryOptions(props.dictionaries, 'ycx'));
const pastHistoryOptions = computed(() => dictionaryOptions(props.dictionaries, 'jws'));
const isFemale = computed(() => form.value.cstSexCod === '1');
const hasAllergySource = computed(() => form.value.algHon === '3');
const hasBedDestination = computed(() => ['1', '6', '11', '19'].includes(form.value.cstDspCod));
const fallRiskText = computed(() => {
  if (form.value.zcddexpfSco === null || form.value.zcddexpfSco === 0) return '未评估';
  return form.value.zcddexpfSco > 3 ? '高危' : '非高危';
});

// 调用真实项目人员目录远程检索负责医生，不返回固定人员。
async function searchDoctors(condition: string) {
  if (!condition.trim()) {
    doctorOptions.value = [];
    return;
  }
  doctorLoading.value = true;
  try {
    doctorOptions.value = await searchPreTriageUsers(props.context, condition);
  } catch (error) {
    emit('error', error instanceof Error ? error.message : '负责医生检索失败');
  } finally {
    doctorLoading.value = false;
  }
}

// 选择负责医生后同时保存工号和姓名，供患者列表及登记修改页显示。
function selectDoctor(employeeNo: string) {
  const selected = doctorOptions.value.find(option => option.employeeNo === employeeNo);
  form.value.ysxm = selected?.realName || selected?.userName || '';
}

// 过敏源多选变化时同步旧版逗号编码和显示名称字段。
function handleAllergyDrugs(values: Array<string | number | boolean>) {
  allergyDrugSelection.value = values.map(String);
  form.value.algTypCod = allergyDrugSelection.value.join(',');
  form.value.algTypeName = allergyDrugSelection.value.map(code => {
    const option = allergyDrugOptions.value.find(item => preTriageOptionValue(item) === code);
    return option ? preTriageOptionLabel(option) : code;
  }).join(',');
}

// 异常项多选变化时同步旧版逗号分隔字段，供登记详情和打印继续读取。
function handleAbnormalItems(values: Array<string | number | boolean>) {
  abnormalItemSelection.value = values.map(String);
  form.value.refusedSurvey = abnormalItemSelection.value.join(',');
}

// 既往史多选变化时同步旧版逗号分隔字段，保持回填和保存契约不变。
function handlePastHistory(values: Array<string | number | boolean>) {
  pastHistorySelection.value = values.map(String);
  form.value.pastHisCod = pastHistorySelection.value.join(',');
}

// 回写高危跌倒评估结果，并保留分值用于主页面风险提示和保存。
function confirmFallRisk(patch: Record<string, unknown>) {
  Object.assign(form.value, patch);
}

// 回写发热及传染病预检字段，并确保发热快速分诊同步保存。
function confirmFeverScreening(patch: Partial<PreTriageRegistrationInput>) {
  Object.assign(form.value, patch);
  const selected = new Set(form.value.quickTriage);
  selected.add('10');
  applyQuickTriageSelection(form.value, [...selected]);
}

// 患者回填和清空时同步过敏源、异常项及既往史多选状态。
watch(() => form.value.algTypCod, value => { allergyDrugSelection.value = value.split(',').filter(Boolean); }, {immediate: true});
watch(() => form.value.refusedSurvey, value => { abnormalItemSelection.value = value.split(',').filter(Boolean); }, {immediate: true});
watch(() => form.value.pastHisCod, value => { pastHistorySelection.value = value.split(',').filter(Boolean); }, {immediate: true});

// 患者回填时补充当前负责医生选项，使远程下拉能显示已保存的姓名。
watch([() => form.value.jzys, () => form.value.ysxm], ([employeeNo, name]) => {
  if (!employeeNo) {
    doctorOptions.value = [];
    return;
  }
  if (doctorOptions.value.some(option => option.employeeNo === employeeNo)) return;
  doctorOptions.value = [{
    userId: 0,
    employeeNo,
    userName: name,
    realName: name,
    departmentId: 0,
    departmentName: ''
  }];
}, {immediate: true});

// 性别切换为非女性时清空月经史，避免上一位患者信息残留。
watch(() => form.value.cstSexCod, sexCode => {
  if (sexCode !== '1') form.value.mnsSitCod = '';
});

// 关闭绿色通道时同步清空原因，保持开关和原因字段一致。
watch(() => form.value.grnChl, enabled => {
  if (!enabled) form.value.grnChlRsn = '';
});
</script>

<template>
  <section class="form-section other-assessments">
    <h3>其他评估</h3>
    <div class="form-grid assessment-grid">
      <ElFormItem label="跌倒评估"><div class="inline-action"><ElTag :type="fallRiskText === '高危' ? 'danger' : fallRiskText === '非高危' ? 'success' : 'info'">{{ fallRiskText }}</ElTag><ElButton type="warning" plain @click="fallRiskOpen = true">高危跌倒</ElButton></div></ElFormItem>
      <ElFormItem label="发热筛查"><ElButton type="warning" plain @click="feverOpen = true">发热及传染病预检</ElButton></ElFormItem>
      <ElFormItem label="特殊人群"><ElRadioGroup v-model="form.isFetation"><ElRadio value="1">是</ElRadio><ElRadio value="2">否</ElRadio></ElRadioGroup></ElFormItem>
      <ElFormItem label="负责医生"><ElSelect v-model="form.jzys" filterable remote reserve-keyword clearable :loading="doctorLoading" :remote-method="searchDoctors" placeholder="输入姓名或工号" @change="selectDoctor"><ElOption v-for="doctor in doctorOptions" :key="doctor.employeeNo" :label="doctor.realName || doctor.userName" :value="doctor.employeeNo"><span>{{ doctor.realName || doctor.userName }}</span><small>{{ doctor.departmentName }}</small></ElOption></ElSelect></ElFormItem>
      <ElFormItem v-if="form.grnChl" label="绿色通道原因" prop="grnChlRsn"><ElSelect v-model="form.grnChlRsn"><ElOption v-for="option in greenChannelReasonOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
      <ElFormItem v-if="isFemale" label="女性月经史" prop="mnsSitCod" class="wide-field"><ElRadioGroup v-model="form.mnsSitCod"><ElRadio v-for="option in menstruationOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElRadio></ElRadioGroup></ElFormItem>
      <ElFormItem v-if="hasAllergySource" label="过敏源" class="wide-field"><ElCheckboxGroup :model-value="allergyDrugSelection" @change="handleAllergyDrugs"><ElCheckbox v-for="option in allergyDrugOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup></ElFormItem>
      <ElFormItem v-if="hasBedDestination" label="异常项" class="wide-field"><ElCheckboxGroup :model-value="abnormalItemSelection" @change="handleAbnormalItems"><ElCheckbox v-for="option in abnormalItemOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup></ElFormItem>
      <ElFormItem v-if="hasBedDestination" label="既往史" class="wide-field"><ElCheckboxGroup :model-value="pastHistorySelection" @change="handlePastHistory"><ElCheckbox v-for="option in pastHistoryOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup></ElFormItem>
      <ElFormItem v-if="form.hisYsZd" label="医生诊断" class="wide-field"><ElInput v-model="form.hisYsZd" readonly /></ElFormItem>
    </div>

    <FallRiskDrawer v-model="fallRiskOpen" :data="form" @confirm="confirmFallRisk" />
    <FeverScreeningDrawer v-model="feverOpen" :data="form" :dictionaries="dictionaries" :user="user" @confirm="confirmFeverScreening" />
  </section>
</template>

<style scoped>
.form-section { margin-top: 7px; padding-top: 8px; border-top: 1px dashed #dfe5ec; }
h3 { margin: 0; padding-left: 7px; border-left: 3px solid #0c68d6; color: #405167; font-size: 12px; line-height: 16px; }
.form-grid { display: grid; grid-template-columns: repeat(4, minmax(150px, 1fr)); gap: 0 8px; }
.assessment-grid { margin-top: 8px; }
.wide-field { grid-column: 1 / -1; }
.inline-action { display: flex; min-width: 0; align-items: center; gap: 6px; }
.inline-action :deep(.el-button) { margin-left: 0; }
.assessment-grid :deep(.el-checkbox-group) { display: flex; min-height: 28px; align-items: center; flex-wrap: wrap; gap: 1px 15px; }
.assessment-grid :deep(.el-checkbox), .assessment-grid :deep(.el-radio) { height: 26px; margin-right: 0; }
.assessment-grid :deep(.el-checkbox__label), .assessment-grid :deep(.el-radio__label) { padding-left: 5px; font-size: 11px; }
.assessment-grid :deep(.el-select-dropdown__item small) { float: right; margin-left: 12px; color: #909399; }
:deep(.el-select) { width: 100%; }
@media (max-width: 1250px) { .form-grid { grid-template-columns: repeat(2, minmax(160px, 1fr)); } }
</style>
