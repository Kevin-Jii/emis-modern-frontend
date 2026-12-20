<script setup lang="ts">
import {ElAlert, ElButton, ElForm, ElFormItem, ElInput, ElOption, ElSelect, ElTable, ElTableColumn} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import type {PersonnelDoctorOption, PersonnelHandoverDetail, PersonnelHandoverInput, PersonnelHandoverKind} from './personnel-handover-api';
import type {PersonnelShift} from './personnel-shift-maintenance-api';

const props = defineProps<{
  modelValue: boolean;
  title: string;
  kind: PersonnelHandoverKind;
  readOnly: boolean;
  saving: boolean;
  formError: string;
  form: PersonnelHandoverInput;
  doctors: PersonnelDoctorOption[];
  shifts: PersonnelShift[];
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  save: [];
  importPatients: [];
  addDetail: [];
  removeDetail: [index: number];
}>();

function detailFromRow(row: unknown) {
  return row as PersonnelHandoverDetail;
}
</script>

<template>
  <EmisDialog
    :model-value="props.modelValue"
    :title="props.title"
    width="min(1080px, calc(100vw - 32px))"
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <ElAlert v-if="props.formError" class="handover-form-error" type="error" :closable="false" :title="props.formError" show-icon />
    <ElForm label-position="top" class="handover-form">
      <ElFormItem v-if="props.kind === 'doctor'" label="交班人" required>
        <ElSelect v-model="props.form.outgoingEmployeeNumbers" multiple filterable :disabled="props.readOnly" placeholder="选择交班医生">
          <ElOption v-for="doctor in props.doctors" :key="doctor.USERNO" :label="`${doctor.USERNAME}（${doctor.USERNO}）`" :value="doctor.USERNO" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="接班人" required>
        <ElSelect v-model="props.form.successorEmployeeNumbers" multiple filterable :disabled="props.readOnly" placeholder="选择接班人">
          <ElOption v-for="doctor in props.doctors" :key="`s-${doctor.USERNO}`" :label="`${doctor.USERNAME}（${doctor.USERNO}）`" :value="doctor.USERNO" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="props.kind !== 'doctor'" label="班次">
        <ElSelect v-model="props.form.jjbc" clearable :disabled="props.readOnly" placeholder="选择班次">
          <ElOption v-for="shift in props.shifts" :key="shift.banciId" :label="shift.banciName" :value="shift.banciId" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="交班小结" class="handover-form-wide">
        <ElInput v-model="props.form.fzrsTjms" type="textarea" :rows="2" :disabled="props.readOnly" maxlength="20000" />
      </ElFormItem>
      <ElFormItem label="注意事项" class="handover-form-wide">
        <ElInput v-model="props.form.announcements" type="textarea" :rows="2" :disabled="props.readOnly" maxlength="20000" />
      </ElFormItem>
    </ElForm>

    <div class="handover-detail-toolbar">
      <strong>交接患者</strong>
      <div>
        <ElButton v-if="!props.readOnly" @click="emit('importPatients')">导入在床患者</ElButton>
        <ElButton v-if="!props.readOnly" type="primary" @click="emit('addDetail')">添加患者</ElButton>
      </div>
    </div>
    <ElTable :data="props.form.details" empty-text="暂无交接患者，可手工添加或导入">
      <ElTableColumn label="床位" width="90">
        <template #default="scope"><ElInput v-model="detailFromRow(scope.row).yscw" :disabled="props.readOnly" /></template>
      </ElTableColumn>
      <ElTableColumn label="姓名" width="110">
        <template #default="scope"><ElInput v-model="detailFromRow(scope.row).cstName" :disabled="props.readOnly" /></template>
      </ElTableColumn>
      <ElTableColumn label="诊断" min-width="140">
        <template #default="scope"><ElInput v-model="detailFromRow(scope.row).hzzd" :disabled="props.readOnly" /></template>
      </ElTableColumn>
      <ElTableColumn label="简要病史" min-width="160">
        <template #default="scope"><ElInput v-model="detailFromRow(scope.row).hzJybs" :disabled="props.readOnly" /></template>
      </ElTableColumn>
      <ElTableColumn v-if="props.kind !== 'doctor'" label="护理问题" min-width="140">
        <template #default="scope"><ElInput v-model="detailFromRow(scope.row).hzZyhlwt" :disabled="props.readOnly" /></template>
      </ElTableColumn>
      <ElTableColumn label="处置/建议" min-width="140">
        <template #default="scope"><ElInput v-model="detailFromRow(scope.row).czjy" :disabled="props.readOnly" /></template>
      </ElTableColumn>
      <ElTableColumn v-if="!props.readOnly" label="操作" width="80">
        <template #default="scope">
          <ElButton link type="danger" @click="emit('removeDetail', scope.$index)">移除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>

    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">关闭</ElButton>
      <ElButton v-if="!props.readOnly" type="primary" :loading="props.saving" @click="emit('save')">保存</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.handover-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 16px; }
.handover-form-wide { grid-column: 1 / -1; }
.handover-form :deep(.el-select) { width: 100%; }
.handover-form-error { margin-bottom: 12px; }
.handover-detail-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0 12px; }
@media (max-width: 720px) {
  .handover-form { grid-template-columns: 1fr; }
  .handover-form-wide { grid-column: auto; }
}
</style>
