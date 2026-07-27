<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue';
import {ElButton, ElMessage} from 'element-plus';
import DynamicFormPreviewNode from './DynamicFormPreviewNode.vue';
import {loadDynamicFormDictionaries} from './dynamic-form-dictionary-api';
import {
  cloneValue,
  flattenFormFields,
  type DynamicFormDefinition,
  type DynamicFormField,
  type DynamicFormOption,
  type DynamicFormTableRow,
  type DynamicFormValue,
  type DynamicFormValues
} from './dynamic-form-types';

const props = defineProps<{
  form: DynamicFormDefinition;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  interactive?: boolean;
  initialValues?: DynamicFormValues;
}>();

const emit = defineEmits<{
  submit: [values: DynamicFormValues];
  reset: [values: DynamicFormValues];
}>();

const values = reactive<DynamicFormValues>({});
const errors = reactive<Record<string, string>>({});
const dictionaryOptions = reactive<Record<string, DynamicFormOption[]>>({});
const dictionaryErrors = reactive<Record<string, string>>({});
const dictionaryLoadingCodes = ref<Set<string>>(new Set());
const structuralTypes = new Set(['section', 'divider', 'layout']);
let dictionaryRequestId = 0;

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${props.form.settings.columns}, minmax(0, 1fr))`
}));

const dictionaryCodes = computed(() => [...new Set(
  flattenFormFields(props.form.fields)
    .filter(field => ['select', 'radio', 'checkbox', 'switch'].includes(field.type) && field.optionSource.type === 'dictionary')
    .map(field => field.optionSource.dictionaryCode.trim())
    .filter(Boolean)
)]);

watch(
  () => [props.form.id, props.form.fields, props.form.draftVersion, props.initialValues],
  reset,
  {deep: true, immediate: true}
);

watch(
  () => [props.projectId, props.apiBaseUrl, props.accessToken, dictionaryCodes.value.join(',')],
  loadDictionaries,
  {immediate: true}
);

async function loadDictionaries() {
  const requestId = ++dictionaryRequestId;
  const codes = dictionaryCodes.value;
  dictionaryLoadingCodes.value = new Set(codes);
  for (const key of Object.keys(dictionaryErrors)) delete dictionaryErrors[key];
  if (!codes.length) return;
  try {
    const loaded = await loadDynamicFormDictionaries({
      apiBaseUrl: props.apiBaseUrl,
      projectId: props.projectId,
      accessToken: props.accessToken
    }, codes);
    if (requestId !== dictionaryRequestId) return;
    Object.assign(dictionaryOptions, loaded);
    normalizeDictionarySwitchValues();
  } catch (error) {
    if (requestId !== dictionaryRequestId) return;
    const message = error instanceof Error ? error.message : '字典加载失败';
    for (const code of codes) dictionaryErrors[code] = message;
  } finally {
    if (requestId === dictionaryRequestId) dictionaryLoadingCodes.value = new Set();
  }
}

function normalizeDictionarySwitchValues() {
  for (const field of flattenFormFields(props.form.fields)) {
    if (field.type !== 'switch' || field.optionSource.type !== 'dictionary') continue;
    const options = dictionaryOptions[field.optionSource.dictionaryCode.trim()] || [];
    if (!options.length) continue;
    const current = String(values[field.key] ?? '');
    if (!options.some(option => option.value === current)) values[field.key] = options[0]!.value;
  }
}

function reset() {
  for (const key of Object.keys(values)) delete values[key];
  for (const key of Object.keys(errors)) delete errors[key];
  for (const field of flattenFormFields(props.form.fields)) {
    if (structuralTypes.has(field.type)) continue;
    const hasInitialValue = Object.prototype.hasOwnProperty.call(props.initialValues || {}, field.key);
    values[field.key] = initialValue(field, hasInitialValue ? props.initialValues![field.key]! : field.defaultValue);
  }
  emit('reset', cloneValues());
}

function cloneDefault(value: DynamicFormValue): DynamicFormValue {
  return cloneValue(value);
}

function initialValue(field: DynamicFormField, value: DynamicFormValue): DynamicFormValue {
  const cloned = cloneDefault(value);
  if (field.type !== 'table' || !field.table || !Array.isArray(cloned)) return cloned;
  const rows = cloned.filter(item => item && typeof item === 'object' && !Array.isArray(item)) as DynamicFormTableRow[];
  while (rows.length < field.table.minRows) {
    rows.push(Object.fromEntries(field.table.columns.map(column => [column.key, column.type === 'number' ? null : ''])));
  }
  return rows;
}

function cloneValues(): DynamicFormValues {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, cloneDefault(value)]));
}

function isVisible(field: DynamicFormField) {
  const condition = field.visibility;
  if (!condition.enabled || !condition.fieldKey) return true;
  const source = values[condition.fieldKey];
  const text = Array.isArray(source) ? source.join(',') : String(source ?? '');
  if (condition.operator === 'equals') return text === condition.value;
  if (condition.operator === 'not-equals') return text !== condition.value;
  if (condition.operator === 'contains') return text.includes(condition.value);
  if (condition.operator === 'not-empty') return text.length > 0;
  return text.length === 0;
}

function setValue(field: DynamicFormField, value: DynamicFormValue, event: 'input' | 'change') {
  values[field.key] = value;
  delete errors[field.key];
  runEventActions(field, event);
}

function runEventActions(field: DynamicFormField, event: 'input' | 'change' | 'focus' | 'blur') {
  if (!props.interactive) return;
  for (const action of field.events.filter(item => item.event === event)) {
    if (action.actionType === 'toast') ElMessage.info(action.value || `${field.label}已更新`);
    if (action.actionType === 'refresh-form') reset();
    if (action.actionType === 'emit-event') ElMessage.success(`已触发事件：${action.value || `${field.key}:change`}`);
    if (action.actionType === 'call-api') ElMessage.info(`预览模式不发送请求：${action.value || '未配置接口地址'}`);
  }
}

function validateField(field: DynamicFormField) {
  if (structuralTypes.has(field.type) || !isVisible(field)) return '';
  const value = values[field.key];
  const empty = value === null || value === '' || (Array.isArray(value) && value.length === 0);
  if (field.required && empty) return field.validation.message || `${field.label}为必填项`;
  if (empty) return '';
  if (field.type === 'table' && field.table && Array.isArray(value)) {
    const rows = value.filter(item => item && typeof item === 'object' && !Array.isArray(item));
    if (rows.length < field.table.minRows) return `${field.label}至少需要 ${field.table.minRows} 行`;
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
      const row = rows[rowIndex] as Record<string, unknown>;
      const missing = field.table.columns.find(column => column.required && (row[column.key] === '' || row[column.key] === null || row[column.key] === undefined));
      if (missing) return `${field.label}第 ${rowIndex + 1} 行的“${missing.label}”为必填项`;
    }
  }
  const text = Array.isArray(value) ? value.join(',') : String(value);
  if (field.validation.minLength !== undefined && text.length < field.validation.minLength) {
    return field.validation.message || `至少输入 ${field.validation.minLength} 个字符`;
  }
  if (field.validation.maxLength !== undefined && text.length > field.validation.maxLength) {
    return field.validation.message || `最多输入 ${field.validation.maxLength} 个字符`;
  }
  if (field.type === 'number' && typeof value === 'number') {
    if (field.validation.min !== undefined && value < field.validation.min) return `不能小于 ${field.validation.min}`;
    if (field.validation.max !== undefined && value > field.validation.max) return `不能大于 ${field.validation.max}`;
  }
  if (field.validation.pattern) {
    try {
      if (!new RegExp(field.validation.pattern).test(text)) return field.validation.message || '输入格式不正确';
    } catch {
      return '校验正则表达式无效';
    }
  }
  return '';
}

function submit() {
  let valid = true;
  for (const field of flattenFormFields(props.form.fields)) {
    const error = validateField(field);
    if (error) {
      errors[field.key] = error;
      valid = false;
    } else delete errors[field.key];
  }
  if (!valid) {
    ElMessage.warning('请检查表单中的必填项和校验规则');
    return;
  }
  ElMessage.success('表单校验通过');
  emit('submit', cloneValues());
}
</script>

<template>
  <div class="runtime-form-preview" :class="`is-${form.settings.size}`">
    <div v-if="!form.fields.length" class="preview-empty">
      <strong>表单中还没有控件</strong>
      <span>从左侧控件库添加字段后，可在这里实时预览。</span>
    </div>
    <div v-else class="preview-grid" :style="gridStyle">
      <DynamicFormPreviewNode
        v-for="field in form.fields"
        :key="field.id"
        :field="field"
        :settings="form.settings"
        :values="values"
        :errors="errors"
        :dictionary-options="dictionaryOptions"
        :dictionary-errors="dictionaryErrors"
        :dictionary-loading-codes="dictionaryLoadingCodes"
        :form-columns="form.settings.columns"
        :interactive="interactive"
        :project-id="projectId"
        :api-base-url="apiBaseUrl"
        :access-token="accessToken"
        @update="setValue"
        @action="runEventActions"
      />
    </div>
    <footer v-if="form.fields.length && interactive" class="preview-actions">
      <ElButton v-if="form.settings.showReset" @click="reset">{{ form.settings.resetText }}</ElButton>
      <ElButton type="primary" @click="submit">{{ form.settings.submitText }}</ElButton>
    </footer>
  </div>
</template>

<style scoped>
.runtime-form-preview { min-width: 0; color: #263244; }
.preview-grid { display: grid; gap: 16px; align-items: start; }
.preview-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 22px; padding-top: 14px; border-top: 1px solid #e5eaf0; }
.preview-empty { display: grid; min-height: 220px; place-content: center; justify-items: center; gap: 6px; color: #687586; text-align: center; }
.preview-empty strong { color: #536171; font-size: 14px; }
.preview-empty span { font-size: 12px; }

@media (max-width: 720px) {
  .preview-grid { grid-template-columns: minmax(0, 1fr) !important; }
}
</style>
