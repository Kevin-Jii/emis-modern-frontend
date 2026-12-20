<script setup lang="ts">
import {reactive, ref, watch} from 'vue';
import {ElAlert, ElButton, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElSelect} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import {
  registerMassCasualtyEmergencyMember,
  type MassCasualtyApiContext,
  type MassCasualtyEmergencyInput
} from './mass-casualty-members-api';

const props = defineProps<{
  modelValue: boolean;
  context: MassCasualtyApiContext;
  eventId: number;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  saved: [];
}>();

const saving = ref(false);
const errorMessage = ref('');
const form = reactive<MassCasualtyEmergencyInput>({
  visitCard: '',
  patientName: '',
  sexCode: '',
  ageValue: '',
  ageUnitCode: 'Y',
  departmentCode: '',
  temperature: '',
  heartRate: '',
  respiratoryRate: '',
  oxygenSaturation: '',
  systolicPressure: '',
  diastolicPressure: '',
  bloodGlucose: ''
});

function resetForm() {
  Object.assign(form, {
    visitCard: '', patientName: '', sexCode: '', ageValue: '', ageUnitCode: 'Y',
    departmentCode: '', temperature: '', heartRate: '', respiratoryRate: '',
    oxygenSaturation: '', systolicPressure: '', diastolicPressure: '', bloodGlucose: ''
  });
  errorMessage.value = '';
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  errorMessage.value = '';
  try {
    await registerMassCasualtyEmergencyMember(props.context, props.eventId, {...form});
    ElMessage.success('群伤患者已完成急诊建档');
    emit('saved');
    emit('update:modelValue', false);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '急诊建档失败';
  } finally {
    saving.value = false;
  }
}

watch(() => props.modelValue, open => {
  if (open) resetForm();
});
</script>

<template>
  <EmisDialog :model-value="modelValue" title="群伤急诊建档" width="560px" @update:model-value="emit('update:modelValue', $event)">
    <p class="register-note">建档会先核验 MPI，再调用 HIS。外部系统未配置时显示真实失败，不写入模拟患者。</p>
    <ElAlert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" />
    <ElForm label-position="top" class="register-form">
      <ElFormItem label="就诊卡号"><ElInput v-model="form.visitCard" maxlength="100" /></ElFormItem>
      <ElFormItem label="姓名"><ElInput v-model="form.patientName" maxlength="150" /></ElFormItem>
      <ElFormItem label="性别">
        <ElSelect v-model="form.sexCode" placeholder="选择性别">
          <ElOption label="男" value="1" />
          <ElOption label="女" value="2" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="年龄"><ElInput v-model="form.ageValue" maxlength="32" /></ElFormItem>
      <ElFormItem label="年龄单位">
        <ElSelect v-model="form.ageUnitCode">
          <ElOption label="岁" value="Y" />
          <ElOption label="月" value="M" />
          <ElOption label="天" value="D" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="科室编码"><ElInput v-model="form.departmentCode" maxlength="100" /></ElFormItem>
      <ElFormItem label="体温"><ElInput v-model="form.temperature" maxlength="16" /></ElFormItem>
      <ElFormItem label="心率"><ElInput v-model="form.heartRate" maxlength="16" /></ElFormItem>
      <ElFormItem label="呼吸"><ElInput v-model="form.respiratoryRate" maxlength="16" /></ElFormItem>
      <ElFormItem label="血氧"><ElInput v-model="form.oxygenSaturation" maxlength="16" /></ElFormItem>
      <ElFormItem label="收缩压"><ElInput v-model="form.systolicPressure" maxlength="16" /></ElFormItem>
      <ElFormItem label="舒张压"><ElInput v-model="form.diastolicPressure" maxlength="16" /></ElFormItem>
      <ElFormItem label="血糖"><ElInput v-model="form.bloodGlucose" maxlength="16" /></ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('update:modelValue', false)">取消</ElButton>
      <ElButton type="primary" :loading="saving" @click="save">提交建档</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.register-note { margin: 0 0 12px; color: #64748b; font-size: 12px; }
.register-form { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
</style>
