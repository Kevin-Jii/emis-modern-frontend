<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {ElAlert, ElButton, ElForm, ElFormItem, ElInput, ElOption, ElSelect} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import type {KnowledgeBaseNode, KnowledgeBaseNodeInput, KnowledgeBaseNodeOption} from './knowledge-base-manage-api';
import {knowledgeBaseNodeSupportsOptions, knowledgeBaseValueTypes} from './knowledge-base-value-types';

const props = defineProps<{
  modelValue: boolean;
  node: KnowledgeBaseNode | null;
  parentOptions: Array<{label: string; value: number}>;
  dictionaryTypes: string[];
  saving: boolean;
  errorMessage: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  save: [input: KnowledgeBaseNodeInput];
}>();

const form = reactive<KnowledgeBaseNodeInput>({
  parentId: 0,
  identifier: '',
  code: '',
  name: '',
  businessDomain: '',
  maxLength: 0,
  valueType: 'text',
  dictionaryType: '',
  orderNum: 0,
  status: '0',
  options: []
});

const title = computed(() => props.node ? '编辑节点' : '新增节点');
const supportsOptions = computed(() => knowledgeBaseNodeSupportsOptions(form.valueType));

watch(() => [props.modelValue, props.node] as const, ([open]) => {
  if (!open) return;
  form.parentId = Number(props.node?.parentId || 0);
  form.identifier = props.node?.identifier || '';
  form.code = props.node?.code || '';
  form.name = props.node?.name || '';
  form.businessDomain = props.node?.businessDomain || '';
  form.maxLength = Number(props.node?.maxLength || 0);
  form.valueType = props.node?.valueType || 'text';
  form.dictionaryType = props.node?.dictionaryType || '';
  form.orderNum = Number(props.node?.orderNum || 0);
  form.status = props.node?.status || '0';
  form.version = props.node?.version;
  form.options = (props.node?.options || []).map(option => ({...option}));
});

function addOption() {
  form.options = [...(form.options || []), {text: '', value: '', orderNum: (form.options?.length || 0) + 1, status: '0'}];
}

function removeOption(index: number) {
  form.options = (form.options || []).filter((_, current) => current !== index);
}

function closeDialog() {
  emit('update:modelValue', false);
}

function submit() {
  const options: KnowledgeBaseNodeOption[] | undefined = supportsOptions.value
    ? (form.options || []).map((option, index) => ({
      text: option.text.trim(),
      value: option.value.trim(),
      pinyinCode: option.pinyinCode,
      wubiCode: option.wubiCode,
      comment: option.comment,
      orderNum: Number(option.orderNum || index + 1),
      status: option.status || '0'
    }))
    : undefined;
  emit('save', {
    parentId: Number(form.parentId || 0),
    identifier: form.identifier.trim(),
    code: form.code.trim(),
    name: form.name.trim(),
    businessDomain: form.businessDomain.trim(),
    maxLength: Number(form.maxLength || 0),
    valueType: form.valueType,
    dictionaryType: form.dictionaryType,
    orderNum: Number(form.orderNum || 0),
    status: form.status || '0',
    version: form.version,
    options
  });
}
</script>

<template>
  <EmisDialog :model-value="modelValue" :title="title" width="640px" :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <ElAlert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" />
    <ElForm label-position="top">
      <ElFormItem label="编码" required><ElInput v-model="form.code" maxlength="100" /></ElFormItem>
      <ElFormItem label="名称" required><ElInput v-model="form.name" maxlength="150" /></ElFormItem>
      <ElFormItem label="上级节点">
        <ElSelect v-model="form.parentId">
          <ElOption v-for="option in parentOptions" :key="option.value" :label="option.label" :value="option.value" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="标识"><ElInput v-model="form.identifier" maxlength="100" /></ElFormItem>
      <ElFormItem label="值类型">
        <ElSelect v-model="form.valueType">
          <ElOption v-for="option in knowledgeBaseValueTypes" :key="option.value" :label="option.label" :value="option.value" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="form.valueType === 'system_dictionary'" label="系统字典类型">
        <ElSelect v-model="form.dictionaryType" filterable>
          <ElOption v-for="item in dictionaryTypes" :key="item" :label="item" :value="item" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="最大长度"><ElInput v-model.number="form.maxLength" type="number" min="0" step="1" /></ElFormItem>
      <ElFormItem label="业务域"><ElInput v-model="form.businessDomain" maxlength="100" /></ElFormItem>
      <ElFormItem label="排序"><ElInput v-model.number="form.orderNum" type="number" min="0" step="1" /></ElFormItem>
      <ElFormItem label="状态">
        <ElSelect v-model="form.status">
          <ElOption label="启用" value="0" />
          <ElOption label="停用" value="1" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="supportsOptions" label="选项">
        <div class="option-list">
          <div v-for="(option, index) in form.options" :key="index" class="option-row">
            <ElInput v-model="option.text" placeholder="显示文本" />
            <ElInput v-model="option.value" placeholder="选项值" />
            <ElButton link type="danger" @click="removeOption(index)">删除</ElButton>
          </div>
          <ElButton @click="addOption">新增选项</ElButton>
        </div>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="closeDialog">取消</ElButton>
      <ElButton type="primary" :loading="saving" @click="submit">保存</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.option-list { display: grid; gap: 8px; width: 100%; }
.option-row { display: grid; grid-template-columns: 1fr 1fr auto; gap: 8px; align-items: center; }
</style>
