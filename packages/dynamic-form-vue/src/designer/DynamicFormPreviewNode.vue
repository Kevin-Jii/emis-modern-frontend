<script setup lang="ts">
import {ref} from 'vue';
import {Delete, PictureFilled, Plus} from '@element-plus/icons-vue';
import {
  ElCheckbox,
  ElCheckboxGroup,
  ElDatePicker,
  ElInput,
  ElInputNumber,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect,
  ElSwitch
} from 'element-plus';
import DynamicFormScoreInput from './DynamicFormScoreInput.vue';
import DynamicFormSearchInput from './DynamicFormSearchInput.vue';
import DynamicFormSignatureInput from './DynamicFormSignatureInput.vue';
import DynamicFormTableInput from './DynamicFormTableInput.vue';
import {
  DEFAULT_IMAGE_CONFIG,
  isLayoutField,
  type DynamicFormField,
  type DynamicFormOption,
  type DynamicFormSettings,
  type DynamicFormValue,
  type DynamicFormValues
} from './dynamic-form-types';

const props = defineProps<{
  field: DynamicFormField;
  settings: DynamicFormSettings;
  values: DynamicFormValues;
  errors: Record<string, string>;
  formColumns: number;
  interactive?: boolean;
  nested?: boolean;
  dictionaryOptions: Record<string, DynamicFormOption[]>;
  dictionaryErrors: Record<string, string>;
  dictionaryLoadingCodes: Set<string>;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

const emit = defineEmits<{
  update: [field: DynamicFormField, value: DynamicFormValue, event: 'input' | 'change'];
  action: [field: DynamicFormField, event: 'focus' | 'blur'];
}>();

const localImageError = ref('');

function textValue() {
  const value = props.values[props.field.key];
  return Array.isArray(value) ? value.join(',') : String(value ?? '');
}

function numberValue() {
  const value = props.values[props.field.key];
  return typeof value === 'number' ? value : undefined;
}

function checkedValues(): string[] {
  const value = props.values[props.field.key];
  return Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
}

function availableOptions() {
  const source = props.field.optionSource;
  if (source.type !== 'dictionary' || !dictionaryCode()) return props.field.options;
  const dictionaryItems = props.dictionaryOptions[dictionaryCode()] || [];
  return dictionaryItems.length ? dictionaryItems : props.field.options;
}

function dictionaryCode() {
  return props.field.optionSource.dictionaryCode.trim();
}

function dictionaryLoading() {
  return props.field.optionSource.type === 'dictionary'
    && props.dictionaryLoadingCodes.has(dictionaryCode());
}

function dictionaryError() {
  if (props.field.optionSource.type !== 'dictionary') return '';
  return props.dictionaryErrors[dictionaryCode()] || '';
}

function switchInactiveValue() {
  return props.field.optionSource.type === 'dictionary' ? availableOptions()[0]?.value ?? '' : false;
}

function switchActiveValue() {
  return props.field.optionSource.type === 'dictionary' ? availableOptions()[1]?.value ?? availableOptions()[0]?.value ?? '' : true;
}

function switchValue() {
  const value = props.values[props.field.key];
  return props.field.optionSource.type === 'dictionary' ? String(value ?? switchInactiveValue()) : Boolean(value);
}

function switchValueLabel() {
  const value = String(switchValue());
  return availableOptions().find(option => option.value === value)?.label || '';
}

function imageValues(): string[] {
  const value = props.values[props.field.key];
  return Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
}

function imageConfig() {
  return props.field.image || DEFAULT_IMAGE_CONFIG;
}

function readImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`无法读取图片 ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function acceptsImage(file: File) {
  if (!file.type.startsWith('image/')) return false;
  const rules = imageConfig().accept.split(',').map(rule => rule.trim().toLowerCase()).filter(Boolean);
  if (!rules.length) return true;
  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return rules.some(rule => rule === 'image/*'
    || (rule.endsWith('/*') && mime.startsWith(rule.slice(0, -1)))
    || (rule.startsWith('.') ? name.endsWith(rule) : mime === rule));
}

async function selectImages(event: Event) {
  const input = event.target as HTMLInputElement;
  localImageError.value = '';
  const current = imageValues();
  const remaining = Math.max(0, imageConfig().maxCount - current.length);
  const files = Array.from(input.files || []).slice(0, remaining);
  const unsupported = files.find(file => !acceptsImage(file));
  if (unsupported) {
    localImageError.value = `${unsupported.name} 不符合允许的图片格式`;
    input.value = '';
    return;
  }
  const oversized = files.find(file => file.size > imageConfig().maxSizeMb * 1024 * 1024);
  if (oversized) {
    localImageError.value = `${oversized.name} 超过 ${imageConfig().maxSizeMb}MB`;
    input.value = '';
    return;
  }
  try {
    const urls = await Promise.all(files.map(readImage));
    if (urls.length) emit('update', props.field, [...current, ...urls], 'change');
  } catch (error) {
    localImageError.value = error instanceof Error ? error.message : '图片读取失败';
  } finally {
    input.value = '';
  }
}

function removeImage(index: number) {
  emit('update', props.field, imageValues().filter((_, itemIndex) => itemIndex !== index), 'change');
}

function isVisible() {
  const condition = props.field.visibility;
  if (!condition.enabled || !condition.fieldKey) return true;
  const source = props.values[condition.fieldKey];
  const text = Array.isArray(source) ? source.join(',') : String(source ?? '');
  if (condition.operator === 'equals') return text === condition.value;
  if (condition.operator === 'not-equals') return text !== condition.value;
  if (condition.operator === 'contains') return text.includes(condition.value);
  if (condition.operator === 'not-empty') return text.length > 0;
  return text.length === 0;
}

function bubbleUpdate(field: DynamicFormField, value: DynamicFormValue, event: 'input' | 'change') {
  emit('update', field, value, event);
}

function bubbleAction(field: DynamicFormField, event: 'focus' | 'blur') {
  emit('action', field, event);
}
</script>

<template>
  <section
    v-if="isLayoutField(field)"
    v-show="isVisible()"
    class="preview-layout"
    :style="{gridColumn: '1 / -1'}"
  >
    <div class="preview-layout-grid" :style="{gap: `${field.layout!.gap}px`}">
      <div
        v-for="column in field.layout!.columns"
        :key="column.id"
        class="preview-layout-column"
        :style="{gridColumn: `span ${column.span}`}"
      >
        <DynamicFormPreviewNode
          v-for="child in column.children"
          :key="child.id"
          :field="child"
          :settings="settings"
          :values="values"
          :errors="errors"
          :form-columns="1"
          :interactive="interactive"
          :dictionary-options="dictionaryOptions"
          :dictionary-errors="dictionaryErrors"
          :dictionary-loading-codes="dictionaryLoadingCodes"
          :project-id="projectId"
          :api-base-url="apiBaseUrl"
          :access-token="accessToken"
          nested
          @update="bubbleUpdate"
          @action="bubbleAction"
        />
      </div>
    </div>
  </section>

  <section
    v-else-if="field.type === 'section'"
    v-show="isVisible()"
    class="preview-section"
    :style="{gridColumn: '1 / -1'}"
  >
    <strong>{{ field.label }}</strong>
    <span v-if="field.description">{{ field.description }}</span>
  </section>

  <div
    v-else-if="field.type === 'divider'"
    v-show="isVisible()"
    class="preview-divider"
    :style="{gridColumn: '1 / -1'}"
  />

  <div
    v-else
    v-show="isVisible()"
    class="preview-field"
    :class="{'has-error': errors[field.key], 'labels-left': settings.labelPosition === 'left'}"
    :style="{
      gridColumn: nested ? '1 / -1' : `span ${Math.max(1, Math.round(field.span / (24 / formColumns)))}`,
      '--preview-label-width': `${settings.labelWidth}px`
    }"
  >
    <label :for="field.type === 'image' ? `${field.id}-image-input` : field.type === 'signature' ? undefined : field.id"><span v-if="field.required" aria-hidden="true">*</span>{{ field.label }}</label>
    <div class="preview-control">
      <ElInput
        v-if="field.type === 'text' || field.type === 'textarea'"
        :id="field.id"
        :model-value="textValue()"
        :type="field.type === 'textarea' ? 'textarea' : 'text'"
        :rows="field.type === 'textarea' ? 3 : undefined"
        :placeholder="field.placeholder"
        :readonly="field.readonly"
        :disabled="field.disabled"
        clearable
        @focus="emit('action', field, 'focus')"
        @blur="emit('action', field, 'blur')"
        @update:model-value="value => emit('update', field, value, 'input')"
        @change="value => emit('update', field, value, 'change')"
      />
      <ElInputNumber
        v-if="field.type === 'number'"
        :id="field.id"
        :model-value="numberValue()"
        :min="field.validation.min"
        :max="field.validation.max"
        :disabled="field.disabled || field.readonly"
        controls-position="right"
        @update:model-value="value => emit('update', field, value ?? null, 'input')"
        @change="value => emit('update', field, value ?? null, 'change')"
      />
      <DynamicFormSearchInput
        v-if="field.type === 'search-input'"
        :field="field"
        :model-value="values[field.key]"
        :project-id="projectId"
        :api-base-url="apiBaseUrl"
        :access-token="accessToken"
        @focus="emit('action', field, 'focus')"
        @blur="emit('action', field, 'blur')"
        @change="value => emit('update', field, value, 'change')"
      />
      <ElSelect
        v-if="field.type === 'select'"
        :id="field.id"
        :model-value="textValue()"
        :placeholder="field.placeholder || '请选择'"
        :disabled="field.disabled || field.readonly || (field.optionSource.type === 'dictionary' && !dictionaryLoading() && availableOptions().length === 0)"
        :loading="dictionaryLoading()"
        clearable
        @update:model-value="value => emit('update', field, String(value ?? ''), 'change')"
      >
        <ElOption v-for="option in availableOptions()" :key="option.id" :label="option.label" :value="option.value" />
      </ElSelect>
      <ElRadioGroup
        v-if="field.type === 'radio'"
        :model-value="textValue()"
        :disabled="field.disabled || field.readonly || dictionaryLoading() || (field.optionSource.type === 'dictionary' && availableOptions().length === 0)"
        @update:model-value="value => emit('update', field, String(value), 'change')"
      >
        <ElRadio v-for="option in availableOptions()" :key="option.id" :value="option.value">{{ option.label }}</ElRadio>
      </ElRadioGroup>
      <small v-if="field.type === 'radio' && dictionaryLoading()" class="dictionary-state">字典加载中...</small>
      <small v-else-if="field.type === 'radio' && field.optionSource.type === 'dictionary' && !dictionaryError() && availableOptions().length === 0" class="dictionary-state">字典暂无选项</small>
      <ElCheckboxGroup
        v-if="field.type === 'checkbox'"
        :model-value="checkedValues()"
        :disabled="field.disabled || field.readonly || dictionaryLoading() || (field.optionSource.type === 'dictionary' && availableOptions().length === 0)"
        @update:model-value="value => emit('update', field, value.map(String), 'change')"
      >
        <ElCheckbox v-for="option in availableOptions()" :key="option.id" :value="option.value">{{ option.label }}</ElCheckbox>
      </ElCheckboxGroup>
      <small v-if="field.type === 'checkbox' && dictionaryLoading()" class="dictionary-state">字典加载中...</small>
      <small v-else-if="field.type === 'checkbox' && field.optionSource.type === 'dictionary' && !dictionaryError() && availableOptions().length === 0" class="dictionary-state">字典暂无选项</small>
      <ElDatePicker
        v-if="field.type === 'date' || field.type === 'datetime'"
        :id="field.id"
        :model-value="textValue()"
        :type="field.type === 'datetime' ? 'datetime' : 'date'"
        :format="field.type === 'datetime' ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD'"
        :value-format="field.type === 'datetime' ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD'"
        :placeholder="field.placeholder || '请选择'"
        :disabled="field.disabled || field.readonly"
        @update:model-value="value => emit('update', field, String(value ?? ''), 'change')"
      />
      <ElSwitch
        v-if="field.type === 'switch'"
        :model-value="switchValue()"
        :inactive-value="switchInactiveValue()"
        :active-value="switchActiveValue()"
        :disabled="field.disabled || field.readonly || dictionaryLoading() || (field.optionSource.type === 'dictionary' && availableOptions().length < 2)"
        @update:model-value="value => emit('update', field, value, 'change')"
      />
      <span v-if="field.type === 'switch' && switchValueLabel()" class="switch-value-label">{{ switchValueLabel() }}</span>
      <DynamicFormTableInput
        v-if="field.type === 'table'"
        :field="field"
        :model-value="values[field.key]"
        @change="value => emit('update', field, value, 'change')"
      />
      <DynamicFormScoreInput
        v-if="field.type === 'score' || field.type === 'face-score'"
        :field="field"
        :model-value="values[field.key]"
        @change="value => emit('update', field, value, 'change')"
      />
      <div v-if="field.type === 'image'" class="image-upload-control">
        <div v-if="imageValues().length" class="image-preview-list">
          <figure v-for="(url, index) in imageValues()" :key="`${field.id}:${index}`" class="image-preview-item">
            <img :src="url" :alt="`${field.label} ${index + 1}`" :style="{objectFit: imageConfig().fit}" />
            <button v-if="!field.disabled && !field.readonly" type="button" title="删除图片" @click="removeImage(index)"><Delete /></button>
          </figure>
        </div>
        <label
          v-if="imageValues().length < imageConfig().maxCount"
          class="image-picker"
          :class="{'is-disabled': field.disabled || field.readonly}"
          :for="`${field.id}-image-input`"
        >
          <PictureFilled v-if="field.disabled || field.readonly" />
          <Plus v-else />
          <span>{{ imageValues().length }}/{{ imageConfig().maxCount }}</span>
          <input
            :id="`${field.id}-image-input`"
            type="file"
            :accept="imageConfig().accept"
            :multiple="imageConfig().maxCount > 1"
            :disabled="field.disabled || field.readonly"
            @focus="emit('action', field, 'focus')"
            @blur="emit('action', field, 'blur')"
            @change="selectImages"
          />
        </label>
      </div>
      <DynamicFormSignatureInput
        v-if="field.type === 'signature'"
        :field="field"
        :model-value="values[field.key]"
        @change="value => emit('update', field, value, 'change')"
      />
      <small v-if="dictionaryError()" class="preview-error">{{ dictionaryError() }}</small>
      <small v-else-if="localImageError" class="preview-error">{{ localImageError }}</small>
      <small v-if="errors[field.key]" class="preview-error">{{ errors[field.key] }}</small>
      <small v-else-if="field.description" class="preview-help">{{ field.description }}</small>
    </div>
  </div>
</template>

<style scoped>
.preview-layout { min-width: 0; }
.preview-layout-grid { display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); min-width: 0; }
.preview-layout-column { display: grid; min-width: 0; align-content: start; gap: 14px; }
.preview-section { display: flex; align-items: baseline; gap: 10px; padding: 10px 0 8px; border-bottom: 1px solid #dfe5ec; }
.preview-section strong { color: #1e2b3c; font-size: 14px; }
.preview-section span { color: #687586; font-size: 11px; }
.preview-divider { height: 1px; margin: 5px 0; background: #e5eaf0; }
.preview-field { min-width: 0; }
.preview-field > label { display: block; margin: 0 0 6px; color: #475467; font-size: 12px; font-weight: 600; }
.preview-field > label span { margin-right: 3px; color: #d92d20; }
.preview-field.labels-left { display: grid; grid-template-columns: var(--preview-label-width) minmax(0, 1fr); align-items: start; gap: 8px; }
.preview-field.labels-left > label { padding-top: 7px; text-align: right; }
.preview-control { min-width: 0; }
.preview-control :deep(.el-select),
.preview-control :deep(.el-date-editor),
.preview-control :deep(.el-input-number) { width: 100%; }
.preview-help,
.preview-error { display: block; margin-top: 4px; font-size: 11px; line-height: 1.4; }
.preview-help { color: #687586; }
.preview-error { color: #d92d20; }
.dictionary-state { color: #687586; font-size: 11px; }
.switch-value-label { margin-left: 8px; color: #475467; font-size: 12px; }
.image-upload-control { display: flex; min-width: 0; flex-wrap: wrap; gap: 8px; }
.image-preview-list { display: flex; min-width: 0; flex-wrap: wrap; gap: 8px; }
.image-preview-item,
.image-picker { position: relative; width: 76px; height: 76px; flex: 0 0 76px; margin: 0; overflow: hidden; border: 1px solid #d0d9e3; border-radius: 6px; background: #f8fafc; }
.image-preview-item img { width: 100%; height: 100%; display: block; }
.image-preview-item button { position: absolute; top: 4px; right: 4px; display: grid; width: 24px; height: 24px; place-items: center; padding: 0; border: 0; border-radius: 4px; color: #fff; background: rgb(20 30 42 / 72%); cursor: pointer; }
.image-preview-item button:hover { background: #c43232; }
.image-preview-item button svg { width: 13px; }
.image-picker { display: grid; place-content: center; justify-items: center; gap: 3px; color: #526375; cursor: pointer; }
.image-picker:hover { border-color: #0c68d6; color: #0c68d6; background: #f4f9ff; }
.image-picker.is-disabled { color: #98a2b3; cursor: not-allowed; }
.image-picker svg { width: 18px; }
.image-picker span { font-size: 10px; }
.image-picker input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.has-error :deep(.el-input__wrapper),
.has-error :deep(.el-select__wrapper),
.has-error :deep(.el-textarea__inner) { box-shadow: 0 0 0 1px #d92d20 inset; }

@media (max-width: 720px) {
  .preview-layout-grid { grid-template-columns: minmax(0, 1fr); gap: 14px !important; }
  .preview-layout-column { grid-column: 1 / -1 !important; }
  .preview-field { grid-column: 1 / -1 !important; }
  .preview-field.labels-left { grid-template-columns: minmax(0, 1fr); }
  .preview-field.labels-left > label { padding-top: 0; text-align: left; }
}
</style>
