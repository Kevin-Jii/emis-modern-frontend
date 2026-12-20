<script setup lang="ts">
import {ElAlert, ElButton, ElForm, ElFormItem, ElInput} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import type {PersonnelMorningMeetingInput} from './personnel-meeting-api';

const props = defineProps<{
  modelValue: boolean;
  title: string;
  saving: boolean;
  formError: string;
  form: PersonnelMorningMeetingInput;
  creating: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  save: [];
}>();
</script>

<template>
  <EmisDialog
    :model-value="props.modelValue"
    :title="props.title"
    width="min(720px, calc(100vw - 32px))"
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <ElAlert v-if="props.formError" class="meeting-form-error" type="error" :closable="false" :title="props.formError" show-icon />
    <ElForm label-position="top" class="meeting-form">
      <ElFormItem v-if="props.creating" label="患者姓名" required>
        <ElInput v-model="props.form.cstNam" maxlength="150" />
      </ElFormItem>
      <ElFormItem v-if="props.creating" label="床号">
        <ElInput v-model="props.form.bedNum" maxlength="64" />
      </ElFormItem>
      <ElFormItem v-if="props.creating" label="诊断" class="meeting-form-wide">
        <ElInput v-model="props.form.hzzd" maxlength="200" />
      </ElFormItem>
      <ElFormItem label="异常及特殊项目" class="meeting-form-wide">
        <ElInput v-model="props.form.ycxm" type="textarea" :rows="4" maxlength="20000" />
      </ElFormItem>
      <ElFormItem label="病情变化" class="meeting-form-wide">
        <ElInput v-model="props.form.bqbh" type="textarea" :rows="3" maxlength="20000" />
      </ElFormItem>
      <ElFormItem label="急救措施" class="meeting-form-wide">
        <ElInput v-model="props.form.jjcs" type="textarea" :rows="3" maxlength="20000" />
      </ElFormItem>
      <ElFormItem label="专科护理内容" class="meeting-form-wide">
        <ElInput v-model="props.form.zdnr" type="textarea" :rows="3" maxlength="20000" />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="props.saving" @click="emit('save')">保存</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.meeting-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 16px; }
.meeting-form-wide { grid-column: 1 / -1; }
.meeting-form-error { margin-bottom: 12px; }
@media (max-width: 720px) {
  .meeting-form { grid-template-columns: 1fr; }
  .meeting-form-wide { grid-column: auto; }
}
</style>
