<script setup lang="ts">
import {computed, ref} from 'vue';
import {
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElCol,
  ElDatePicker,
  ElForm,
  ElFormItem,
  ElInput,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElRow,
  ElSelect
} from 'element-plus';
import {EmisDrawer} from '@emis/ui-vue';
import type {RegistrationOption} from './registration-api';

export type RegistrationField = {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'datetime' | 'textarea' | 'select' | 'radio' | 'checkbox';
  required?: boolean;
  readonly?: boolean;
  placeholder?: string;
  span?: number;
  options?: RegistrationOption[];
};

const props = withDefaults(defineProps<{
  modelValue: boolean;
  title: string;
  model: Record<string, unknown>;
  fields: RegistrationField[];
  saving?: boolean;
  description?: string;
}>(), {saving: false, description: ''});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  submit: [];
}>();

const formError = ref('');
const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
});

function fieldValue(field: RegistrationField) {
  return props.model[field.key];
}

function setField(field: RegistrationField, value: unknown) {
  props.model[field.key] = value;
}

function submit() {
  const missing = props.fields.find(field => field.required && !String(fieldValue(field) ?? '').trim());
  if (missing) {
    formError.value = `请填写${missing.label}`;
    return;
  }
  formError.value = '';
  emit('submit');
}

function close() {
  if (!props.saving) visible.value = false;
}
</script>

<template>
  <EmisDrawer v-model="visible" :title="title" size="min(760px, 96vw)" :close-on-click-modal="false" :before-close="(done: () => void) => { if (!saving) done(); }">
    <p v-if="description" class="drawer-description">{{ description }}</p>
    <div v-if="formError" class="drawer-error" role="alert">{{ formError }}</div>
    <ElForm label-position="top" class="registration-form">
      <ElRow :gutter="16">
        <ElCol v-for="field in fields" :key="field.key" :span="field.span || 12">
          <ElFormItem :label="field.label" :required="field.required">
            <ElInput
              v-if="!field.type || field.type === 'text' || field.type === 'number'"
              :model-value="String(fieldValue(field) ?? '')"
              :type="field.type === 'number' ? 'number' : 'text'"
              :readonly="field.readonly"
              :placeholder="field.placeholder || `请输入${field.label}`"
              @update:model-value="setField(field, $event)"
            />
            <ElDatePicker
              v-else-if="field.type === 'date' || field.type === 'datetime'"
              :model-value="fieldValue(field) as string"
              :type="field.type"
              :value-format="field.type === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm:ss'"
              :placeholder="field.placeholder || `请选择${field.label}`"
              :disabled="field.readonly"
              @update:model-value="setField(field, $event)"
            />
            <ElInput
              v-else-if="field.type === 'textarea'"
              :model-value="String(fieldValue(field) ?? '')"
              type="textarea"
              :rows="4"
              :readonly="field.readonly"
              :placeholder="field.placeholder || `请输入${field.label}`"
              @update:model-value="setField(field, $event)"
            />
            <ElSelect
              v-else-if="field.type === 'select'"
              :model-value="fieldValue(field) as string | number"
              :disabled="field.readonly"
              :placeholder="field.placeholder || `请选择${field.label}`"
              @update:model-value="setField(field, $event)"
            >
              <ElOption v-for="option in field.options || []" :key="String(option.infocode ?? option.value)" :label="String(option.info ?? option.label ?? option.value)" :value="option.infocode ?? option.value ?? ''" />
            </ElSelect>
            <ElRadioGroup
              v-else-if="field.type === 'radio'"
              :model-value="fieldValue(field) as string | number"
              :disabled="field.readonly"
              @update:model-value="setField(field, $event)"
            >
              <ElRadio v-for="option in field.options || []" :key="String(option.infocode ?? option.value)" :value="option.infocode ?? option.value ?? ''">{{ option.info ?? option.label ?? option.value }}</ElRadio>
            </ElRadioGroup>
            <ElCheckboxGroup
              v-else
              :model-value="(fieldValue(field) as (string | number)[]) || []"
              :disabled="field.readonly"
              @update:model-value="setField(field, $event)"
            >
              <ElCheckbox v-for="option in field.options || []" :key="String(option.infocode ?? option.value)" :value="option.infocode ?? option.value ?? ''">{{ option.info ?? option.label ?? option.value }}</ElCheckbox>
            </ElCheckboxGroup>
          </ElFormItem>
        </ElCol>
      </ElRow>
    </ElForm>
    <template #footer>
      <div class="drawer-footer">
        <ElButton :disabled="saving" @click="close">取消</ElButton>
        <ElButton type="primary" :loading="saving" @click="submit">保存</ElButton>
      </div>
    </template>
  </EmisDrawer>
</template>

<style scoped>
.drawer-description { margin: -4px 0 16px; color: #64748b; font-size: 13px; line-height: 1.5; }
.drawer-error { margin-bottom: 14px; border: 1px solid #fecaca; border-radius: 3px; padding: 8px 10px; color: #b42318; background: #fff1f2; font-size: 13px; }
.registration-form :deep(.el-date-editor), .registration-form :deep(.el-select) { width: 100%; }
.registration-form :deep(.el-radio), .registration-form :deep(.el-checkbox) { margin-right: 16px; margin-bottom: 6px; }
.drawer-footer { display: flex; justify-content: flex-end; gap: 8px; }
</style>
