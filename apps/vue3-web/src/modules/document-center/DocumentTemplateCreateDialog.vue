<script setup lang="ts">
import {computed, nextTick, reactive, ref, watch} from 'vue';
import {EmisDialog} from '@emis/ui-vue';
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSelect,
  ElSwitch,
  type FormInstance,
  type FormRules
} from 'element-plus';
import type {
  DocumentCenterDepartment,
  PaperOrientation,
  PaperSize
} from './document-center-api';

export type DocumentTemplateInfoMetadata = {
  code: string;
  name: string;
  description: string;
  templateType: string;
  departmentId: number;
  departmentName: string;
  sortOrder: number;
  enabled: boolean;
  paperSize: PaperSize;
  orientation: PaperOrientation;
  margins: {top: number; right: number; bottom: number; left: number};
};
export type DocumentTemplateCreateMetadata = DocumentTemplateInfoMetadata;
export type DocumentTemplateInfoMode = 'create' | 'edit';

const props = withDefaults(defineProps<{
  modelValue: boolean;
  mode?: DocumentTemplateInfoMode;
  initialValue?: Partial<DocumentTemplateInfoMetadata>;
  departments: DocumentCenterDepartment[];
  templateTypes: readonly string[];
  defaultDepartmentId?: number;
  defaultSortOrder?: number;
  saving?: boolean;
  error?: string;
}>(), {
  mode: 'create',
  initialValue: undefined,
  defaultDepartmentId: 0,
  defaultSortOrder: 1,
  saving: false,
  error: ''
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  create: [value: DocumentTemplateCreateMetadata];
  update: [value: DocumentTemplateInfoMetadata];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: value => emit('update:modelValue', value)
});
const dialogTitle = computed(() => props.mode === 'edit' ? '编辑文书模板信息' : '新增文书模板');
const submitLabel = computed(() => props.mode === 'edit' ? '保存信息' : '保存并进入设计');
const formRef = ref<FormInstance>();
const form = reactive<DocumentTemplateInfoMetadata>({
  code: '',
  name: '',
  description: '',
  templateType: '其他',
  departmentId: 0,
  departmentName: '',
  sortOrder: 1,
  enabled: true,
  paperSize: 'A4',
  orientation: 'PORTRAIT',
  margins: {top: 16, right: 16, bottom: 16, left: 16}
});
const rules: FormRules<DocumentTemplateCreateMetadata> = {
  code: [
    {required: true, message: '请输入模板编码', trigger: 'blur'},
    {max: 100, message: '模板编码不能超过 100 个字符', trigger: 'blur'}
  ],
  name: [
    {required: true, message: '请输入模板名称', trigger: 'blur'},
    {max: 200, message: '模板名称不能超过 200 个字符', trigger: 'blur'}
  ],
  paperSize: [{required: true, message: '请选择纸张', trigger: 'change'}],
  orientation: [{required: true, message: '请选择方向', trigger: 'change'}],
  templateType: [{required: true, message: '请选择文书类型', trigger: 'change'}]
};

function resetForm() {
  const source = props.mode === 'edit' ? props.initialValue : undefined;
  const departmentId = Number(source?.departmentId ?? props.defaultDepartmentId ?? 0);
  Object.assign(form, {
    code: String(source?.code || ''),
    name: String(source?.name || ''),
    description: String(source?.description || ''),
    templateType: String(source?.templateType || '其他'),
    departmentId,
    departmentName: String(source?.departmentName || props.departments.find(item => item.departmentId === departmentId)?.departmentName || ''),
    sortOrder: Math.max(0, Number(source?.sortOrder ?? props.defaultSortOrder ?? 1)),
    enabled: source?.enabled ?? true,
    paperSize: (source?.paperSize || 'A4') as PaperSize,
    orientation: (source?.orientation || 'PORTRAIT') as PaperOrientation,
    margins: {
      top: Number(source?.margins?.top ?? 16),
      right: Number(source?.margins?.right ?? 16),
      bottom: Number(source?.margins?.bottom ?? 16),
      left: Number(source?.margins?.left ?? 16)
    }
  });
  void nextTick(() => formRef.value?.clearValidate());
}

function updateDepartment(departmentId: number) {
  form.departmentId = Number(departmentId || 0);
  form.departmentName = props.departments.find(item => item.departmentId === form.departmentId)?.departmentName || '';
}

