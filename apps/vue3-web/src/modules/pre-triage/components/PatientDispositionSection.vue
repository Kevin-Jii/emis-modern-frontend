<script setup lang="ts">
import {computed, watch} from 'vue';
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
const destinationOptions = computed(() => dictionaryOptions(props.dictionaries, 'brqx', 'fzbrqx', 'cst_dsp_cod', 'cstdspcod'));
const departmentOptions = computed(() => dictionaryOptions(props.dictionaries, 'fenke', 'emg_fk_cod', 'emgfkcod'));
const observationBedOptions = computed(() => dictionaryOptions(props.dictionaries, 'lgcw'));
const rescueBedOptions = computed(() => dictionaryOptions(props.dictionaries, 'lqcw'));
const resuscitationBedOptions = computed(() => dictionaryOptions(props.dictionaries, 'fscw'));
const feverObservationBedOptions = computed(() => dictionaryOptions(props.dictionaries, 'frlgcw'));

// 病人去向变化时只保留对应床位，避免保存已经失效的床位关联。
watch(() => form.value.cstDspCod, destination => {
  if (destination !== '11') form.value.bedLgs = '';
  if (destination !== '6') form.value.emgBed = '';
  if (destination !== '1') form.value.fssBed = '';
  if (destination !== '19') form.value.frlgBed = '';
});
</script>

<template>
  <section class="form-grid bottom-grid">
    <ElFormItem label="病人去向" prop="cstDspCod"><ElSelect v-model="form.cstDspCod" filterable><ElOption v-for="option in destinationOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
    <ElFormItem label="分科" prop="emgFkCod"><ElSelect v-model="form.emgFkCod" filterable><ElOption v-for="option in departmentOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
    <ElFormItem v-if="form.cstDspCod === '11'" label="留观床位"><ElSelect v-model="form.bedLgs" filterable clearable><ElOption v-for="option in observationBedOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
    <ElFormItem v-else-if="form.cstDspCod === '6'" label="抢救床位"><ElSelect v-model="form.emgBed" filterable clearable><ElOption v-for="option in rescueBedOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
    <ElFormItem v-else-if="form.cstDspCod === '1'" label="复苏床位"><ElSelect v-model="form.fssBed" filterable clearable><ElOption v-for="option in resuscitationBedOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
    <ElFormItem v-else-if="form.cstDspCod === '19'" label="发热留观床位"><ElSelect v-model="form.frlgBed" filterable clearable><ElOption v-for="option in feverObservationBedOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
    <ElFormItem class="remark-field" label="备注"><ElInput v-model="form.emgRemark" maxlength="1000" /></ElFormItem>
  </section>
</template>

<style scoped>
.form-grid { display: grid; grid-template-columns: repeat(4, minmax(150px, 220px)); justify-content: start; gap: 0 8px; }
.remark-field { grid-column: span 2; }
:deep(.el-select) { width: 100%; }
@media (max-width: 1050px) {
  .form-grid { grid-template-columns: repeat(2, minmax(160px, 220px)); }
  .remark-field { grid-column: 1 / -1; }
}
</style>
