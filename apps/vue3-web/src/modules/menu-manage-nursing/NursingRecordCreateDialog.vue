<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {ElAlert, ElButton, ElDatePicker, ElDialog, ElForm, ElFormItem, ElInput} from 'element-plus';
import {
  emptyNursingCreateForm,
  nursingCreateFields,
  nursingCreateHint,
  nursingFormFromRecord,
  type NursingCreateMode
} from './nursing-record-create';

const props = defineProps<{
  modelValue: boolean;
  mode: NursingCreateMode;
  title: string;
  saving?: boolean;
  error?: string;
  initialValues?: Record<string, unknown> | null;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  submit: [form: Record<string, string>];
}>();

const form = reactive<Record<string, string>>({});
const fields = computed(() => nursingCreateFields(props.mode));
const hint = computed(() => props.initialValues ? `正在编辑已保存记录。${nursingCreateHint(props.mode)}` : nursingCreateHint(props.mode));

function resetForm() {
  const next = props.initialValues
    ? nursingFormFromRecord(props.mode, props.initialValues)
    : emptyNursingCreateForm(props.mode);
  for (const key of Object.keys(form)) delete form[key];
  Object.assign(form, next);
}

watch(() => [props.modelValue, props.mode, props.initialValues], () => {
  if (props.modelValue) resetForm();
}, {immediate: true});
</script>

<template>
  <ElDialog
    :model-value="modelValue"
    :title="title"
    width="min(720px, 94vw)"
    destroy-on-close
    class="nursing-create-dialog"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <p class="nursing-create-hint">{{ hint }}</p>
    <ElAlert v-if="error" class="nursing-create-error" type="error" :closable="false" :title="error" />
    <ElForm label-position="top" class="nursing-create-form">
      <ElFormItem
        v-for="field in fields"
        :key="field.key"
        :label="field.hint ? `${field.label}（${field.hint}）` : field.label"
        :required="field.required"
        :class="{'is-span-2': field.span === 2 || field.textarea}"
      >
        <ElDatePicker
          v-if="field.type === 'datetime'"
          v-model="form[field.key]"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          format="YYYY-MM-DD HH:mm:ss"
          :placeholder="`请选择${field.label}`"
          style="width: 100%"
        />
        <ElInput
          v-else
          v-model="form[field.key]"
          :type="field.textarea ? 'textarea' : 'text'"
          :rows="field.textarea ? 3 : undefined"
          :inputmode="field.type === 'number' ? 'decimal' : undefined"
          :placeholder="`请输入${field.label}`"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="saving" @click="emit('submit', {...form})">保存</ElButton>
    </template>
  </ElDialog>
</template>

<style scoped>
.nursing-create-hint { margin: 0 0 12px; color: #5d717a; font-size: 12px; line-height: 1.5; }
.nursing-create-error { margin-bottom: 12px; }
.nursing-create-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 16px;
}
.nursing-create-form :deep(.el-form-item) { margin-bottom: 12px; }
.nursing-create-form :deep(.el-form-item.is-span-2) { grid-column: 1 / -1; }
@media (max-width: 640px) {
  .nursing-create-form { grid-template-columns: minmax(0, 1fr); }
  .nursing-create-form :deep(.el-form-item.is-span-2) { grid-column: auto; }
}
</style>
