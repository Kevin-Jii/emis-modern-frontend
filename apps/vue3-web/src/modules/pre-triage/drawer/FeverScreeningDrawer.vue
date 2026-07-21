<script setup lang="ts">
import {computed, nextTick, reactive, ref, watch} from 'vue';
import type {AuthUser} from '@emis/shared-store';
import {EmisDrawer} from '@emis/ui-vue';
import {
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElDatePicker,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect,
  type FormInstance,
  type FormRules
} from 'element-plus';
import {
  preTriageOptionLabel,
  preTriageOptionValue,
  type PreTriageDictionaryOption,
  type PreTriageRegistrationInput
} from '../pre-triage-api';

type Props = {
  modelValue: boolean;
  data: PreTriageRegistrationInput;
  dictionaries: Record<string, PreTriageDictionaryOption[]>;
  user?: AuthUser | null;
};

type FeverDraft = Pick<PreTriageRegistrationInput,
  | 'ymQuBie'
  | 'registerId'
  | 'patientName'
  | 'patientIdentity'
  | 'patientBirthday'
  | 'patientPhone'
  | 'patientAge'
  | 'patientAgeUnit'
  | 'patientSexCod'
  | 'patientTemp'
  | 'lctzHxdZz'
  | 'lctzWcdZz'
  | 'lctzQtzzBm'
  | 'lctzQsttBz'
  | 'lxbxsYwjcglszzbl'
  | 'lxbxsJqywlsbljcs'
  | 'lxbxsJqywcgs'
  | 'lxbxsQjcs'
  | 'yscrbFlag'
  | 'fenzhenQx'
  | 'fenzhenQxQt'
  | 'registerDate'
  | 'precheckGh'
  | 'precheckName'
  | 'infectiousRemark'
>;

type SymptomField = 'lctzHxdZz' | 'lctzWcdZz' | 'lctzQtzzBm';
type ValidationCallback = (error?: string | Error) => void;

const props = defineProps<Props>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  confirm: [patch: Partial<PreTriageRegistrationInput>];
}>();

const formRef = ref<FormInstance>();
const validating = ref(false);
const respiratorySelections = ref<string[]>([]);
const gastrointestinalSelections = ref<string[]>([]);
const otherSymptomSelections = ref<string[]>([]);

