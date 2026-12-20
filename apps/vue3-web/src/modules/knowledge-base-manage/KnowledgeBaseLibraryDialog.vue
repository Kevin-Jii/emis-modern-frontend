<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {ElAlert, ElButton, ElForm, ElFormItem, ElInput, ElOption, ElSelect} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import type {KnowledgeBaseLibrary, KnowledgeBaseLibraryInput} from './knowledge-base-manage-api';

const props = defineProps<{
  modelValue: boolean;
  library: KnowledgeBaseLibrary | null;
  saving: boolean;
  errorMessage: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  save: [input: KnowledgeBaseLibraryInput];
}>();

const form = reactive<KnowledgeBaseLibraryInput>({
  code: '',
  name: '',
  description: '',
  orderNum: 0,
  status: '0'
});

const title = computed(() => props.library ? '编辑知识库' : '新增知识库');

watch(() => [props.modelValue, props.library] as const, ([open]) => {
  if (!open) return;
  form.code = props.library?.code || '';
  form.name = props.library?.name || '';
  form.description = props.library?.description || '';
  form.orderNum = Number(props.library?.orderNum || 0);
  form.status = props.library?.status || '0';
  form.version = props.library?.version;
});

function closeDialog() {
  emit('update:modelValue', false);
}

function submit() {
  emit('save', {
    code: form.code.trim(),
    name: form.name.trim(),
    description: form.description.trim(),
    orderNum: Number(form.orderNum || 0),
    status: form.status || '0',
    version: form.version
  });
}
</script>

<template>
  <EmisDialog :model-value="modelValue" :title="title" width="480px" :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <ElAlert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" />
    <ElForm label-position="top">
      <ElFormItem label="编码" required><ElInput v-model="form.code" maxlength="100" /></ElFormItem>
      <ElFormItem label="名称" required><ElInput v-model="form.name" maxlength="150" /></ElFormItem>
      <ElFormItem label="说明"><ElInput v-model="form.description" type="textarea" :rows="2" maxlength="500" /></ElFormItem>
      <ElFormItem label="排序"><ElInput v-model.number="form.orderNum" type="number" min="0" step="1" /></ElFormItem>
      <ElFormItem label="状态">
        <ElSelect v-model="form.status">
          <ElOption label="启用" value="0" />
          <ElOption label="停用" value="1" />
        </ElSelect>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="closeDialog">取消</ElButton>
      <ElButton type="primary" :loading="saving" @click="submit">保存</ElButton>
    </template>
  </EmisDialog>
</template>
