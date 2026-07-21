<script setup lang="ts">
import {ref, watch} from 'vue';
import {
  ElCheckbox,
  ElCheckboxGroup,
  ElCollapse,
  ElCollapseItem,
  ElDatePicker,
  ElAlert,
  ElInput,
  ElInputNumber,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect,
  ElSlider
} from 'element-plus';
import type {AssessmentDefinition, AssessmentField, AssessmentValue, AssessmentValues} from './assessment-types';

const props = defineProps<{
  definition: AssessmentDefinition;
  modelValue: AssessmentValues;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: AssessmentValues];
}>();

const openSections = ref<string[]>(initialSections());

watch(() => props.definition.kind, () => {
  openSections.value = initialSections();
});

function initialSections() {
  if (props.definition.sections.length <= 3) return props.definition.sections.map((section) => section.key);
  return props.definition.sections.slice(0, 2).map((section) => section.key);
}

function valueOf(field: AssessmentField) {
  return props.modelValue[field.key];
}

function textValue(field: AssessmentField) {
  const value = valueOf(field);
  return value === undefined || value === null || Array.isArray(value) ? '' : String(value);
}

function numberValue(field: AssessmentField) {
  const value = Number(valueOf(field));
  return Number.isFinite(value) ? value : 0;
}

function selectedValues(field: AssessmentField) {
  const value = valueOf(field);
  if (Array.isArray(value)) return value.map(String);
  return String(value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
}

function updateField(key: string, value: AssessmentValue) {
  emit('update:modelValue', {...props.modelValue, [key]: value});
}

function isVisible(field: AssessmentField) {
  if (!field.showWhen) return true;
  const current = props.modelValue[field.showWhen.key];
  return field.showWhen.values.some((value) => String(value) === String(current));
}
</script>

<template>
  <ElCollapse v-model="openSections" class="assessment-form">
    <ElCollapseItem v-for="section in definition.sections" :key="section.key" :name="section.key">
      <template #title>
        <span class="assessment-section-title">{{ section.title }}</span>
      </template>

      <div v-if="section.note" class="assessment-section-note">{{ section.note }}</div>
      <div class="assessment-field-grid">
        <div
          v-for="field in section.fields"
          v-show="isVisible(field)"
          :key="field.key"
          class="assessment-field"
          :class="{'assessment-field--wide': field.wide || ['textarea', 'checkbox-group', 'score-scale'].includes(field.type)}"
        >
          <label class="assessment-field-label">
            <span>{{ field.label }}</span>
            <span v-if="field.required" class="assessment-required" aria-label="必填">*</span>
          </label>

          <div v-if="field.readonly" class="assessment-readonly">
            <strong>{{ textValue(field) || '未计分' }}</strong>
            <span v-if="field.suffix">{{ field.suffix }}</span>
          </div>

          <ElAlert
            v-else-if="field.type === 'blocked'"
            type="error"
            :closable="false"
            :title="field.message || '当前评分契约尚未配置，不能录入。'"
            show-icon
          />

          <ElDatePicker
            v-else-if="field.type === 'datetime'"
            :model-value="textValue(field)"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm"
            :disabled="disabled"
            placeholder="选择日期时间"
            @update:model-value="value => updateField(field.key, value || '')"
          />

          <ElInput
            v-else-if="field.type === 'text' || field.type === 'textarea'"
            :model-value="textValue(field)"
            :type="field.type === 'textarea' ? 'textarea' : 'text'"
            :rows="field.type === 'textarea' ? 3 : undefined"
            :disabled="disabled"
            :placeholder="field.placeholder || `填写${field.label}`"
            clearable
            @update:model-value="value => updateField(field.key, value)"
          />

          <div v-else-if="field.type === 'number'" class="assessment-number-control">
            <ElInputNumber
              :model-value="numberValue(field)"
              :min="field.min"
              :max="field.max"
              :step="field.step || 1"
              :disabled="disabled"
              controls-position="right"
              @update:model-value="value => updateField(field.key, value ?? 0)"
            />
            <span v-if="field.suffix" class="assessment-suffix">{{ field.suffix }}</span>
          </div>

          <ElSelect
            v-else-if="field.type === 'select'"
            :model-value="textValue(field)"
            :disabled="disabled"
            clearable
            filterable
            placeholder="请选择"
            @update:model-value="value => updateField(field.key, value || '')"
          >
            <ElOption v-for="option in field.options" :key="option.value" :label="option.label" :value="option.value" />
          </ElSelect>

          <ElRadioGroup
            v-else-if="field.type === 'radio'"
            :model-value="textValue(field)"
            :disabled="disabled"
            class="assessment-options"
            @update:model-value="value => updateField(field.key, String(value))"
          >
            <ElRadio v-for="option in field.options" :key="option.value" :value="option.value" border>
              <span>{{ option.label }}</span>
              <small v-if="option.detail">{{ option.detail }}</small>
            </ElRadio>
          </ElRadioGroup>

          <ElCheckboxGroup
            v-else-if="field.type === 'checkbox-group'"
            :model-value="selectedValues(field)"
            :disabled="disabled"
            class="assessment-options assessment-options--checks"
            @update:model-value="value => updateField(field.key, value.map(String))"
          >
            <ElCheckbox v-for="option in field.options" :key="option.value" :value="option.value" border>
              {{ option.label }}
            </ElCheckbox>
          </ElCheckboxGroup>

          <ElCheckbox
            v-else-if="field.type === 'boolean'"
            :model-value="Boolean(valueOf(field))"
            :disabled="disabled"
            @update:model-value="value => updateField(field.key, Boolean(value))"
          >
            已执行
          </ElCheckbox>

          <div v-else-if="field.type === 'score-scale'" class="assessment-scale">
            <ElSlider
              :model-value="numberValue(field)"
              :min="field.min || 0"
              :max="field.max || 10"
              :step="field.step || 1"
              :disabled="disabled"
              show-stops
              show-input
              @update:model-value="value => updateField(field.key, Number(value))"
            />
          </div>
        </div>
      </div>
    </ElCollapseItem>
  </ElCollapse>
</template>

<style scoped>
.assessment-form { border-top: 1px solid #dfe5ec; }
.assessment-form :deep(.el-collapse-item__header) { height: 42px; padding: 0 16px; background: #f7f9fc; border-color: #dfe5ec; }
.assessment-form :deep(.el-collapse-item__wrap) { border-color: #dfe5ec; }
.assessment-form :deep(.el-collapse-item__content) { padding: 0; }
.assessment-section-title { color: #263244; font-size: 14px; font-weight: 600; }
.assessment-section-note { padding: 9px 16px; border-bottom: 1px solid #e7ebf0; background: #fff8ed; color: #7a4c08; font-size: 12px; line-height: 1.6; }
.assessment-field-grid { display: grid; grid-template-columns: repeat(2, minmax(280px, 1fr)); }
.assessment-field { min-width: 0; padding: 10px 16px 12px; border-right: 1px solid #edf0f4; border-bottom: 1px solid #edf0f4; }
.assessment-field--wide { grid-column: 1 / -1; }
.assessment-field-label { display: flex; align-items: center; min-height: 20px; margin-bottom: 7px; color: #344054; font-size: 12px; font-weight: 600; }
.assessment-required { margin-left: 3px; color: #d92d20; }
.assessment-readonly { display: flex; align-items: baseline; min-height: 32px; gap: 4px; color: #0c68d6; }
.assessment-readonly strong { font-size: 18px; }
.assessment-options { display: flex; flex-wrap: wrap; gap: 7px; }
.assessment-options :deep(.el-radio), .assessment-options :deep(.el-checkbox) { height: auto; min-height: 32px; margin: 0; padding: 7px 10px; white-space: normal; }
.assessment-options :deep(.el-radio__label), .assessment-options :deep(.el-checkbox__label) { line-height: 1.45; white-space: normal; }
.assessment-options small { display: block; color: #667085; }
.assessment-number-control { display: flex; align-items: center; gap: 8px; }
.assessment-suffix { color: #667085; font-size: 12px; }
.assessment-scale { max-width: 720px; padding: 0 8px; }
.assessment-field :deep(.el-alert) { border: 1px solid #f3c7c3; border-radius: 3px; }
.assessment-field :deep(.el-select), .assessment-field :deep(.el-date-editor) { width: 100%; }

@media (max-width: 900px) {
  .assessment-field-grid { grid-template-columns: 1fr; }
  .assessment-field--wide { grid-column: auto; }
  .assessment-field { border-right: 0; }
}
</style>
