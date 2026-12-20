<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {ElButton, ElInput, ElMessage, ElMessageBox} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import type {PatientDetailApiContext, PatientDetailRow} from './patient-detail-api';
import {
  createPatientPrintJob,
  deletePatient,
  signPatient,
  updatePatientGreenChannel
} from './patient-detail-write-api';

const props = defineProps<{
  context: PatientDetailApiContext;
  emgSeq: string | number;
  patientVersion: number;
  greenChannel: string;
  user?: AuthUser | null;
}>();

const emit = defineEmits<{
  updated: [patient: PatientDetailRow];
  deleted: [];
}>();

const signerEmployeeNo = ref('');
const busyAction = ref('');
const currentVersion = ref(props.patientVersion);
const currentGreenChannel = ref(props.greenChannel);
const printMessage = ref('');

const versionReady = computed(() => Number.isInteger(currentVersion.value) && currentVersion.value > 0);
const greenChannelEnabled = computed(() => currentGreenChannel.value === '1' || currentGreenChannel.value.toLowerCase() === 'true');

function defaultEmployeeNo(user?: AuthUser | null) {
  const candidates = [user?.employeeNo, user?.empNo, user?.userName];
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null && String(candidate).trim()) return String(candidate).trim();
  }
  return '';
}

function applyPatient(patient: PatientDetailRow) {
  const nextVersion = Number(patient.version);
  if (Number.isInteger(nextVersion) && nextVersion > 0) currentVersion.value = nextVersion;
  if (patient.grnChl !== undefined && patient.grnChl !== null) currentGreenChannel.value = String(patient.grnChl);
  emit('updated', patient);
}

async function toggleGreenChannel() {
  if (!versionReady.value) {
    ElMessage.error('当前患者缺少 version，无法更新绿色通道');
    return;
  }
  busyAction.value = 'green-channel';
  const nextEnabled = !greenChannelEnabled.value;
  try {
    const patient = await updatePatientGreenChannel(props.context, props.emgSeq, currentVersion.value, nextEnabled);
    applyPatient(patient || {});
    ElMessage.success(nextEnabled ? '已开启绿色通道' : '已关闭绿色通道');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '绿色通道更新失败');
  } finally {
    busyAction.value = '';
  }
}

async function submitSignature() {
  if (!versionReady.value) {
    ElMessage.error('当前患者缺少 version，无法审签');
    return;
  }
  busyAction.value = 'signature';
  try {
    const patient = await signPatient(props.context, props.emgSeq, currentVersion.value, signerEmployeeNo.value);
    applyPatient(patient || {});
    ElMessage.success('患者审签已提交');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '患者审签失败');
  } finally {
    busyAction.value = '';
  }
}

async function confirmDeletePatient() {
  if (!versionReady.value) {
    ElMessage.error('当前患者缺少 version，无法删除');
    return;
  }
  try {
    await ElMessageBox.confirm('删除后该就诊记录会从患者列表移除，并释放已分配床位。', '删除患者', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  busyAction.value = 'delete';
  try {
    await deletePatient(props.context, props.emgSeq, currentVersion.value);
    ElMessage.success('患者就诊记录已删除');
    emit('deleted');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '删除患者失败');
  } finally {
    busyAction.value = '';
  }
}

async function createPrintJob(type: 'WRISTBAND' | 'MEDICAL_ORDER') {
  busyAction.value = type;
  printMessage.value = '';
  try {
    const job = await createPatientPrintJob(props.context, props.emgSeq, type);
    const jobId = job?.printJobId ?? '';
    const status = job?.status ?? '';
    printMessage.value = `打印任务已生成${jobId ? `，任务号 ${jobId}` : ''}${status ? `，状态 ${status}` : ''}。当前接口只登记任务，不直接驱动打印机。`;
    ElMessage.success('打印任务已生成');
  } catch (error) {
    printMessage.value = error instanceof Error ? error.message : '打印任务创建失败';
    ElMessage.error(printMessage.value);
  } finally {
    busyAction.value = '';
  }
}

watch(() => [props.patientVersion, props.greenChannel, props.user, props.emgSeq], () => {
  currentVersion.value = props.patientVersion;
  currentGreenChannel.value = props.greenChannel;
  signerEmployeeNo.value = defaultEmployeeNo(props.user);
  printMessage.value = '';
}, {immediate: true});
</script>

<template>
  <section class="operation-actions">
    <p v-if="!versionReady" class="operation-hint">当前列表未返回患者 version，绿色通道、审签和删除保持不可用。</p>
    <div class="operation-row">
      <ElButton :disabled="!versionReady" :loading="busyAction === 'green-channel'" @click="toggleGreenChannel">
        {{ greenChannelEnabled ? '关闭绿色通道' : '开启绿色通道' }}
      </ElButton>
      <ElInput v-model="signerEmployeeNo" class="signer-input" maxlength="64" placeholder="审签人员工号" />
      <ElButton type="primary" :disabled="!versionReady" :loading="busyAction === 'signature'" @click="submitSignature">审签</ElButton>
    </div>
    <div class="operation-row">
      <ElButton :loading="busyAction === 'WRISTBAND'" @click="createPrintJob('WRISTBAND')">生成腕带打印任务</ElButton>
      <ElButton :loading="busyAction === 'MEDICAL_ORDER'" @click="createPrintJob('MEDICAL_ORDER')">生成医嘱打印任务</ElButton>
      <ElButton type="danger" :disabled="!versionReady" :loading="busyAction === 'delete'" @click="confirmDeletePatient">删除患者</ElButton>
    </div>
    <p v-if="printMessage" class="operation-hint">{{ printMessage }}</p>
  </section>
</template>

<style scoped>
.operation-actions { display: grid; gap: 8px; margin-bottom: 12px; }
.operation-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.signer-input { width: 180px; }
.operation-hint { margin: 0; color: #64748b; font-size: 12px; }
</style>
