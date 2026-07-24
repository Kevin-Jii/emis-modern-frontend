<script setup lang="ts">
import {computed, onBeforeUnmount, ref} from 'vue';
import {Odometer} from '@element-plus/icons-vue';
import {VitalSigns, type VitalSignField, type VitalSignsValue, type VitalSignsVisibility} from '@emis/ui-vue';
import {
  ElButton,
  ElCheckbox,
  ElFormItem,
  ElInput,
  ElMessage
} from 'element-plus';
import type {PreTriageFormParameter, PreTriageRegistrationInput} from '../pre-triage-api';
import {applyQuickTriageSelection, isParameterVisible} from '../pre-triage-form';

const props = defineProps<{formParameters: PreTriageFormParameter[]}>();
const emit = defineEmits<{requestFeverScreening: []}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const collectingVitals = ref(false);

// 根据收缩压和舒张压实时判断是否展示疑似高血压确认项。
const hasSuspectedHypertension = computed(() => (form.value.sbpupNbr ?? 0) >= 140 || (form.value.sbpdownNbr ?? 0) >= 90);

// 从完整登记表单提取 Web Component 所需的八个生命体征字段。
const vitalValues = computed<VitalSignsValue>(() => ({
  tmpNbr: form.value.tmpNbr,
  hrtRte: form.value.hrtRte,
  breNbr: form.value.breNbr,
  sbpupNbr: form.value.sbpupNbr,
  sbpdownNbr: form.value.sbpdownNbr,
  oxyNbr: form.value.oxyNbr,
  xt: form.value.xt,
  xtFlag: form.value.xtFlag
}));

// 将后端表单参数转换为独立体征组件的字段显隐配置。
const vitalVisibility = computed<VitalSignsVisibility>(() => ({
  tmpNbr: parameterVisible('tmpNbr'),
  hrtRte: parameterVisible('hrtRte'),
  breNbr: parameterVisible('breNbr'),
  sbpupNbr: parameterVisible('sbpupNbr'),
  sbpdownNbr: parameterVisible('sbpdownNbr'),
  oxyNbr: parameterVisible('oxyNbr'),
  xt: parameterVisible('xt'),
  xtFlag: parameterVisible('xt')
}));

// 汇总达到旧版危险阈值的体征字段，供卡片统一显示红色警示。
const dangerFields = computed<VitalSignField[]>(() => {
  const fields: VitalSignField[] = [];
  for (const field of ['tmpNbr', 'hrtRte', 'breNbr', 'sbpupNbr', 'oxyNbr'] as const) {
    if (vitalDanger(field)) fields.push(field);
  }
  return fields;
});
let vitalSocket: WebSocket | null = null;
let vitalTimer: number | undefined;
let vitalAttempts = 0;

// 按后端项目配置控制生命体征字段显示；未配置时保持旧版默认显示。
function parameterVisible(paramCode: string) {
  return isParameterVisible(props.formParameters, paramCode, true);
}

// 体温达到 37.3℃ 时联动发热快速分诊和筛查；降温后只移除发热编码。
function handleTemperatureChange(value: number | undefined) {
  const selected = new Set(form.value.quickTriage);
  if (value === undefined || value < 37.3) {
    if (selected.delete('10')) applyQuickTriageSelection(form.value, [...selected]);
    return;
  }
  selected.add('10');
  applyQuickTriageSelection(form.value, [...selected]);
  const temperatureRule = props.formParameters.find(rule => rule.paramCode === 'tmpNbr');
  if (!temperatureRule || temperatureRule.isAlert) emit('requestFeverScreening');
}

// 血糖状态选择 LO、HI 或无时清空数值输入，保持旧页面互斥行为。
function handleBloodGlucoseFlag(value: string) {
  if (value === '1' || value === '2' || value === '3') form.value.xt = null;
}

// 接收独立体征组件的字段变更并回写登记表单，再执行原有业务联动。
function handleVitalChange(value: VitalSignsValue, field: VitalSignField) {
  form.value.tmpNbr = value.tmpNbr;
  form.value.hrtRte = value.hrtRte;
  form.value.breNbr = value.breNbr;
  form.value.sbpupNbr = value.sbpupNbr;
  form.value.sbpdownNbr = value.sbpdownNbr;
  form.value.oxyNbr = value.oxyNbr;
  form.value.xt = value.xt;
  form.value.xtFlag = value.xtFlag;
  if (field === 'tmpNbr') handleTemperatureChange(value.tmpNbr ?? undefined);
  if (field === 'xtFlag') handleBloodGlucoseFlag(value.xtFlag);
}

// 按旧阈值判断危险生命体征，用于输入框红色提示和一级分诊建议。
function vitalDanger(type: 'tmpNbr' | 'sbpupNbr' | 'breNbr' | 'hrtRte' | 'oxyNbr') {
  const value = form.value[type];
  if (value === null) return false;
  if (type === 'tmpNbr') return value < 32 || value > 41;
  if (type === 'sbpupNbr') return value < 70 || value >= 220;
  if (type === 'breNbr') return value <= 8 || value >= 36;
  if (type === 'hrtRte') return value <= 40 || value >= 180;
  return form.value.cspgFlg === '1' ? value <= 90 : value < 85;
}