function beforeClose(done: () => void) {
  if (!props.saving) done();
}

async function submit() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  form.code = form.code.trim();
  form.name = form.name.trim();
  form.description = form.description.trim();
  form.templateType = form.templateType.trim();
  const value = {
    ...form,
    margins: {...form.margins}
  };
  if (props.mode === 'edit') emit('update', value);
  else emit('create', value);
}

watch(() => props.modelValue, value => {
  if (value) resetForm();
});
</script>

<template>
  <EmisDialog
    v-model="visible"
    :title="dialogTitle"
    width="min(1040px, calc(100vw - 32px))"
    append-to-body
    align-center
    destroy-on-close
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :before-close="beforeClose"
  >
    <ElAlert v-if="error" class="create-template-error" type="error" :closable="false" show-icon :title="error" />
    <ElForm ref="formRef" :model="form" :rules="rules" label-position="top" class="template-create-form" @submit.prevent="submit">
      <ElFormItem label="模板编码" prop="code">
        <ElInput v-model="form.code" maxlength="100" placeholder="例如 emergency-first-course" />
      </ElFormItem>
      <ElFormItem label="模板名称" prop="name">
        <ElInput v-model="form.name" maxlength="200" placeholder="例如 急诊首次病程记录" />
      </ElFormItem>
      <ElFormItem label="纸张" prop="paperSize">
        <ElSelect v-model="form.paperSize">
          <ElOption label="A4" value="A4" />
          <ElOption label="A3" value="A3" />
          <ElOption label="标签纸" value="LABEL" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="方向" prop="orientation">
        <ElSelect v-model="form.orientation">
          <ElOption label="纵向" value="PORTRAIT" />
          <ElOption label="横向" value="LANDSCAPE" />
        </ElSelect>
      </ElFormItem>

      <ElFormItem label="上边距（mm）"><ElInputNumber v-model="form.margins.top" :min="0" :max="100" controls-position="right" /></ElFormItem>
      <ElFormItem label="右边距（mm）"><ElInputNumber v-model="form.margins.right" :min="0" :max="100" controls-position="right" /></ElFormItem>
      <ElFormItem label="下边距（mm）"><ElInputNumber v-model="form.margins.bottom" :min="0" :max="100" controls-position="right" /></ElFormItem>
      <ElFormItem label="左边距（mm）"><ElInputNumber v-model="form.margins.left" :min="0" :max="100" controls-position="right" /></ElFormItem>

      <ElFormItem label="文书类型" prop="templateType">
        <ElSelect v-model="form.templateType" filterable allow-create default-first-option placeholder="选择或输入文书类型">
          <ElOption v-for="type in templateTypes" :key="type" :label="type" :value="type" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="适用科室">
        <ElSelect :model-value="form.departmentId" filterable @change="updateDepartment">
          <ElOption label="全部科室" :value="0" />
          <ElOption v-for="department in departments" :key="department.departmentId" :label="department.departmentName" :value="department.departmentId" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="排序"><ElInputNumber v-model="form.sortOrder" :min="0" :max="9999" controls-position="right" /></ElFormItem>
      <ElFormItem label="模板状态" class="template-create-status"><ElSwitch v-model="form.enabled" inline-prompt active-text="启用" inactive-text="停用" /></ElFormItem>
      <ElFormItem label="模板说明" class="template-create-description">
        <ElInput v-model="form.description" type="textarea" :rows="3" maxlength="1000" show-word-limit placeholder="说明模板用途和适用范围" />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton :disabled="saving" @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="saving" @click="submit">{{ submitLabel }}</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.create-template-error { margin-bottom: 14px; }
.template-create-form {
  display: grid;
  max-height: min(660px, calc(100dvh - 210px));
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 14px;
  overflow: auto;
  padding: 2px 2px 0;
}
.template-create-form :deep(.el-form-item) { min-width: 0; margin-bottom: 14px; }
.template-create-form :deep(.el-select),
.template-create-form :deep(.el-input-number) { width: 100%; }
.template-create-status :deep(.el-form-item__content) { min-height: 32px; align-items: center; }
.template-create-description { grid-column: 1 / -1; }

@media (max-width: 900px) {
  .template-create-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 560px) {
  .template-create-form { grid-template-columns: 1fr; }
  .template-create-description { grid-column: auto; }
}
</style>
