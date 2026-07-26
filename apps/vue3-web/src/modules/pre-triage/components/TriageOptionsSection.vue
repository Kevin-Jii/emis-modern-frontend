<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {FormRadio} from '@emis/ui-vue';
import {ElCheckbox} from 'element-plus';
import {
  preTriageOptionLabel,
  preTriageOptionValue,
  type PreTriageDictionaryOption,
  type PreTriageRegistrationInput
} from '../pre-triage-api';
import {applyQuickTriageSelection, dictionaryOptions} from '../pre-triage-form';

const props = defineProps<{dictionaries: Record<string, PreTriageDictionaryOption[]>}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const arrivalState = ref<Record<string, unknown>>({arvChlCod: '1'});
const quickTriageOptions = computed(() => dictionaryOptions(props.dictionaries, 'ksfz'));
const arrivalOptions = computed(() => dictionaryOptions(props.dictionaries, 'dyfs', 'arv_chl_cod', 'arvchlcod'));

// 患者回填或清空时同步到院方式 Web Component 的内部显示状态。
watch(() => form.value.arvChlCod, value => {
  arrivalState.value = {arvChlCod: value};
}, {immediate: true});

// 快速分诊使用方形勾选框呈现，但业务语义为单选；勾选新项会替换旧项，再次点击可取消。
function updateFastTriage(code: string, checked: unknown) {
  applyQuickTriageSelection(form.value, checked ? [code] : []);
}

// 处理到院方式回写，兼容旧项目字典中的驼峰字段 arvChlCod。
function updateArrival(value: Record<string, unknown>) {
  form.value.arvChlCod = String(value.arvChlCod || '');
}
</script>

<template>
  <section class="option-row">
    <strong>快速分诊</strong>
    <div class="quick-triage-options" aria-label="快速分诊单选项">
      <ElCheckbox
        v-for="option in quickTriageOptions"
        :key="preTriageOptionValue(option)"
        :model-value="form.quickTriage[0] === preTriageOptionValue(option)"
        @change="updateFastTriage(preTriageOptionValue(option), $event)"
      >
        {{ preTriageOptionLabel(option) }}
      </ElCheckbox>
    </div>
    <span v-if="!quickTriageOptions.length" class="empty-reference">当前项目未配置快速分诊字典</span>
  </section>
  <section class="option-row">
    <strong>到院方式<i>*</i></strong>
    <FormRadio :single-data="arrivalState" :radio-data="{name: '到院方式', key: 'arvChlCod', options: arrivalOptions}" @update:single-data="updateArrival" />
    <span v-if="!arrivalOptions.length" class="empty-reference">当前项目未配置到院方式字典</span>
  </section>
</template>

<style scoped>
.option-row { display: grid; min-height: 34px; grid-template-columns: 78px minmax(0, 1fr) auto; align-items: center; gap: 6px; padding: 3px 10px; border-bottom: 1px solid #edf0f3; }
.option-row > strong { color: #465568; }
.option-row i { color: #f56c6c; font-style: normal; }
.quick-triage-options { display: flex; min-width: 0; align-items: center; flex-wrap: wrap; gap: 0 16px; }
.quick-triage-options :deep(.el-checkbox) { height: 26px; margin-right: 0; }
.quick-triage-options :deep(.el-checkbox__label) { padding-left: 5px; font-size: 11px; }
.empty-reference { color: #a46b22; font-size: 11px; }
:deep(emis-form-radio) { --emis-primary: #0c68d6; }
</style>
