<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {FormCheckbox, FormRadio} from '@emis/ui-vue';
import type {PreTriageDictionaryOption, PreTriageRegistrationInput} from '../pre-triage-api';
import {applyQuickTriageSelection, dictionaryOptions} from '../pre-triage-form';

const props = defineProps<{dictionaries: Record<string, PreTriageDictionaryOption[]>}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const fastTriageState = ref<Record<string, unknown>>({ksfz: ''});
const arrivalState = ref<Record<string, unknown>>({arvChlCod: '1'});
const quickTriageOptions = computed(() => dictionaryOptions(props.dictionaries, 'ksfz'));
const arrivalOptions = computed(() => dictionaryOptions(props.dictionaries, 'dyfs', 'arv_chl_cod', 'arvchlcod'));

// 患者回填或清空时同步快速分诊 Web Component 的内部显示状态。
watch(() => form.value.quickTriage, value => {
  fastTriageState.value = {ksfz: value.join(',')};
}, {deep: true, immediate: true});

// 患者回填或清空时同步到院方式 Web Component 的内部显示状态。
watch(() => form.value.arvChlCod, value => {
  arrivalState.value = {arvChlCod: value};
}, {immediate: true});

// 处理快速分诊回写，并保留犬伤、发热自动联动初步印象的旧逻辑。
function updateFastTriage(value: Record<string, unknown>) {
  const selected = String(value.ksfz || '').split(',').filter(Boolean);
  applyQuickTriageSelection(form.value, selected);
}

// 处理到院方式回写，兼容旧项目字典中的驼峰字段 arvChlCod。
function updateArrival(value: Record<string, unknown>) {
  form.value.arvChlCod = String(value.arvChlCod || '');
}
</script>

<template>
  <section class="option-row">
    <strong>快速分诊</strong>
    <FormCheckbox :multi-data="fastTriageState" :box-data="{name: '快速分诊', key: 'ksfz', options: quickTriageOptions}" @update:multi-data="updateFastTriage" />
    <span v-if="!quickTriageOptions.length" class="empty-reference">当前项目未配置快速分诊字典</span>
  </section>
  <section class="option-row">
    <strong>到院方式<i>*</i></strong>
    <FormRadio :single-data="arrivalState" :radio-data="{name: '到院方式', key: 'arvChlCod', options: arrivalOptions}" @update:single-data="updateArrival" />
    <span v-if="!arrivalOptions.length" class="empty-reference">当前项目未配置到院方式字典</span>
  </section>
</template>

<style scoped>
.option-row { display: grid; min-height: 43px; grid-template-columns: 92px minmax(0, 1fr) auto; align-items: center; gap: 8px; padding: 5px 12px; border-bottom: 1px solid #edf0f3; }
.option-row > strong { color: #465568; }
.option-row i { color: #f56c6c; font-style: normal; }
.empty-reference { color: #a46b22; font-size: 11px; }
:deep(emis-form-checkbox), :deep(emis-form-radio) { --emis-primary: #0c68d6; }
</style>