// 生成符合后端旧契约的本地日期时间，避免 UTC 转换造成预检时间偏移。
function localDateTime() {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// 创建发热筛查草稿默认值，关闭抽屉时不会污染主登记表单。
function createEmptyDraft(): FeverDraft {
  return {
    ymQuBie: '2', registerId: '', patientName: '', patientIdentity: '', patientBirthday: '', patientPhone: '',
    patientAge: '', patientAgeUnit: '0', patientSexCod: '0', patientTemp: null,
    lctzHxdZz: '', lctzWcdZz: '', lctzQtzzBm: '4', lctzQsttBz: '0',
    lxbxsYwjcglszzbl: '0', lxbxsJqywlsbljcs: '0', lxbxsJqywcgs: '0', lxbxsQjcs: '0',
    yscrbFlag: '0', fenzhenQx: '1', fenzhenQxQt: '', registerDate: localDateTime(),
    precheckGh: '', precheckName: '', infectiousRemark: ''
  };
}

const draft = reactive<FeverDraft>(createEmptyDraft());

// 读取 AuthUser 的兼容字段，支持统一认证和旧用户字段命名。
function userText(...keys: string[]) {
  for (const key of keys) {
    const value = props.user?.[key];
    if (value !== null && value !== undefined && String(value).trim()) return String(value).trim();
  }
  return '';
}

// 将旧逗号分隔编码转换为去空、去重后的复选数组。
function splitCodes(value: string) {
  return [...new Set(value.split(',').map(code => code.trim()).filter(Boolean))];
}

// 按大小写不敏感方式合并字典分组，并按业务编码去重。
function dictionaryOptions(...aliases: string[]) {
  const acceptedKeys = new Set(aliases.map(alias => alias.toLowerCase()));
  const seen = new Set<string>();
  return Object.entries(props.dictionaries)
    .filter(([key]) => acceptedKeys.has(key.toLowerCase()))
    .flatMap(([, options]) => Array.isArray(options) ? options : [])
    .filter(option => {
      const value = preTriageOptionValue(option);
      if (!value || seen.has(value)) return false;
      seen.add(value);
      return true;
    });
}

// 返回抽屉当前显示状态。
function getVisible() {
  return props.modelValue;
}

// 将抽屉显示状态同步给父组件。
function setVisible(value: boolean) {
  emit('update:modelValue', value);
}

const visible = computed({get: getVisible, set: setVisible});

// 提取呼吸道症状字典。
const respiratoryOptions = computed(() => dictionaryOptions('CRB_PRECHECK_HXDZZ'));
// 提取胃肠道症状字典。
const gastrointestinalOptions = computed(() => dictionaryOptions('CRB_PRECHECK_CWDZZ'));
// 提取其他症状字典。
const otherSymptomOptions = computed(() => dictionaryOptions('CRB_PRECHECK_QTZZ'));
// 提取发热筛查分诊去向字典。
const destinationOptions = computed(() => dictionaryOptions('CRB_PRECHECK_FZQX'));
// 提取年龄单位字典，并允许项目未配置时使用旧固定单位。
const ageUnitOptions = computed(() => {
  const configured = dictionaryOptions('CST_AGE_COD');
  return configured.length ? configured : [
    {infocode: '0', info: '岁'}, {infocode: '1', info: '月'}, {infocode: '2', info: '天'}
  ];
});
// 提取性别字典，并允许项目未配置时使用旧固定选项。
const sexOptions = computed(() => {
  const configured = dictionaryOptions('CST_SEX_COD');
  return configured.length ? configured : [{infocode: '0', info: '男'}, {infocode: '1', info: '女'}];
});

// 校验年龄仅允许旧页面支持的非负整数格式。
function validateAge(_rule: unknown, value: unknown, callback: ValidationCallback) {
  const text = String(value ?? '').trim();
  if (text && !/^\+?\d+$/.test(text)) callback(new Error('年龄错误'));
  else callback();
}

// 校验体温为非负数且最多保留一位小数。
function validateTemperature(_rule: unknown, value: unknown, callback: ValidationCallback) {
  if (value === '' || value === null || value === undefined) {
    callback();
    return;
  }
  if (!/^\d+(?:\.\d)?$/.test(String(value))) callback(new Error('请输入正确的体温，保留1位小数'));
  else callback();
}

// 去向为编码 4 时强制填写其他诊室。
function validateOtherDestination(_rule: unknown, value: unknown, callback: ValidationCallback) {
  if (draft.fenzhenQx === '4' && !String(value ?? '').trim()) callback(new Error('请输入其他诊室'));
  else callback();
}

const rules: FormRules<FeverDraft> = {
  patientName: [{required: true, message: '请输入患者姓名', trigger: 'blur'}],
  patientSexCod: [{required: true, message: '请选择性别', trigger: 'change'}],
  patientAge: [{validator: validateAge, trigger: 'blur'}],
  patientTemp: [{validator: validateTemperature, trigger: 'blur'}],
  lctzHxdZz: [{required: true, message: '请选择呼吸道症状', trigger: 'change'}],
  lctzWcdZz: [{required: true, message: '请选择胃肠道症状', trigger: 'change'}],
  lctzQtzzBm: [{required: true, message: '请选择其他症状', trigger: 'change'}],
  lctzQsttBz: [{required: true, message: '请选择全身疼痛', trigger: 'change'}],
  lxbxsYwjcglszzbl: [{required: true, message: '请选择类似症状接触史', trigger: 'change'}],
  lxbxsJqywlsbljcs: [{required: true, message: '请选择类似病例接触史', trigger: 'change'}],
  lxbxsJqywcgs: [{required: true, message: '请选择近期出国（境）史', trigger: 'change'}],
  lxbxsQjcs: [{required: true, message: '请选择禽接触史', trigger: 'change'}],
  yscrbFlag: [{required: true, message: '请选择是否疑似传染病', trigger: 'change'}],
  fenzhenQx: [{required: true, message: '请选择分诊去向', trigger: 'change'}],
  fenzhenQxQt: [{validator: validateOtherDestination, trigger: 'blur'}],
  registerDate: [{required: true, message: '请选择预检日期', trigger: 'change'}],
  precheckGh: [{required: true, message: '请输入预检人员工号', trigger: 'blur'}],
  precheckName: [{required: true, message: '请输入预检人员姓名', trigger: 'blur'}]
};

// 将主登记及已保存筛查字段合并到草稿，已保存筛查值优先于患者基础信息。
function hydrateDraft() {
  const source = props.data;
  Object.assign(draft, createEmptyDraft(), {
    ymQuBie: source.ymQuBie || '2',
    registerId: source.registerId || '',
    patientName: source.patientName || source.cstNam,
    patientIdentity: source.patientIdentity || source.idNbr,
    patientBirthday: source.patientBirthday || source.bthDat,
    patientPhone: source.patientPhone || source.pheNbr,
    patientAge: source.patientAge || source.cstAge,
    patientAgeUnit: source.patientAgeUnit || source.cstAgeCod || '0',
    patientSexCod: source.patientSexCod || source.cstSexCod || '0',
    patientTemp: source.patientTemp ?? source.tmpNbr,
    lctzHxdZz: source.lctzHxdZz || '',
    lctzWcdZz: source.lctzWcdZz || '',
    lctzQtzzBm: source.lctzQtzzBm || '4',
    lctzQsttBz: source.lctzQsttBz || '0',
    lxbxsYwjcglszzbl: source.lxbxsYwjcglszzbl || '0',
    lxbxsJqywlsbljcs: source.lxbxsJqywlsbljcs || '0',
    lxbxsJqywcgs: source.lxbxsJqywcgs || '0',
    lxbxsQjcs: source.lxbxsQjcs || '0',
    yscrbFlag: source.yscrbFlag || '0',
    fenzhenQx: source.fenzhenQx || '1',
    fenzhenQxQt: source.fenzhenQxQt || '',
    registerDate: source.registerDate || localDateTime(),
    precheckGh: source.precheckGh || userText('employeeNo', 'empNo', 'userName'),
    precheckName: source.precheckName || userText('empName', 'realName', 'nickName', 'userName'),
    infectiousRemark: source.infectiousRemark || ''
  });
  respiratorySelections.value = splitCodes(draft.lctzHxdZz);
  gastrointestinalSelections.value = splitCodes(draft.lctzWcdZz);
  otherSymptomSelections.value = splitCodes(draft.lctzQtzzBm);
  void nextTick(() => formRef.value?.clearValidate());
}

// 根据旧规则处理“无”与其他症状互斥，保留用户最后一次有效选择。
function normalizeExclusiveSelection(values: unknown[], noneCode: string, previous: string) {
  const selected = [...new Set(values.map(value => String(value)))];
  if (!selected.includes(noneCode)) return selected;
  if (previous === noneCode) return selected.filter(value => value !== noneCode);
  return [noneCode];
}

// 同步三组症状复选值，并分别应用编码 3、3、4 的“无”互斥规则。
function handleSymptomChange(field: SymptomField, values: unknown[]) {
  const noneCode = field === 'lctzQtzzBm' ? '4' : '3';
  const selected = normalizeExclusiveSelection(values, noneCode, draft[field]);
  draft[field] = selected.join(',');
  if (field === 'lctzHxdZz') respiratorySelections.value = selected;
  else if (field === 'lctzWcdZz') gastrointestinalSelections.value = selected;
  else otherSymptomSelections.value = selected;
  formRef.value?.validateField(field).catch(() => undefined);
}

// 根据出生日期计算周岁、月龄或日龄，并同步年龄单位。
function calculatePatientAge(value: string) {
  if (!value) {
    draft.patientAge = '';
    draft.patientAgeUnit = '0';
    return;
  }
  const timestamp = new Date(`${value}T00:00:00`).getTime();
  const days = Math.floor((Date.now() - timestamp) / 86400000);
  if (!Number.isFinite(days) || days < 0) return;
  if (days >= 365) {
    draft.patientAge = String(Math.floor(days / 365));
    draft.patientAgeUnit = '0';
  } else if (days >= 30) {
    draft.patientAge = String(Math.floor(days / 30));
    draft.patientAgeUnit = '1';
  } else {
    draft.patientAge = String(days);
    draft.patientAgeUnit = '2';
  }
}

// 从 15 位或 18 位身份证号提取出生日期，并触发年龄联动。
function deriveBirthdayFromIdentity() {
  const identity = draft.patientIdentity.trim();
  const rawBirthday = identity.length === 15 ? `19${identity.slice(6, 12)}` : identity.length === 18 ? identity.slice(6, 14) : '';
  if (!/^\d{8}$/.test(rawBirthday)) return;
  const birthday = rawBirthday.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');
  const parsed = new Date(`${birthday}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return;
  draft.patientBirthday = birthday;
  calculatePatientAge(birthday);
}

// 处理生日选择并刷新年龄和年龄单位。
function handleBirthdayChange(value: string | null) {
  calculatePatientAge(value || '');
}

// 切换分诊去向时清空不再适用的其他诊室，并刷新条件校验。
function handleDestinationChange(value: string) {
  if (value !== '4') draft.fenzhenQxQt = '';
  void nextTick(() => formRef.value?.validateField('fenzhenQxQt').catch(() => undefined));
}

// 关闭发热筛查抽屉且不提交草稿。
function closeDrawer() {
  visible.value = false;
}

// 校验完整筛查表单，并仅通过 confirm 将字段补丁回写主登记。
async function confirmDrawer() {
  validating.value = true;
  try {
    await formRef.value?.validate();
    emit('confirm', {...draft});
    visible.value = false;
  } catch {
    // Element Plus 已在对应字段展示校验结果。
  } finally {
    validating.value = false;
  }
}

// 响应抽屉开关，打开时始终从最新主登记数据重新回显。
function handleVisibilityChange(value: boolean) {
  if (value) hydrateDraft();
  else formRef.value?.clearValidate();
}

// 监听父组件控制的显示状态，保证每次打开都获得最新患者和筛查数据。
watch(() => props.modelValue, handleVisibilityChange, {immediate: true});
</script>

<template>
  <EmisDrawer
    v-model="visible"
    title="发热及传染病预检"
    size="min(720px, 96vw)"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
  >
    <ElForm ref="formRef" :model="draft" :rules="rules" class="fever-form" label-width="92px" size="small">
      <section class="form-section">
        <h3>患者信息</h3>
        <div class="form-grid patient-grid">
          <ElFormItem label="患者姓名" prop="patientName"><ElInput v-model="draft.patientName" /></ElFormItem>
          <ElFormItem label="身份证号" prop="patientIdentity"><ElInput v-model="draft.patientIdentity" @blur="deriveBirthdayFromIdentity" /></ElFormItem>
          <ElFormItem label="出生日期" prop="patientBirthday"><ElDatePicker v-model="draft.patientBirthday" type="date" value-format="YYYY-MM-DD" @change="handleBirthdayChange" /></ElFormItem>
          <ElFormItem label="联系电话" prop="patientPhone"><ElInput v-model="draft.patientPhone" /></ElFormItem>
          <ElFormItem label="年龄" prop="patientAge">
            <div class="age-inputs"><ElInput v-model="draft.patientAge" /><ElSelect v-model="draft.patientAgeUnit"><ElOption v-for="option in ageUnitOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></div>
          </ElFormItem>
          <ElFormItem label="性别" prop="patientSexCod"><ElSelect v-model="draft.patientSexCod"><ElOption v-for="option in sexOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
          <ElFormItem label="体温" prop="patientTemp"><ElInputNumber v-model="draft.patientTemp" :precision="1" :step="0.1" :controls="false" /><span class="unit">℃</span></ElFormItem>
        </div>
      </section>

      <section class="form-section">
        <h3>症状筛查</h3>
        <ElFormItem label="呼吸道症状" prop="lctzHxdZz" class="wide-item">
          <ElCheckboxGroup :model-value="respiratorySelections" class="option-list" @change="handleSymptomChange('lctzHxdZz', $event)"><ElCheckbox v-for="option in respiratoryOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup>
        </ElFormItem>
        <ElFormItem label="胃肠道症状" prop="lctzWcdZz" class="wide-item">
          <ElCheckboxGroup :model-value="gastrointestinalSelections" class="option-list" @change="handleSymptomChange('lctzWcdZz', $event)"><ElCheckbox v-for="option in gastrointestinalOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup>
        </ElFormItem>
        <ElFormItem label="其他症状" prop="lctzQtzzBm" class="wide-item">
          <ElCheckboxGroup :model-value="otherSymptomSelections" class="option-list" @change="handleSymptomChange('lctzQtzzBm', $event)"><ElCheckbox v-for="option in otherSymptomOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup>
        </ElFormItem>
        <ElFormItem label="全身疼痛" prop="lctzQsttBz"><ElRadioGroup v-model="draft.lctzQsttBz"><ElRadio value="1">是</ElRadio><ElRadio value="0">否</ElRadio></ElRadioGroup></ElFormItem>
      </section>

      <section class="form-section">
        <h3>流行病学史</h3>
        <div class="history-list">
          <ElFormItem label="接触过类似症状病例" prop="lxbxsYwjcglszzbl"><ElRadioGroup v-model="draft.lxbxsYwjcglszzbl"><ElRadio value="1">有</ElRadio><ElRadio value="0">无</ElRadio></ElRadioGroup></ElFormItem>
          <ElFormItem label="近期类似病例接触史" prop="lxbxsJqywlsbljcs"><ElRadioGroup v-model="draft.lxbxsJqywlsbljcs"><ElRadio value="1">有</ElRadio><ElRadio value="0">无</ElRadio></ElRadioGroup></ElFormItem>
          <ElFormItem label="近期出国（境）史" prop="lxbxsJqywcgs"><ElRadioGroup v-model="draft.lxbxsJqywcgs"><ElRadio value="1">有</ElRadio><ElRadio value="0">无</ElRadio></ElRadioGroup></ElFormItem>
          <ElFormItem label="禽接触史" prop="lxbxsQjcs"><ElRadioGroup v-model="draft.lxbxsQjcs"><ElRadio value="1">有</ElRadio><ElRadio value="0">无</ElRadio></ElRadioGroup></ElFormItem>
          <ElFormItem label="疑似传染病" prop="yscrbFlag"><ElRadioGroup v-model="draft.yscrbFlag"><ElRadio value="1">是</ElRadio><ElRadio value="0">否</ElRadio></ElRadioGroup></ElFormItem>
        </div>
      </section>

      <section class="form-section last-section">
        <h3>分诊登记</h3>
        <div class="form-grid">
          <ElFormItem label="分诊去向" prop="fenzhenQx"><ElSelect v-model="draft.fenzhenQx" @change="handleDestinationChange"><ElOption v-for="option in destinationOptions" :key="preTriageOptionValue(option)" :label="preTriageOptionLabel(option)" :value="preTriageOptionValue(option)" /></ElSelect></ElFormItem>
          <ElFormItem label="其他诊室" prop="fenzhenQxQt"><ElInput v-model="draft.fenzhenQxQt" :disabled="draft.fenzhenQx !== '4'" /></ElFormItem>
          <ElFormItem label="预检日期" prop="registerDate"><ElDatePicker v-model="draft.registerDate" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem>
          <ElFormItem label="预检人员" prop="precheckGh"><ElInput v-model="draft.precheckGh" placeholder="工号" /></ElFormItem>
          <ElFormItem label="人员姓名" prop="precheckName"><ElInput v-model="draft.precheckName" placeholder="姓名" /></ElFormItem>
          <ElFormItem label="备注" prop="infectiousRemark" class="remark-item"><ElInput v-model="draft.infectiousRemark" type="textarea" :rows="2" maxlength="500" show-word-limit /></ElFormItem>
        </div>
      </section>
    </ElForm>

    <template #footer>
      <div class="drawer-footer"><ElButton :disabled="validating" @click="closeDrawer">取消</ElButton><ElButton type="primary" :loading="validating" @click="confirmDrawer">确定</ElButton></div>
    </template>
  </EmisDrawer>
</template>

<style scoped>
.fever-form { margin: -10px -4px; color: #303133; }
.form-section { padding: 8px 0 5px; border-bottom: 1px solid #e4e7ed; }
.last-section { border-bottom: 0; }
.form-section h3 { margin: 0 0 8px; padding-left: 8px; border-left: 3px solid #0c68d6; font-size: 13px; font-weight: 650; line-height: 16px; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; }
.patient-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.fever-form :deep(.el-form-item) { margin-bottom: 7px; }
.fever-form :deep(.el-form-item__label) { height: auto; padding-right: 7px; color: #5e6b7b; font-size: 11px; line-height: 28px; }
.fever-form :deep(.el-form-item__content) { min-width: 0; }
.fever-form :deep(.el-input-number), .fever-form :deep(.el-date-editor), .fever-form :deep(.el-select) { width: 100%; }
.age-inputs { display: grid; width: 100%; grid-template-columns: minmax(0, 1fr) 76px; gap: 5px; }
.unit { margin-left: 5px; color: #606266; font-size: 11px; }
.wide-item { padding: 2px 0; }
.option-list { display: flex; min-height: 28px; align-items: center; flex-wrap: wrap; gap: 2px 14px; }
.option-list :deep(.el-checkbox), .history-list :deep(.el-radio) { height: 26px; margin: 0; }
.option-list :deep(.el-checkbox__label), .history-list :deep(.el-radio__label) { padding-left: 5px; font-size: 11px; }
.history-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; }
.history-list :deep(.el-form-item__label) { width: 142px !important; }
.remark-item { grid-column: 1 / -1; }
.drawer-footer { display: flex; justify-content: flex-end; gap: 8px; }
@media (max-width: 640px) {
  .form-grid, .patient-grid, .history-list { grid-template-columns: 1fr; }
  .remark-item { grid-column: auto; }
}
</style>
