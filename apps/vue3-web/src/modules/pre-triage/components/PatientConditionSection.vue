<script setup lang="ts">
import {computed} from 'vue';
import {ElFormItem, ElInput, ElOption, ElSelect} from 'element-plus';
import {
  preTriageOptionLabel,
  preTriageOptionValue,
  type PreTriageDictionaryOption,
  type PreTriageRegistrationInput
} from '../pre-triage-api';
import {dictionaryOptions} from '../pre-triage-form';

const props = defineProps<{dictionaries: Record<string, PreTriageDictionaryOption[]>}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const defaultAllergyOptions: PreTriageDictionaryOption[] = [
  {infocode: '1', info: '无'},
  {infocode: '2', info: '不详'},
  {infocode: '3', info: '有'}
];
const awarenessOptions = computed(() => dictionaryOptions(props.dictionaries, 'qxcd', 'sen_rct_cod', 'senrctcod'));
const consciousnessOptions = computed(() => dictionaryOptions(props.dictionaries, 'yszt', 'sen_stu_cod', 'senstucod'));
const allergyHistoryOptions = computed(() => {
  const configured = dictionaryOptions(props.dictionaries, 'alg_hon', 'gms');
  return configured.length ? configured : defaultAllergyOptions;
});

// 清醒程度为“清楚”时自动回填意识清醒和满分 GCS 分项，保持旧页面联动。
function handleAwarenessChange(value: string) {
  if (value !== '0') return;
  Object.assign(form.value, {senStuCod: '0', eyeRctCod: '4', lanRctCod: '5', actRctCod: '6'});
}

// 过敏史变化时同步显示名称，非“有”状态会清除既有过敏源。
function handleAllergyHistory(value: string) {
  const selected = allergyHistoryOptions.value.find(option => preTriageOptionValue(option) === value);
  form.value.algHonName = selected ? preTriageOptionLabel(selected) : '';
  if (value === '3') return;
  form.value.algTypCod = '';
  form.value.algTypeName = '';
}
</script>

<template>
  <section class="patient-condition-section">
    <div class="form-grid">
      <ElFormItem label="清醒程度"><ElSelect v-model="form.senRctCod" @change="handleAwarenessChange"><ElOption v-for="option in awarenessOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
      <ElFormItem label="意识状态"><ElSelect v-model="form.senStuCod"><ElOption v-for="option in consciousnessOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
      <ElFormItem label="过敏史" prop="algHon"><ElSelect v-model="form.algHon" @change="handleAllergyHistory"><ElOption v-for="option in allergyHistoryOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
      <ElFormItem label="主诉"><ElInput v-model="form.chiefComplaint" maxlength="1000" /></ElFormItem>
    </div>
  </section>
</template>

<style scoped>
.form-grid { display: grid; grid-template-columns: repeat(4, minmax(150px, 220px)); justify-content: start; gap: 0 8px; }
:deep(.el-select) { width: 100%; }
@media (max-width: 1050px) { .form-grid { grid-template-columns: repeat(2, minmax(160px, 220px)); } }
</style>