// 将设备返回值安全转换为可空数字，空值和非法值不会污染表单。
function nullableNumber(value: unknown) {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

// 清理体征采集重试计时器，并按需关闭本地硬件 WebSocket。
function stopVitalCollection(closeSocket = true) {
  if (vitalTimer !== undefined) window.clearInterval(vitalTimer);
  vitalTimer = undefined;
  vitalAttempts = 0;
  collectingVitals.value = false;
  if (closeSocket && vitalSocket) vitalSocket.close();
  if (closeSocket) vitalSocket = null;
}

// 把本地采集设备的旧字段映射为预检生命体征字段。
function applyVitalPayload(payload: Record<string, unknown>) {
  form.value.oxyNbr = nullableNumber(payload.SPO2);
  form.value.hrtRte = nullableNumber(payload.MB);
  form.value.sbpupNbr = nullableNumber(payload.SSY);
  form.value.sbpdownNbr = nullableNumber(payload.SZY);
}

// 处理 GC0301 返回的 AA 成功和 AE 失败消息，避免解析设备错误文本。
function handleVitalMessage(event: MessageEvent<string>) {
  const separator = event.data.indexOf('|');
  const status = separator >= 0 ? event.data.slice(0, separator) : event.data;
  const content = separator >= 0 ? event.data.slice(separator + 1) : '';
  if (status === 'AE') {
    stopVitalCollection();
    ElMessage.error(content || '体征采集失败');
    return;
  }
  if (status !== 'AA') return;
  try {
    applyVitalPayload(JSON.parse(content) as Record<string, unknown>);
    stopVitalCollection();
    ElMessage.success('体征采集成功');
  } catch {
    stopVitalCollection();
    ElMessage.error('体征采集设备返回的数据格式无效');
  }
}

// 向本地设备发送一次 GC0301 指令，最多按旧协议重试五次。
function sendVitalCommand() {
  if (!vitalSocket || vitalSocket.readyState !== WebSocket.OPEN) return;
  vitalSocket.send('GC0301');
  vitalAttempts += 1;
  if (vitalAttempts < 5) return;
  stopVitalCollection();
  ElMessage.error('体征采集超时，请检查本地设备服务');
}

// 连接医院本地体征采集服务；连接失败时明确提示，不生成模拟生命体征。
function collectVitals() {
  stopVitalCollection();
  collectingVitals.value = true;
  vitalSocket = new WebSocket('ws://127.0.0.1:50000');
  vitalSocket.onopen = () => {
    sendVitalCommand();
    vitalTimer = window.setInterval(sendVitalCommand, 2000);
  };
  vitalSocket.onmessage = handleVitalMessage;
  vitalSocket.onerror = () => {
    stopVitalCollection();
    ElMessage.error('未连接体征采集服务，请检查本地 50000 端口');
  };
}

// 页面卸载时关闭本地采集连接，避免重试计时器继续运行。
onBeforeUnmount(() => stopVitalCollection());
</script>

<template>
  <section class="vital-signs-section">
    <div class="section-tools">
      <h3>生命体征</h3>
      <ElButton type="warning" plain :icon="Odometer" :loading="collectingVitals" @click="collectVitals">体征采集</ElButton>
    </div>
    <VitalSigns :model-value="vitalValues" :visibility="vitalVisibility" :danger-fields="dangerFields" @change="handleVitalChange" />
    <div v-if="hasSuspectedHypertension && parameterVisible('sbpupNbr')" class="vital-warning"><ElCheckbox v-model="form.gxyFlag" true-value="1" false-value="0">疑似高血压</ElCheckbox></div>
    <div class="supplementary-row">
      <ElFormItem v-if="parameterVisible('modDes')" label="超时二次说明"><ElInput v-model="form.modDes" maxlength="500" placeholder="超时二次说明" /></ElFormItem>
      <ElFormItem v-if="parameterVisible('emgRemark')" label="备注"><ElInput v-model="form.emgRemark" maxlength="500" placeholder="备注" /></ElFormItem>
    </div>
  </section>
</template>

<style scoped>
.section-tools { display: flex; align-items: center; justify-content: space-between; margin-bottom: 7px; }
.section-tools h3 { margin: 0; padding-left: 7px; border-left: 3px solid #0c68d6; color: #405167; font-size: 12px; line-height: 16px; }
.vital-warning { display: flex; justify-content: flex-end; min-height: 24px; margin: 2px 0 3px; padding-right: 8px; }
.vital-warning :deep(.el-checkbox__label) { color: #d33b30; font-weight: 650; }
.supplementary-row { display: grid; grid-template-columns: repeat(2, minmax(240px, 1fr)); gap: 0 8px; }
:deep(emis-vital-signs) { width: 100%; --emis-primary: #0c68d6; }
@media (max-width: 1250px) {
  .supplementary-row { grid-template-columns: 1fr; }
}
</style>
