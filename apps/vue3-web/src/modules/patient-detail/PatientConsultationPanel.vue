<script setup lang="ts">
import {reactive, ref} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElMessage, ElTable, ElTableColumn} from 'element-plus';
import type {PatientDetailApiContext, PatientDetailRow} from './patient-detail-api';
import {createPatientConsultation} from './patient-detail-write-api';

const props = defineProps<{
  context: PatientDetailApiContext;
  emgSeq: string | number;
  rows: PatientDetailRow[];
}>();

const emit = defineEmits<{
  reload: [];
}>();

const saving = ref(false);
const form = reactive({
  cstDat: '',
  hzfs: '',
  hzTopic: '',
  cstDepCod: '',
  cstDepName: '',
  cstTzDat: '',
  cstComm: '',
  jbzdDes: ''
});

function cell(row: PatientDetailRow, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && String(value) !== '') return String(value);
  }
  return '';
}

function nowText() {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

async function saveConsultation() {
  saving.value = true;
  try {
    const timestamp = nowText();
    await createPatientConsultation(props.context, props.emgSeq, {
      ...form,
      cstDat: form.cstDat || timestamp,
      cstTzDat: form.cstTzDat || timestamp
    });
    ElMessage.success('会诊登记已保存');
    Object.assign(form, {cstDat: '', hzfs: '', hzTopic: '', cstDepCod: '', cstDepName: '', cstTzDat: '', cstComm: '', jbzdDes: ''});
    emit('reload');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '会诊登记保存失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section class="consultation-panel">
    <ElForm class="consultation-form" label-position="top" @submit.prevent="saveConsultation">
      <ElFormItem label="会诊时间" required>
        <ElDatePicker v-model="form.cstDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="选择会诊时间" />
      </ElFormItem>
      <ElFormItem label="通知时间" required>
        <ElDatePicker v-model="form.cstTzDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="选择通知时间" />
      </ElFormItem>
      <ElFormItem label="会诊科室编码" required>
        <ElInput v-model="form.cstDepCod" maxlength="64" />
      </ElFormItem>
      <ElFormItem label="会诊科室名称">
        <ElInput v-model="form.cstDepName" maxlength="128" />
      </ElFormItem>
      <ElFormItem label="会诊方式">
        <ElInput v-model="form.hzfs" maxlength="64" />
      </ElFormItem>
      <ElFormItem label="会诊目的">
        <ElInput v-model="form.hzTopic" maxlength="200" />
      </ElFormItem>
      <ElFormItem label="诊断">
        <ElInput v-model="form.jbzdDes" maxlength="200" />
      </ElFormItem>
      <ElFormItem label="会诊意见">
        <ElInput v-model="form.cstComm" type="textarea" :rows="2" maxlength="2000" />
      </ElFormItem>
      <ElButton type="primary" native-type="submit" :loading="saving">保存会诊</ElButton>
    </ElForm>
    <ElTable :data="rows" stripe border empty-text="暂无会诊记录">
      <ElTableColumn label="会诊" min-width="180"><template #default="scope">{{ cell(scope.row, ['title', 'consultName', 'hzmd', 'remark']) }}</template></ElTableColumn>
      <ElTableColumn label="科室" min-width="120"><template #default="scope">{{ cell(scope.row, ['CSTDEPNAME', 'departmentName']) }}</template></ElTableColumn>
      <ElTableColumn label="状态" min-width="90"><template #default="scope">{{ cell(scope.row, ['status']) }}</template></ElTableColumn>
    </ElTable>
  </section>
</template>

<style scoped>
.consultation-panel { display: grid; gap: 12px; }
.consultation-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; }
@media (max-width: 720px) {
  .consultation-form { grid-template-columns: 1fr; }
}
</style>
