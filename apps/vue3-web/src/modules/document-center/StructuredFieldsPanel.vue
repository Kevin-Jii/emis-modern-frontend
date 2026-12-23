<script setup lang="ts">
import {computed} from 'vue';
import {ElCheckbox, ElCheckboxGroup, ElDatePicker, ElInput, ElInputNumber, ElOption, ElRadio, ElRadioGroup, ElSelect, ElSwitch} from 'element-plus';
import {sectionsOf, type DocumentFieldDef, type DocumentFieldOption, type FieldValues} from './document-schema';

const props = withDefaults(defineProps<{
  fields: DocumentFieldDef[];
  sections?: Array<{key?: string; label?: string; title?: string}>;
  modelValue: FieldValues;
  optionSources?: Record<string, DocumentFieldOption[]>;
  readonly?: boolean;
}>(), {sections: () => [], optionSources: () => ({}), readonly: false});
const emit = defineEmits<{'update:modelValue': [value: FieldValues]; change: [key: string]}>();

const grouped = computed(() => sectionsOf(props.fields, props.sections));

function optionsOf(field: DocumentFieldDef): DocumentFieldOption[] {
  if (field.options?.length) return field.options;
  return props.optionSources[field.key]
    || (field.dictionaryType ? props.optionSources[field.dictionaryType] : undefined)
    || (field.knowledge?.nodeCode ? props.optionSources[field.knowledge.nodeCode] : undefined)
    || [];
}
function update(field: DocumentFieldDef, value: unknown) {
  emit('update:modelValue', {...props.modelValue, [field.key]: value});
  emit('change', field.key);
}
function textValue(field: DocumentFieldDef) {
  const value = props.modelValue[field.key];
  return value === undefined || value === null ? '' : String(value);
}
function listValue(field: DocumentFieldDef): string[] {
  const value = props.modelValue[field.key];
  return Array.isArray(value) ? value.map(String) : [];
}
</script>

<template>
  <div v-if="fields.length" class="structured-fields">
    <section v-for="section in grouped" :key="section.key" class="structured-section">
      <h3>{{ section.label }}</h3>
      <label v-for="field in section.fields" :key="field.key" class="structured-field" :data-field-key="field.key">
        <span>{{ field.label }}<em v-if="field.required" class="required-mark">*</em></span>
        <ElInput
          v-if="field.type === 'text'"
          :model-value="textValue(field)"
          :placeholder="field.placeholder || `请填写${field.label}`"
          :disabled="readonly || field.readonly"
          clearable
          @update:model-value="update(field, $event)"
        />
        <ElInput
          v-else-if="field.type === 'textarea'"
          :model-value="textValue(field)"
          type="textarea"
          :rows="3"
          :placeholder="field.placeholder || `请填写${field.label}`"
          :disabled="readonly || field.readonly"
          @update:model-value="update(field, $event)"
        />
        <ElInputNumber
          v-else-if="field.type === 'number'"
          :model-value="modelValue[field.key] === undefined || modelValue[field.key] === '' ? undefined : Number(modelValue[field.key])"
          :disabled="readonly || field.readonly"
          controls-position="right"
          @update:model-value="update(field, $event ?? '')"
        />
        <ElDatePicker
          v-else-if="field.type === 'date' || field.type === 'datetime'"
          :model-value="textValue(field) || undefined"
          :type="field.type === 'date' ? 'date' : 'datetime'"
          :value-format="field.type === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm:ss'"
          :disabled="readonly || field.readonly"
          :placeholder="field.placeholder || `选择${field.label}`"
          @update:model-value="update(field, $event || '')"
        />
        <ElSelect
          v-else-if="field.type === 'select'"
          :model-value="textValue(field) || undefined"
          :disabled="readonly || field.readonly"
          clearable
          filterable
          :placeholder="field.placeholder || `选择${field.label}`"
          @update:model-value="update(field, $event ?? '')"
        >
          <ElOption v-for="option in optionsOf(field)" :key="option.value" :label="option.label" :value="option.value" />
        </ElSelect>
        <ElRadioGroup
          v-else-if="field.type === 'radio'"
          :model-value="textValue(field)"
          :disabled="readonly || field.readonly"
          @update:model-value="update(field, $event)"
        >
          <ElRadio v-for="option in optionsOf(field)" :key="option.value" :value="option.value">{{ option.label }}</ElRadio>
        </ElRadioGroup>
        <ElCheckboxGroup
          v-else-if="field.type === 'checkbox'"
          :model-value="listValue(field)"
          :disabled="readonly || field.readonly"
          @update:model-value="update(field, $event)"
        >
          <ElCheckbox v-for="option in optionsOf(field)" :key="option.value" :value="option.value">{{ option.label }}</ElCheckbox>
        </ElCheckboxGroup>
        <ElSwitch
          v-else-if="field.type === 'boolean'"
          :model-value="Boolean(modelValue[field.key])"
          :disabled="readonly || field.readonly"
          active-text="是"
          inactive-text="否"
          @update:model-value="update(field, $event)"
        />
      </label>
    </section>
  </div>
</template>

<style scoped>
.structured-fields { display: grid; gap: 14px; }
.structured-section h3 { margin: 0 0 8px; color: var(--emr-text); font-size: 13px; }
.structured-field { display: grid; gap: 6px; margin-bottom: 10px; color: var(--emr-muted); font-size: 12px; }
.structured-field :deep(.el-input-number), .structured-field :deep(.el-date-editor), .structured-field :deep(.el-select) { width: 100%; }
.required-mark { margin-left: 2px; color: var(--emr-danger); font-style: normal; }
</style>
