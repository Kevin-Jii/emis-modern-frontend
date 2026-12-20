<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {ElButton, ElDialog, ElForm, ElFormItem, ElInput} from 'element-plus';
import {
  emptyNursingCreateForm,
  nursingCreateFields,
  type NursingCreateMode
} from './nursing-record-create';

const props = defineProps<{
  modelValue: boolean;
  mode: NursingCreateMode;
  title: string;
  saving?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  submit: [form: Record<string, string>];
}>();

const form = reactive<Record<string, string>>({});
const fields = computed(() => nursingCreateFields(props.mode));

function resetForm() {
  const next = emptyNursingCreateForm(props.mode);
  for (const key of Object.keys(form)) delete form[key];
  Object.assign(form, next);
}

watch(() => [props.modelValue, props.mode], () => {
  if (props.modelValue) resetForm();
}, {immediate: true});
</script>

<template>
  <ElDialog
    :model-value="modelValue"
    :title="title"
    width="560px"
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <ElForm label-width="108px">
      <ElFormItem v-for="field in fields" :key="field.key" :label="field.label" :required="field.required">
        <ElInput
          v-model="form[field.key]"
          :type="field.textarea ? 'textarea' : 'text'"
          :rows="field.textarea ? 3 : undefined"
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
