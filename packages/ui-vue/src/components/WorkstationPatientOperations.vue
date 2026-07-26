<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElDatePicker,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElLoading,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTree
} from 'element-plus';
import type { CheckedInfo, FilterNodeMethodFunction, TreeInstance, TreeNodeData } from 'element-plus';
import { Back, Download, Printer, Search } from '@element-plus/icons-vue';
import EmisDrawer from './EmisDrawer.vue';
import TemperatureSheet from './TemperatureSheet.vue';
import {
  WorkstationPatientController,
  type WorkstationPatientBed,
  type WorkstationPatientDepartment,
  type WorkstationPatientDictionaries,
  type WorkstationPatientDirectoryActionKey,
  type WorkstationPatientDirectoryFilters,
  type WorkstationPatientDirectoryRow,
  type WorkstationPatientHealthEducation,
  type WorkstationPatientHealthEducationCatalog,
  type WorkstationPatientHealthEducationCatalogNode,
  type WorkstationPatientOutcome,
  type WorkstationPatientRecord,
  type WorkstationPatientRegistrationDetail,
  type WorkstationPatientRole,
  type WorkstationPatientStatistics,
  type WorkstationPatientUser,
  type WorkstationPatientVitalSign
} from './workstation-patient-controller';
import type {WorkstationPatientVariantOverride} from './workstation-patient-variants';

type OperationKey = Exclude<WorkstationPatientDirectoryActionKey, 'order-entry'> | 'statistics';
type ImmediateActionKey = 'delete-patient' | 'green-channel';
type RegistrationForm = {
  vstCad: string; binganhao: string; sqlInpatientNum: string; cstNam: string; cstSexCod: string;
  idNbr: string; pheNbr: string; cstAdr: string; bthDat: string; cstAge: string; cstAgeCod: string;
  emgDat: string; emgDepCod: string; emgFkCod: string; preDgnCod: string; hisYsZd: string;
  cstDspCod: string; arvChlCod: string; cmpPsnCod: string; nrsSco: string; chkLvlCod: string;
  emgAreCod: string; doctorName: string; emgRemark: string;
};

const props = withDefaults(defineProps<{
  role: WorkstationPatientRole;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  hospitalCode?: string | number;
  variantConfig?: WorkstationPatientVariantOverride;
  dictionaries?: WorkstationPatientDictionaries;
}>(), {
  accessToken: '',
  hospitalCode: 0,
  variantConfig: () => ({}),
  dictionaries: () => ({})
});

const emit = defineEmits<{ changed: [] }>();
const vLoading = ElLoading.directive;
const controller = computed(() => new WorkstationPatientController({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}, {
  role: props.role,
  hospitalCode: props.hospitalCode,
  variantConfig: props.variantConfig
}));

const visible = ref(false);
const activeOperation = ref<OperationKey>();
const patient = ref<WorkstationPatientDirectoryRow>();
const loading = ref(false);
const saving = ref(false);
const exporting = ref(false);
const errorMessage = ref('');
const bedLoadMessage = ref('');
const departmentLoadMessage = ref('');
const registrationDetail = ref<WorkstationPatientRegistrationDetail>();
const outcomes = ref<WorkstationPatientOutcome[]>([]);
const records = ref<WorkstationPatientRecord[]>([]);
const vitalSigns = ref<WorkstationPatientVitalSign[]>([]);
const healthEducation = ref<WorkstationPatientHealthEducation[]>([]);
const healthEducationCatalog = ref<WorkstationPatientHealthEducationCatalog>({ tree: [], options: {} });
const visitHistory = ref<WorkstationPatientDirectoryRow[]>([]);
const runtimeDictionaries = ref<WorkstationPatientDictionaries>({});
const beds = ref<WorkstationPatientBed[]>([]);
const departments = ref<WorkstationPatientDepartment[]>([]);
const statistics = ref<WorkstationPatientStatistics>();
const statisticsFilters = ref<WorkstationPatientDirectoryFilters>();
const selectedBedId = ref('');
const signerEmployeeNo = ref('');
const signerOptions = ref<WorkstationPatientUser[]>([]);
const signerLoading = ref(false);
const educationFilterText = ref('');
const educationItemNames = ref('');
const educationObjectValues = ref<string[]>([]);
const educationContentValues = ref<string[]>([]);
const educationMethodValues = ref<string[]>([]);
const educationTreeRef = ref<TreeInstance>();

const editForm = reactive<RegistrationForm>(emptyRegistrationForm());
const outcomeForm = reactive({
  sqlDat: '', cstDspCod: '', ksdm: '', bedId: '', sqlInpatientNum: '', binganhao: '',
  cstHzqxCod: '', emgDepCod: '', sqlDes: '', zyCode: '', abnId: '', sqlRemark: '', remark: '',
  jbzdDes: '', ryzdXy: '', sqlNurNbr: '', receiveNur: '', doctorQm: '', czqkFlag: 0,
  czqkInfo: [] as string[], cstRosc: '', qgcg: ''
});
const consultationForm = reactive({
  cstDat: '', hzfs: '', hzTopic: '', cstDepCod: '', cstDepName: '', cstTzDat: '',
  cstComm: '', jbzdDes: ''
});
const educationForm = reactive({
  eduDat: '', eduCont: '', eduItem: '', eduObj: '', eduTime: '', eduMethod: '', eduRes: '', eduOther: ''
});
const temperatureRange = ref<[string, string]>(['', '']);
const temperatureView = ref<'list' | 'sheet'>('list');
const selectedTemperatureRecord = ref<WorkstationPatientVitalSign>();

const titleMap: Record<OperationKey, string> = {
  'edit-information': '修改患者信息',
  'delete-patient': '删除患者',
  'sign-patient': '患者审签',
  'nursing-management': '护理管理',
  'document-management': '文书管理',
  'temperature-sheet': '体温单',
  'outcome-register': '转归登记',
  'outcome-record': '转归记录',
  'consultation-register': '会诊登记',
  'temporary-order': '临时医嘱单',
  'long-term-order': '长期医嘱单',
  'bed-allocation': '调配床位',
  'wristband-print': '腕带打印',
  'health-education': '健康宣教',
  'medical-order-print': '医嘱打印',
  'patient-overview': '患者一览',
  'green-channel': '绿色通道',
  'visit-history': '历史就诊',
  'exam-results': '检查检验结果',
  statistics: '患者类型统计'
};
const operationTitle = computed(() => activeOperation.value ? titleMap[activeOperation.value] : '患者业务');
const features = computed(() => controller.value.features());
const currentBed = computed(() => beds.value.find(item => String(item.emgSeq) === String(patient.value?.emgSeq)));
const availableBeds = computed(() => {
  const current = currentBed.value;
  if (!current) return [];
  return beds.value.filter(item => String(item.type) === String(current.type)
    && !item.emgSeq
    && String(item.bedid) !== String(current.bedid));
});
const outcomeBedTypes: Record<string, { type: string; label: string }> = {
  '6': { type: '291', label: '留抢床位' },
  '11': { type: '290', label: '留观床位' },
  '1': { type: '292', label: '复苏床位' },
  '19': { type: '293', label: '发热留观床位' }
};
const outcomeBedConfig = computed(() => outcomeBedTypes[outcomeForm.cstDspCod]);
const outcomeRequiresBed = computed(() => Boolean(outcomeBedConfig.value));
const outcomeBeds = computed(() => {
  const config = outcomeBedConfig.value;
  if (!config) return [];
  return beds.value.filter(item => String(item.type) === config.type
    && (!item.emgSeq || String(item.emgSeq) === String(patient.value?.emgSeq)));
});
const isInpatientOutcome = computed(() => ['2', '20', '21'].includes(outcomeForm.cstDspCod));
const statisticsTypes = computed(() => statistics.value?.types || []);
const consultationMethods = computed(() => dictionaryOptions('HZDJ_HZFS', 'hzdj_hzfs'));
const disposalOptions = computed(() => dictionaryOptions('YJDJ_CZQK_COD', 'yjdj_czqk_cod'));
const transferredHospitalOptions = computed(() => dictionaryOptions('ZGZY', 'zgzy'));
const operationDictionaries = computed<WorkstationPatientDictionaries>(() => ({
  ...runtimeDictionaries.value,
  ...props.dictionaries
}));

function emptyRegistrationForm(): RegistrationForm {
  return {
    vstCad: '', binganhao: '', sqlInpatientNum: '', cstNam: '', cstSexCod: '', idNbr: '', pheNbr: '',
    cstAdr: '', bthDat: '', cstAge: '', cstAgeCod: '', emgDat: '', emgDepCod: '', emgFkCod: '',
    preDgnCod: '', hisYsZd: '', cstDspCod: '', arvChlCod: '', cmpPsnCod: '', nrsSco: '',
    chkLvlCod: '', emgAreCod: '', doctorName: '', emgRemark: ''
  };
}

function text(value: unknown) {
  return value === undefined || value === null ? '' : String(value);
}

function nowText() {
  const date = new Date();
  const part = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())} ${part(date.getHours())}:${part(date.getMinutes())}:${part(date.getSeconds())}`;
}

function dateText(date: Date) {
  const part = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
}

function dictionaryOptions(...keys: string[]) {
  return keys.flatMap(key => operationDictionaries.value[key] || []).filter((option, index, all) => {
    const value = controller.value.optionValue(option);
    return value && all.findIndex(candidate => controller.value.optionValue(candidate) === value) === index;
  });
}

function hasDictionary(...keys: string[]) {
  return keys.some(key => (operationDictionaries.value[key] || []).length > 0);
}

async function ensureOperationDictionaries(action: OperationKey) {
  const requiredKeys = action === 'edit-information' || action === 'outcome-register'
    ? ['CST_DSP_COD', 'brqx', 'fzbrqx', 'LQ_ZG_CS_PX']
    : [];
  if (!requiredKeys.length || hasDictionary(...requiredKeys)) return;
  runtimeDictionaries.value = await controller.value.listDictionaries();
  if (!hasDictionary(...requiredKeys)) {
    throw new Error('患者转归字典未配置');
  }
}

function fieldValue(row: Record<string, unknown>, ...keys: string[]) {
  const fields = row.fields && typeof row.fields === 'object' ? row.fields as Record<string, unknown> : {};
  const sources = [row, fields];
  for (const key of keys) {
    for (const source of sources) {
      if (source[key] !== undefined && source[key] !== null && text(source[key]) !== '') return text(source[key]);
      const actual = Object.keys(source).find(item => item.toLowerCase() === key.toLowerCase());
      if (actual && source[actual] !== undefined && source[actual] !== null) return text(source[actual]);
    }
  }
  return '';
}

function patientBedName(source = patient.value) {
  if (!source) return '';
  return text(source.lgBedNam || source.lqBedNam || source.fssBedNam || source.bedNum || source.emgBed);
}

function patientAge(source = patient.value) {
  if (!source) return '';
  return `${text(source.cstAge)}${text(source.cstAgeCodeNam) || (source.cstAge ? '岁' : '')}`;
}

function setError(error: unknown, fallback: string) {
  errorMessage.value = errorText(error, fallback);
}

function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

function resetState() {
  errorMessage.value = '';
  bedLoadMessage.value = '';
  departmentLoadMessage.value = '';
  registrationDetail.value = undefined;
  outcomes.value = [];
  records.value = [];
  vitalSigns.value = [];
  temperatureView.value = 'list';
  selectedTemperatureRecord.value = undefined;
  healthEducation.value = [];
  healthEducationCatalog.value = { tree: [], options: {} };
  visitHistory.value = [];
  beds.value = [];
  departments.value = [];
  statistics.value = undefined;
  selectedBedId.value = '';
  signerEmployeeNo.value = '';
  signerOptions.value = [];
  resetEducationDraft();
}

async function open(action: WorkstationPatientDirectoryActionKey, target: WorkstationPatientDirectoryRow) {
  patient.value = target;
  if (action === 'order-entry') return;
  if (action === 'delete-patient' || action === 'green-channel') {
    await runImmediateAction(action, target);
    return;
  }
  if (action === 'wristband-print' || action === 'medical-order-print') {
    await createPrint(action, target);
    return;
  }
  activeOperation.value = action;
  resetState();
  visible.value = true;
  await loadOperation();
}

async function openStatistics(filters: WorkstationPatientDirectoryFilters) {
  activeOperation.value = 'statistics';
  patient.value = undefined;
  statisticsFilters.value = { ...filters };
  resetState();
  visible.value = true;
  await loadOperation();
}

async function runImmediateAction(action: ImmediateActionKey, target: WorkstationPatientDirectoryRow) {
  const labels: Record<ImmediateActionKey, readonly [string, string]> = {
    'delete-patient': ['删除患者', `删除“${target.cstNam || '当前患者'}”后将从工作站列表移除，并释放其床位，是否继续？`],
    'green-channel': ['绿色通道', `确认${String(target.grnChl) === '1' ? '关闭' : '开通'}“${target.cstNam || '当前患者'}”的绿色通道吗？`]
  };
  const config = labels[action];
  try {
    await ElMessageBox.confirm(config[1], config[0], {
      type: action === 'delete-patient' ? 'warning' : 'info',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  try {
    if (action === 'delete-patient') await controller.value.deletePatient(target);
    else await controller.value.updateGreenChannel(target, String(target.grnChl) !== '1');
    ElMessage.success(action === 'delete-patient' ? '删除成功' : '绿色通道状态已更新');
    emit('changed');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '患者操作失败');
  }
}

async function loadOperation() {
  const action = activeOperation.value;
  if (!action) return;
  loading.value = true;
  errorMessage.value = '';
  try {
    await ensureOperationDictionaries(action);
    if (action === 'statistics') {
      if (!statisticsFilters.value) throw new Error('缺少统计筛选条件');
      statistics.value = await controller.value.patientStatistics(statisticsFilters.value);
    } else if (!patient.value?.emgSeq) {
      throw new Error('当前患者缺少有效 emgSeq');
    } else if (action === 'sign-patient') {
      await searchSigners('');
    } else if (action === 'edit-information') {
      registrationDetail.value = await controller.value.registrationDetail(patient.value.emgSeq);
      const fields = registrationDetail.value.fields || {};
      const values = emptyRegistrationForm();
      (Object.keys(values) as Array<keyof RegistrationForm>).forEach(key => { values[key] = text(fields[key]); });
      Object.assign(editForm, values);
    } else if (action === 'outcome-register') {
      Object.assign(outcomeForm, {
        sqlDat: nowText(), cstDspCod: '', ksdm: '', bedId: '', sqlInpatientNum: text(patient.value.sqlInpatientNum),
        binganhao: text(patient.value.binganhao), cstHzqxCod: text(patient.value.cstHzqx),
        emgDepCod: text(patient.value.emgDepCod), sqlDes: '', zyCode: '', abnId: '', sqlRemark: '', remark: '',
        jbzdDes: text(patient.value.hisYsZd), ryzdXy: '', sqlNurNbr: '', receiveNur: '', doctorQm: '',
        czqkFlag: 0, czqkInfo: [], cstRosc: '', qgcg: ''
      });
      const [bedResult, departmentResult] = await Promise.allSettled([
        controller.value.listBeds('2'),
        controller.value.listDepartments()
      ]);
      if (bedResult.status === 'fulfilled') {
        beds.value = bedResult.value;
      } else {
        bedLoadMessage.value = errorText(bedResult.reason, '床位数据加载失败');
      }
      if (departmentResult.status === 'fulfilled') {
        departments.value = departmentResult.value.rows;
      } else {
        departmentLoadMessage.value = errorText(departmentResult.reason, '科室数据加载失败');
      }
    } else if (action === 'outcome-record') {
      outcomes.value = await controller.value.listOutcomes(patient.value.emgSeq);
    } else if (action === 'temporary-order' || action === 'long-term-order') {
      const page = await controller.value.listOrders(patient.value.emgSeq, action === 'temporary-order' ? 'temporary' : 'long');
      records.value = page.rows;
    } else if (action === 'temperature-sheet') {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 6);
      temperatureRange.value = [dateText(start), dateText(end)];
      await queryTemperature();
    } else if (action === 'bed-allocation') {
      beds.value = await controller.value.listBeds('2');
    } else if (action === 'health-education') {
      resetEducationDraft();
      const [catalog, educationRows] = await Promise.all([
        controller.value.healthEducationCatalog(),
        controller.value.listHealthEducation(patient.value.emgSeq)
      ]);
      healthEducationCatalog.value = catalog;
      healthEducation.value = educationRows;
    } else if (action === 'visit-history') {
      visitHistory.value = await controller.value.listVisitHistory(patient.value.emgSeq);
    } else if (action === 'exam-results') {
      records.value = (await controller.value.listExamResults(patient.value.emgSeq)).rows;
    } else if (action === 'consultation-register') {
      Object.assign(consultationForm, {
        cstDat: nowText(), hzfs: '', hzTopic: '', cstDepCod: '', cstDepName: '', cstTzDat: nowText(),
        cstComm: '', jbzdDes: text(patient.value.hisYsZd || patient.value.preDgnCod)
      });
      const [page, departmentPage] = await Promise.all([
        controller.value.listConsultations(patient.value.emgSeq), controller.value.listDepartments()
      ]);
      records.value = page.rows;
      departments.value = departmentPage.rows;
    }
  } catch (error) {
    setError(error, `${operationTitle.value}加载失败`);
  } finally {
    loading.value = false;
  }
}

async function searchSigners(condition: string) {
  signerLoading.value = true;
  try {
    signerOptions.value = await controller.value.searchUsers(condition);
  } catch (error) {
    setError(error, '质控签名人员查询失败');
    signerOptions.value = [];
  } finally {
    signerLoading.value = false;
  }
}

async function saveSignature() {
  if (!patient.value || !signerEmployeeNo.value) {
    ElMessage.warning('请选择质控签名人员');
    return;
  }
  saving.value = true;
  errorMessage.value = '';
  try {
    await controller.value.signPatient(patient.value, signerEmployeeNo.value);
    ElMessage.success('审签成功');
    visible.value = false;
    emit('changed');
  } catch (error) {
    setError(error, '患者审签失败');
  } finally {
    saving.value = false;
  }
}

async function saveRegistration() {
  if (!patient.value?.emgSeq || !registrationDetail.value) return;
  if (!editForm.cstNam.trim() || !editForm.emgDat.trim() || !editForm.cstAge.trim()) {
    ElMessage.warning('姓名、预检时间和年龄不能为空');
    return;
  }
  saving.value = true;
  errorMessage.value = '';
  try {
    const fields = { ...(registrationDetail.value.fields || {}), ...editForm };
    registrationDetail.value = await controller.value.saveRegistration(
      patient.value.emgSeq,
      registrationDetail.value.version || 0,
      fields
    );
    ElMessage.success('患者信息已保存');
    visible.value = false;
    emit('changed');
  } catch (error) {
    setError(error, '患者信息保存失败');
  } finally {
    saving.value = false;
  }
}

function selectOutcomeBed(value: string) {
  const bed = beds.value.find(item => String(item.bedid) === String(value));
  outcomeForm.bedId = value;
  if (!bed) outcomeForm.bedId = '';
}

function changeOutcome() {
  outcomeForm.ksdm = '';
  outcomeForm.bedId = '';
  outcomeForm.sqlDes = '';
  outcomeForm.zyCode = '';
  outcomeForm.sqlInpatientNum = '';
}

function selectTransferredHospital(value: string) {
  outcomeForm.zyCode = value;
  const option = transferredHospitalOptions.value.find(item => controller.value.optionValue(item) === value);
  outcomeForm.sqlDes = option ? controller.value.optionLabel(option) : '';
}

async function saveOutcome() {
  if (!patient.value?.emgSeq) return;
  if (!outcomeForm.sqlDat || !outcomeForm.cstDspCod) {
    ElMessage.warning('请选择转归时间和转归');
    return;
  }
  if (isInpatientOutcome.value && !outcomeForm.ksdm) {
    if (departmentLoadMessage.value) {
      ElMessage.warning('科室数据加载失败，暂不能登记住院转归');
    } else if (!departments.value.length) {
      ElMessage.warning('未查询到可用科室，暂不能登记住院转归');
    } else {
      ElMessage.warning('住院转归必须选择科室');
    }
    return;
  }
  if (outcomeForm.cstDspCod === '13' && !outcomeForm.sqlDes.trim()) {
    ElMessage.warning('转院时必须填写医院');
    return;
  }
  if (outcomeRequiresBed.value && bedLoadMessage.value) {
    ElMessage.warning('床位数据加载失败，暂不能登记当前转归');
    return;
  }
  if (outcomeRequiresBed.value && !outcomeBeds.value.length) {
    ElMessage.warning(`暂无可用${outcomeBedConfig.value?.label || '床位'}，请先在床位卡中维护库存`);
    return;
  }
  if (outcomeRequiresBed.value && !outcomeForm.bedId) {
    ElMessage.warning(`当前转归必须选择${outcomeBedConfig.value?.label || '床位'}`);
    return;
  }
  const bed = beds.value.find(item => String(item.bedid) === outcomeForm.bedId);
  if (outcomeRequiresBed.value && !bed) {
    ElMessage.warning('所选床位已变更，请重新选择');
    outcomeForm.bedId = '';
    return;
  }
  saving.value = true;
  errorMessage.value = '';
  try {
    await controller.value.createOutcome(patient.value.emgSeq, {
      version: Number(patient.value.version),
      sqlDat: outcomeForm.sqlDat,
      cstDspCod: outcomeForm.cstDspCod,
      ksdm: outcomeForm.ksdm,
      cstHzqxCod: outcomeForm.cstHzqxCod,
      emgDepCod: outcomeForm.emgDepCod,
      bedId: bed ? Number(bed.bedid) : 0,
      bedVersion: bed ? Number(bed.version) : 0,
      sqlInpatientNum: outcomeForm.sqlInpatientNum,
      binganhao: outcomeForm.binganhao,
      sqlDes: outcomeForm.sqlDes,
      zyCode: outcomeForm.zyCode,
      abnId: outcomeForm.abnId,
      sqlRemark: outcomeForm.sqlRemark,
      remark: outcomeForm.remark,
      jbzdDes: outcomeForm.jbzdDes,
      ryzdXy: outcomeForm.ryzdXy,
      sqlNurNbr: outcomeForm.sqlNurNbr,
      receiveNur: outcomeForm.receiveNur,
      doctorQm: outcomeForm.doctorQm,
      czqkFlag: outcomeForm.czqkFlag,
      czqkInfo: outcomeForm.czqkFlag === 1 ? outcomeForm.czqkInfo.join(',') : '',
      cstRosc: outcomeForm.cstRosc,
      qgcg: outcomeForm.qgcg
    });
    ElMessage.success('转归登记成功');
    visible.value = false;
    emit('changed');
  } catch (error) {
    setError(error, '转归登记失败');
  } finally {
    saving.value = false;
  }
}

function selectConsultationDepartment(value: string) {
  consultationForm.cstDepCod = value;
  consultationForm.cstDepName = departments.value.find(item => String(item.comno || item.id) === value)?.comcname || '';
}

async function saveConsultation() {
  if (!patient.value?.emgSeq) return;
  if (!consultationForm.cstDat || !consultationForm.cstDepCod || !consultationForm.cstTzDat) {
    ElMessage.warning('日期、会诊科室和通知时间不能为空');
    return;
  }
  saving.value = true;
  errorMessage.value = '';
  try {
    await controller.value.createConsultation(patient.value.emgSeq, { ...consultationForm });
    ElMessage.success('会诊登记已新增');
    const page = await controller.value.listConsultations(patient.value.emgSeq);
    records.value = page.rows;
    Object.assign(consultationForm, { hzTopic: '', cstComm: '', cstDat: nowText(), cstTzDat: nowText() });
  } catch (error) {
    setError(error, '会诊登记保存失败');
  } finally {
    saving.value = false;
  }
}

async function queryTemperature() {
  if (!patient.value?.emgSeq) return;
  loading.value = true;
  errorMessage.value = '';
  try {
    vitalSigns.value = await controller.value.listTemperature(
      patient.value.emgSeq,
      temperatureRange.value[0],
      temperatureRange.value[1]
    );
  } catch (error) {
    setError(error, '体温单查询失败');
  } finally {
    loading.value = false;
  }
}

function temperatureSourceLabel(row: WorkstationPatientVitalSign) {
  return fieldValue(row, 'source', 'dataSource', 'sourceType') || '查看体温单';
}

function openTemperatureSheet(row: WorkstationPatientVitalSign) {
  selectedTemperatureRecord.value = row;
  temperatureView.value = 'sheet';
}

function showTemperatureList() {
  temperatureView.value = 'list';
  selectedTemperatureRecord.value = undefined;
}

async function moveBed() {
  if (!patient.value || !currentBed.value || !selectedBedId.value) return;
  const target = beds.value.find(item => String(item.bedid) === selectedBedId.value);
  if (!target) return;
  saving.value = true;
  errorMessage.value = '';
  try {
    await controller.value.moveBed(patient.value, currentBed.value, target);
    ElMessage.success('床位调配成功');
    visible.value = false;
    emit('changed');
  } catch (error) {
    setError(error, '床位调配失败');
  } finally {
    saving.value = false;
  }
}

function educationOptions(key: 'jynr' | 'jyff' | 'jyxg' | 'jysj' | 'jydx') {
  return healthEducationCatalog.value.options[key] || [];
}

function resetEducationDraft() {
  Object.assign(educationForm, {
    eduDat: nowText(), eduCont: '', eduItem: '', eduObj: '', eduTime: '', eduMethod: '', eduRes: '', eduOther: ''
  });
  educationFilterText.value = '';
  educationItemNames.value = '';
  educationObjectValues.value = [];
  educationContentValues.value = [];
  educationMethodValues.value = [];
  educationTreeRef.value?.setCheckedKeys([]);
}

function filterEducationTree(value: string) {
  educationFilterText.value = value;
  educationTreeRef.value?.filter(value);
}

const educationTreeFilter: FilterNodeMethodFunction = (value, data) => {
  const node = data as WorkstationPatientHealthEducationCatalogNode;
  const condition = text(value);
  return !condition || node.label.includes(condition);
};

function selectEducationItems(
  _node: TreeNodeData,
  state: CheckedInfo
) {
  const keys = [...new Set([...state.checkedKeys, ...state.halfCheckedKeys].map(String))]
    .filter(key => key !== '00100');
  const nodes = state.checkedNodes as WorkstationPatientHealthEducationCatalogNode[];
  const leaves = nodes.filter(node => !node.children?.length && node.id !== '00100');
  educationForm.eduItem = keys.join(',');
  educationItemNames.value = leaves.map(node => node.label).join(',');
  educationForm.eduOther = leaves.map(node => node.content.trim()).filter(Boolean).join('\n');
}

function syncEducationSelections() {
  if (educationOptions('jydx').length) educationForm.eduObj = educationObjectValues.value.join(',');
  if (educationOptions('jynr').length) educationForm.eduCont = educationContentValues.value.join(',');
  if (educationOptions('jyff').length) educationForm.eduMethod = educationMethodValues.value.join(',');
}

async function saveHealthEducation() {
  if (!patient.value?.emgSeq) return;
  syncEducationSelections();
  const required = [educationForm.eduDat, educationForm.eduCont, educationForm.eduObj, educationForm.eduTime, educationForm.eduMethod, educationForm.eduRes];
  if (required.some(value => !value.trim())) {
    ElMessage.warning('请填写教育时间、内容、对象、时机、方法和效果评价');
    return;
  }
  saving.value = true;
  errorMessage.value = '';
  try {
    await controller.value.createHealthEducation(patient.value.emgSeq, { ...educationForm });
    ElMessage.success('健康宣教已新增');
    healthEducation.value = await controller.value.listHealthEducation(patient.value.emgSeq);
    resetEducationDraft();
  } catch (error) {
    setError(error, '健康宣教保存失败');
  } finally {
    saving.value = false;
  }
}

async function removeHealthEducation(row: WorkstationPatientHealthEducation) {
  if (!patient.value?.emgSeq) return;
  try {
    await ElMessageBox.confirm('确认删除这条健康宣教记录吗？', '删除健康宣教', { type: 'warning' });
  } catch {
    return;
  }
  try {
    await controller.value.deleteHealthEducation(patient.value.emgSeq, row);
    ElMessage.success('健康宣教已删除');
    healthEducation.value = await controller.value.listHealthEducation(patient.value.emgSeq);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '健康宣教删除失败');
  }
}

function escapeHtml(value: unknown) {
  return text(value).replace(/[&<>'"]/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  }[character] || character));
}

async function createPrint(action: 'wristband-print' | 'medical-order-print', target: WorkstationPatientDirectoryRow) {
  const popup = window.open('', '_blank', 'popup,width=900,height=760');
  if (!popup) {
    ElMessage.error('浏览器阻止了打印窗口，请允许弹出窗口后重试');
    return;
  }
  popup.document.write('<p style="font:14px sans-serif;padding:24px">正在生成打印任务...</p>');
  try {
    const job = await controller.value.createPrintJob(
      target.emgSeq || '',
      action === 'wristband-print' ? 'WRISTBAND' : 'MEDICAL_ORDER'
    );
    const payloadPatient = job.payload?.patient && typeof job.payload.patient === 'object'
      ? job.payload.patient as WorkstationPatientDirectoryRow
      : target;
    const orderRows = Array.isArray(job.payload?.orders) ? job.payload.orders as WorkstationPatientRecord[] : [];
    const title = action === 'wristband-print' ? '急诊患者腕带' : '急诊患者医嘱单';
    const body = action === 'wristband-print'
      ? `<div class="wristband"><h1>${escapeHtml(payloadPatient.cstNam)}</h1><p>性别：${escapeHtml(payloadPatient.cstSexCodName)}</p><p>年龄：${escapeHtml(patientAge(payloadPatient))}</p><p>就诊卡：${escapeHtml(payloadPatient.vstCad)}</p><p>分级：${escapeHtml(payloadPatient.emgDepCodName)}</p><p>床位：${escapeHtml(patientBedName(payloadPatient) || '-')}</p></div>`
      : `<h1>${title}</h1><p>姓名：${escapeHtml(payloadPatient.cstNam)}　就诊卡：${escapeHtml(payloadPatient.vstCad)}　床位：${escapeHtml(patientBedName(payloadPatient) || '-')}</p><table><thead><tr><th>开始时间</th><th>医嘱内容</th><th>医师签名</th><th>执行时间</th><th>护士签名</th><th>备注</th></tr></thead><tbody>${orderRows.map(row => `<tr><td>${escapeHtml(fieldValue(row, 'openDate', 'occurredAt'))} ${escapeHtml(fieldValue(row, 'openTime'))}</td><td>${escapeHtml(orderContent(row))}</td><td>${escapeHtml(fieldValue(row, 'physicianName'))}</td><td>${escapeHtml(fieldValue(row, 'hszxsj', 'startTime'))}</td><td>${escapeHtml(fieldValue(row, 'executeUserName', 'zxhsmc'))}</td><td>${escapeHtml(fieldValue(row, 'beizhu', 'remark'))}</td></tr>`).join('')}</tbody></table>`;
    popup.document.open();
    popup.document.write(`<title>${escapeHtml(title)}</title><style>body{font:14px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:24px;color:#111}h1{font-size:22px;text-align:center}.wristband{width:360px;border:2px solid #111;padding:14px}.wristband h1{text-align:left;margin:0 0 8px}p{margin:5px 0}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #555;padding:6px;text-align:left}</style>${body}`);
    popup.document.close();
    popup.focus();
    popup.print();
    ElMessage.success(`打印任务 ${job.printJobId} 已生成`);
  } catch (error) {
    popup.close();
    ElMessage.error(error instanceof Error ? error.message : '打印任务生成失败');
  }
}

function orderContent(row: WorkstationPatientRecord) {
  return [fieldValue(row, 'orderName'), fieldValue(row, 'drugQuanName'), fieldValue(row, 'ypyf'), fieldValue(row, 'frequName')]
    .filter(Boolean).join(' ');
}

function printCurrentRecords() {
  if (!patient.value) return;
  const popup = window.open('', '_blank', 'popup,width=1000,height=760');
  if (!popup) {
    ElMessage.error('浏览器阻止了打印窗口，请允许弹出窗口后重试');
    return;
  }
  popup.document.write(`<title>${escapeHtml(operationTitle.value)}</title><style>body{font:13px/1.55 sans-serif;padding:20px}h1{text-align:center;font-size:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #555;padding:5px}</style><h1>${escapeHtml(operationTitle.value)}</h1><p>姓名：${escapeHtml(patient.value.cstNam)}　科别：${escapeHtml(patient.value.emgFkCodName)}　入室日期：${escapeHtml(patient.value.rgDate || patient.value.rqDate)}　床位：${escapeHtml(patientBedName())}</p><table><thead><tr><th>开始时间</th><th>医嘱内容</th><th>医师签名</th><th>执行时间</th><th>护士签名</th><th>备注</th></tr></thead><tbody>${records.value.map(row => `<tr><td>${escapeHtml(fieldValue(row, 'openDate', 'occurredAt'))} ${escapeHtml(fieldValue(row, 'openTime'))}</td><td>${escapeHtml(orderContent(row))}</td><td>${escapeHtml(fieldValue(row, 'physicianName'))}</td><td>${escapeHtml(fieldValue(row, 'hszxsj', 'startTime', 'finishTime'))}</td><td>${escapeHtml(fieldValue(row, 'executeUserName', 'zxhsmc', 'hushiname'))}</td><td>${escapeHtml(fieldValue(row, 'beizhu', 'remark'))}</td></tr>`).join('')}</tbody></table>`);
  popup.document.close();
  popup.focus();
  popup.print();
}

function csvCell(value: unknown) {
  return `"${text(value).replace(/"/g, '""')}"`;
}

async function exportStatistics() {
  if (!statisticsFilters.value) return;
  exporting.value = true;
  try {
    const rows = await controller.value.listAllPatients(statisticsFilters.value);
    const columns: Array<[keyof WorkstationPatientDirectoryRow, string]> = [
      ['emgDat', '预检日期'], ['vstCad', '就诊卡号'], ['cstNam', '姓名'], ['cstSexCodName', '性别'],
      ['cstAge', '年龄'], ['emgDepCodName', '分级'], ['emgFkCodName', '分科'], ['cstDspCodNameNew', '转归'],
      ['sqlDat', '转归时间'], ['preDgnCod', '初步印象'], ['hisYsZd', '医生诊断'], ['preUsrNam', '分诊护士'],
      ['doctorName', '负责医生'], ['shenqianrName', '审签人']
    ];
    const content = [columns.map(([, label]) => csvCell(label)).join(','), ...rows.map(row => columns.map(([key]) => csvCell(row[key])).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `患者统计明细-${dateText(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '统计明细导出失败');
  } finally {
    exporting.value = false;
  }
}

defineExpose({ open, openStatistics });
</script>

<template>
  <EmisDrawer v-model="visible" :title="operationTitle" size="min(1180px, 96vw)" append-to-body destroy-on-close>
    <div v-loading="loading" class="patient-operation-body">
      <section v-if="patient" class="patient-context-strip">
        <strong>{{ patient.cstNam || '未记录姓名' }}</strong>
        <span>{{ patient.cstSexCodName || '/' }}</span>
        <span>{{ patientAge() || '/' }}</span>
        <span>就诊卡：{{ patient.vstCad || '/' }}</span>
        <span>科别：{{ patient.emgFkCodName || '/' }}</span>
        <span>床位：{{ patientBedName() || '/' }}</span>
      </section>
      <ElAlert v-if="errorMessage" type="error" show-icon :closable="false" :title="errorMessage" />

      <ElForm v-if="activeOperation === 'sign-patient'" class="operation-form narrow-form" label-position="top"
        size="small">
        <ElFormItem label="质控签名" required>
          <ElSelect v-model="signerEmployeeNo" filterable remote reserve-keyword clearable :loading="signerLoading"
            :remote-method="searchSigners" placeholder="输入姓名或工号检索">
            <ElOption v-for="signer in signerOptions" :key="String(signer.userId)"
              :label="signer.realName || signer.userName || signer.employeeNo" :value="signer.employeeNo">
              <span>{{ signer.realName || signer.userName || signer.employeeNo }}</span>
              <small class="signer-option-meta">{{ signer.employeeNo }} {{ signer.departmentName }}</small>
            </ElOption>
          </ElSelect>
        </ElFormItem>
      </ElForm>

      <ElForm v-else-if="activeOperation === 'edit-information'" class="operation-form form-grid-3" label-position="top"
        size="small">
        <ElFormItem label="就诊卡号">
          <ElInput v-model="editForm.vstCad" />
        </ElFormItem>
        <ElFormItem label="病历号">
          <ElInput v-model="editForm.binganhao" />
        </ElFormItem>
        <ElFormItem label="住院号">
          <ElInput v-model="editForm.sqlInpatientNum" />
        </ElFormItem>
        <ElFormItem label="姓名" required>
          <ElInput v-model="editForm.cstNam" />
        </ElFormItem>
        <ElFormItem label="性别">
          <ElSelect v-model="editForm.cstSexCod">
            <ElOption label="男" value="0" />
            <ElOption label="女" value="1" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="身份证号">
          <ElInput v-model="editForm.idNbr" />
        </ElFormItem>
        <ElFormItem label="联系电话">
          <ElInput v-model="editForm.pheNbr" />
        </ElFormItem>
        <ElFormItem label="出生日期">
          <ElDatePicker v-model="editForm.bthDat" type="date" value-format="YYYY-MM-DD" />
        </ElFormItem>
        <ElFormItem label="年龄" required>
          <ElInput v-model="editForm.cstAge"><template #append>{{ editForm.cstAgeCod === '1' ? '月' : editForm.cstAgeCod
            === '2' ? '天' : '岁' }}</template>
          </ElInput>
        </ElFormItem>
        <ElFormItem label="年龄单位">
          <ElSelect v-model="editForm.cstAgeCod">
            <ElOption label="岁" value="0" />
            <ElOption label="月" value="1" />
            <ElOption label="天" value="2" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="预检时间" required>
          <ElDatePicker v-model="editForm.emgDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
        </ElFormItem>
        <ElFormItem label="预检分级">
          <ElSelect v-model="editForm.emgDepCod">
            <ElOption label="一级" value="0" />
            <ElOption label="二级" value="1" />
            <ElOption label="三级" value="2" />
            <ElOption label="四级" value="3" />
            <ElOption label="四级 B" value="4" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="分科">
          <ElSelect v-model="editForm.emgFkCod" filterable>
            <ElOption v-for="option in dictionaryOptions('fenke', 'FENKE')" :key="controller.optionValue(option)"
              :label="controller.optionLabel(option)" :value="controller.optionValue(option)" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="病人去向">
          <ElSelect v-model="editForm.cstDspCod" filterable>
            <ElOption v-for="option in dictionaryOptions('CST_DSP_COD', 'brqx', 'fzbrqx')"
              :key="controller.optionValue(option)" :label="controller.optionLabel(option)"
              :value="controller.optionValue(option)" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="到院方式">
          <ElSelect v-model="editForm.arvChlCod" filterable>
            <ElOption v-for="option in dictionaryOptions('dyfs', 'ARV_CHL_COD')" :key="controller.optionValue(option)"
              :label="controller.optionLabel(option)" :value="controller.optionValue(option)" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="陪送人员">
          <ElInput v-model="editForm.cmpPsnCod" />
        </ElFormItem>
        <ElFormItem label="NRS 评分">
          <ElInput v-model="editForm.nrsSco" />
        </ElFormItem>
        <ElFormItem label="检伤分类">
          <ElInput v-model="editForm.chkLvlCod" />
        </ElFormItem>
        <ElFormItem label="急诊分区">
          <ElInput v-model="editForm.emgAreCod" />
        </ElFormItem>
        <ElFormItem label="负责医生">
          <ElInput v-model="editForm.doctorName" />
        </ElFormItem>
        <ElFormItem class="span-3" label="家庭地址">
          <ElInput v-model="editForm.cstAdr" />
        </ElFormItem>
        <ElFormItem class="span-3" label="初步印象">
          <ElInput v-model="editForm.preDgnCod" type="textarea" :rows="2" />
        </ElFormItem>
        <ElFormItem class="span-3" label="医生诊断">
          <ElInput v-model="editForm.hisYsZd" type="textarea" :rows="2" />
        </ElFormItem>
        <ElFormItem class="span-3" label="备注">
          <ElInput v-model="editForm.emgRemark" type="textarea" :rows="2" />
        </ElFormItem>
      </ElForm>

      <ElForm v-else-if="activeOperation === 'outcome-register'" class="operation-form form-grid-2" label-position="top"
        size="small">
        <ElFormItem label="转归时间" required>
          <ElDatePicker v-model="outcomeForm.sqlDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
        </ElFormItem>
        <ElFormItem label="转归" required placeholder="333">
          <ElSelect v-model="outcomeForm.cstDspCod" filterable @change="changeOutcome">
            <ElOption v-for="option in dictionaryOptions('CST_DSP_COD', 'brqx', 'fzbrqx')"
              :key="controller.optionValue(option)" :label="controller.optionLabel(option)"
              :value="controller.optionValue(option)" />
          </ElSelect>
        </ElFormItem>
        <ElAlert v-if="outcomeRequiresBed && bedLoadMessage" class="span-2 dependency-alert" type="warning" show-icon
          :closable="false" :title="`${bedLoadMessage}；暂不能登记需要床位的转归`" />
        <ElAlert v-else-if="outcomeRequiresBed && !outcomeBeds.length" class="span-2 dependency-alert" type="warning"
          show-icon :closable="false" :title="`暂无可用${outcomeBedConfig?.label || '床位'}，请先在床位卡中维护库存`" />
        <ElFormItem v-if="outcomeRequiresBed" :label="outcomeBedConfig?.label || '床位'" required>
          <ElSelect :model-value="outcomeForm.bedId" clearable
            :disabled="Boolean(bedLoadMessage) || !outcomeBeds.length"
            :placeholder="bedLoadMessage ? '床位数据加载失败' : outcomeBeds.length ? `请选择${outcomeBedConfig?.label || '床位'}` : `暂无可用${outcomeBedConfig?.label || '床位'}`"
            @update:model-value="selectOutcomeBed">
            <ElOption v-for="bed in outcomeBeds" :key="String(bed.bedid)"
              :label="`${bed.bedPlace || ''}${bed.bedPlace ? '-' : ''}${bed.bedNum}`" :value="String(bed.bedid)" />
          </ElSelect>
        </ElFormItem>
        <ElAlert v-if="isInpatientOutcome && departmentLoadMessage" class="span-2 dependency-alert" type="warning"
          show-icon :closable="false" :title="`${departmentLoadMessage}；住院转归需在科室数据恢复后登记`" />
        <ElAlert v-else-if="isInpatientOutcome && !departments.length" class="span-2 dependency-alert" type="warning"
          show-icon :closable="false" title="未查询到可用科室；住院转归需先配置科室数据" />
        <ElFormItem v-if="isInpatientOutcome" label="科室" required>
          <ElSelect v-model="outcomeForm.ksdm" filterable
            :disabled="Boolean(departmentLoadMessage) || !departments.length"
            :placeholder="departmentLoadMessage ? '科室数据加载失败' : departments.length ? '请选择科室' : '暂无可用科室'">
            <ElOption v-for="department in departments" :key="String(department.id)" :label="department.comcname"
              :value="department.comno || String(department.id)" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem v-if="isInpatientOutcome" label="住院号">
          <ElInput v-model="outcomeForm.sqlInpatientNum" />
        </ElFormItem>
        <ElFormItem v-if="isInpatientOutcome" label="护送护士">
          <ElInput v-model="outcomeForm.sqlNurNbr" />
        </ElFormItem>
        <ElFormItem v-if="isInpatientOutcome" label="医生">
          <ElInput v-model="outcomeForm.doctorQm" />
        </ElFormItem>
        <ElFormItem v-if="isInpatientOutcome" label="接收护士">
          <ElInput v-model="outcomeForm.receiveNur" />
        </ElFormItem>
        <ElFormItem label="病历号">
          <ElInput v-model="outcomeForm.binganhao" />
        </ElFormItem>
        <ElFormItem v-if="outcomeForm.cstDspCod === '13'" label="转入医院" required>
          <ElSelect v-if="features.outcome.transferredHospitalControl === 'dictionary' && transferredHospitalOptions.length"
            :model-value="outcomeForm.zyCode" clearable @update:model-value="selectTransferredHospital">
            <ElOption v-for="option in transferredHospitalOptions" :key="controller.optionValue(option)"
              :label="controller.optionLabel(option)" :value="controller.optionValue(option)" />
          </ElSelect>
          <ElInput v-else v-model="outcomeForm.sqlDes" />
        </ElFormItem>
        <ElFormItem v-if="features.outcome.showDeathDiagnosis && outcomeForm.cstDspCod === '4'" label="死亡诊断">
          <ElInput v-model="outcomeForm.sqlDes" />
        </ElFormItem>
        <ElFormItem class="span-2" label="诊断">
          <ElInput v-model="outcomeForm.jbzdDes" type="textarea" :rows="2" />
        </ElFormItem>
        <ElFormItem class="span-2" label="诊断编码">
          <ElInput v-model="outcomeForm.ryzdXy" />
        </ElFormItem>
        <ElFormItem class="span-2" label="备注">
          <ElInput v-model="outcomeForm.sqlRemark" type="textarea" :rows="2" />
        </ElFormItem>
        <ElFormItem v-if="features.outcome.showDisposal" class="span-2" label="处置情况">
          <ElCheckbox v-model="outcomeForm.czqkFlag" :true-value="1" :false-value="0">已处置</ElCheckbox>
        </ElFormItem>
        <ElFormItem v-if="features.outcome.showDisposal && outcomeForm.czqkFlag === 1" class="span-2" label="处置内容">
          <ElCheckboxGroup v-model="outcomeForm.czqkInfo">
            <ElCheckbox v-for="option in disposalOptions" :key="controller.optionValue(option)"
              :value="controller.optionValue(option)">{{ controller.optionLabel(option) }}</ElCheckbox>
          </ElCheckboxGroup>
        </ElFormItem>
        <ElFormItem v-if="features.outcome.showRemark" class="span-2" label="转归备注">
          <ElInput v-model="outcomeForm.remark" type="textarea" :rows="2" />
        </ElFormItem>
        <ElFormItem v-if="features.outcome.showRosc" label="ROSC">
          <ElRadioGroup v-model="outcomeForm.cstRosc">
            <ElRadio value="1">符合</ElRadio>
            <ElRadio value="2">不符合</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem v-if="features.outcome.showIntubation" label="气管插管">
          <ElRadioGroup v-model="outcomeForm.qgcg">
            <ElRadio value="1">符合</ElRadio>
            <ElRadio value="2">不符合</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
      </ElForm>

      <section v-else-if="activeOperation === 'outcome-record'" class="record-section">
        <ElTable :data="outcomes" border stripe height="520" empty-text="暂无转归记录">
          <ElTableColumn type="index" label="#" width="48" />
          <ElTableColumn prop="sqlDat" label="转归日期" min-width="190" show-overflow-tooltip />
          <ElTableColumn prop="sqlStaCod" label="转归状态" min-width="90" />
          <ElTableColumn prop="sqlDepCod" label="转归科室" min-width="100" />
          <ElTableColumn prop="sqlBed" label="床位" width="80" />
          <ElTableColumn prop="sqlInpatientNum" label="住院号" min-width="100" />
          <ElTableColumn prop="sqlDes" label="转归医院" min-width="110" />
          <ElTableColumn prop="sqlNurNam" label="护士" width="90" />
          <ElTableColumn prop="sqlRemark" label="备注" min-width="130" />
          <ElTableColumn v-if="features.outcome.showRemark" prop="remark" label="转归备注" min-width="130" />
        </ElTable>
      </section>

      <section v-else-if="activeOperation === 'temporary-order' || activeOperation === 'long-term-order'"
        class="record-section">
        <div class="section-toolbar"><span>共 {{ records.length }} 条医嘱</span>
          <ElButton type="primary" :icon="Printer" @click="printCurrentRecords">打印</ElButton>
        </div>
        <ElTable :data="records" border stripe height="500" empty-text="暂无医嘱记录">
          <ElTableColumn label="开始日期" min-width="150"><template #default="{ row }">{{ fieldValue(row, 'openDate',
            'occurredAt') }} {{ fieldValue(row, 'openTime') }}</template>
          </ElTableColumn>
          <ElTableColumn :label="activeOperation === 'temporary-order' ? '临时医嘱内容' : '长期医嘱内容'" min-width="260"><template
              #default="{ row }">{{ orderContent(row) }}</template></ElTableColumn>
          <ElTableColumn label="医师签名" width="100"><template #default="{ row }">{{ fieldValue(row, 'physicianName')
              }}</template>
          </ElTableColumn>
          <ElTableColumn label="执行时间" min-width="150"><template #default="{ row }">{{ fieldValue(row, 'hszxsj',
            'startTime') }}</template></ElTableColumn>
          <ElTableColumn label="完成时间" min-width="150"><template #default="{ row }">{{ fieldValue(row, 'finishTime',
            'endTime') }}</template></ElTableColumn>
          <ElTableColumn label="护士签名" width="100"><template #default="{ row }">{{ fieldValue(row, 'executeUserName',
            'zxhsmc', 'hushiname') }}</template></ElTableColumn>
          <ElTableColumn label="备注" min-width="130"><template #default="{ row }">{{ fieldValue(row, 'beizhu', 'remark')
              }}</template></ElTableColumn>
        </ElTable>
      </section>

      <section v-else-if="activeOperation === 'temperature-sheet'" class="record-section">
        <div class="section-toolbar temperature-section-toolbar">
          <div class="temperature-query-controls">
            <ElDatePicker v-model="temperatureRange" type="daterange" value-format="YYYY-MM-DD" range-separator="-"
              start-placeholder="开始日期" end-placeholder="结束日期" />
            <ElButton type="primary" :icon="Search" @click="queryTemperature">查询</ElButton>
          </div>
          <ElButton v-if="temperatureView === 'sheet'" text :icon="Back" @click="showTemperatureList">返回列表</ElButton>
        </div>
        <ElTable v-if="temperatureView === 'list'" :data="vitalSigns" border stripe height="500" empty-text="暂无体温及生命体征记录">
          <ElTableColumn prop="recordedAt" label="记录时间" min-width="160" />
          <ElTableColumn prop="temperature" label="体温(℃)" width="90" />
          <ElTableColumn prop="pulse" label="脉搏" width="80" />
          <ElTableColumn prop="heartRate" label="心率" width="80" />
          <ElTableColumn prop="respiratoryRate" label="呼吸" width="80" />
          <ElTableColumn label="血压" width="110"><template #default="{ row }">{{ row.systolicPressure || '-' }}/{{
            row.diastolicPressure || '-' }}</template></ElTableColumn>
          <ElTableColumn prop="oxygenSaturation" label="血氧(%)" width="90" />
          <ElTableColumn prop="painScore" label="疼痛" width="75" />
          <ElTableColumn prop="intake" label="入量" width="80" />
          <ElTableColumn prop="output" label="出量" width="80" />
          <ElTableColumn prop="weight" label="体重" width="80" />
          <ElTableColumn label="数据来源" min-width="120">
            <template #default="{ row }">
              <ElButton link type="primary" title="查看体温单" @click="openTemperatureSheet(row)">{{ temperatureSourceLabel(row) }}</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
        <TemperatureSheet
          v-else
          :patient="patient"
          :records="vitalSigns"
          :start-date="temperatureRange[0] || ''"
          :end-date="temperatureRange[1] || ''"
          :focus-record="selectedTemperatureRecord"
        />
      </section>

      <ElForm v-else-if="activeOperation === 'bed-allocation'" class="operation-form narrow-form" label-position="top"
        size="small">
        <ElAlert v-if="!currentBed" type="warning" :closable="false" show-icon title="当前患者没有已分配床位，请先通过转归登记安排床位" />
        <ElFormItem label="患者姓名">
          <ElInput :model-value="patient?.cstNam || ''" disabled />
        </ElFormItem>
        <ElFormItem label="当前床位">
          <ElInput
            :model-value="currentBed ? `${currentBed.bedPlace || ''}${currentBed.bedPlace ? '-' : ''}${currentBed.bedNum}` : '未分配'"
            disabled />
        </ElFormItem>
        <ElFormItem label="可调配床位" required>
          <ElSelect v-model="selectedBedId" :disabled="!currentBed" placeholder="请选择同病区空床">
            <ElOption v-for="bed in availableBeds" :key="String(bed.bedid)"
              :label="`${bed.bedPlace || ''}${bed.bedPlace ? '-' : ''}${bed.bedNum}`" :value="String(bed.bedid)" />
          </ElSelect>
        </ElFormItem>
      </ElForm>

      <section v-else-if="activeOperation === 'health-education'" class="record-section split-operation">
        <div class="education-editor">
          <aside class="education-catalog">
            <ElInput :model-value="educationFilterText" clearable placeholder="检索宣教项目" :prefix-icon="Search"
              @update:model-value="filterEducationTree" />
            <ElTree v-if="healthEducationCatalog.tree.length" ref="educationTreeRef" node-key="id" show-checkbox
              check-on-click-node :data="healthEducationCatalog.tree"
              :props="{ children: 'children', label: 'label', disabled: 'disabled' }"
              :filter-node-method="educationTreeFilter" @check="selectEducationItems" />
            <ElEmpty v-else description="未配置健康宣教项目" :image-size="72" />
          </aside>
          <ElForm class="operation-form education-form" label-position="top" size="small">
            <ElFormItem label="教育对象" required>
              <ElCheckboxGroup v-if="educationOptions('jydx').length" v-model="educationObjectValues">
                <ElCheckbox v-for="option in educationOptions('jydx')" :key="controller.optionValue(option)"
                  :value="controller.optionValue(option)">{{ controller.optionLabel(option) }}</ElCheckbox>
              </ElCheckboxGroup>
              <ElInput v-else v-model="educationForm.eduObj" />
            </ElFormItem>
            <ElFormItem label="教育时机" required>
              <ElRadioGroup v-if="educationOptions('jysj').length" v-model="educationForm.eduTime">
                <ElRadio v-for="option in educationOptions('jysj')" :key="controller.optionValue(option)"
                  :value="controller.optionValue(option)">{{ controller.optionLabel(option) }}</ElRadio>
              </ElRadioGroup>
              <ElInput v-else v-model="educationForm.eduTime" />
            </ElFormItem>
            <ElFormItem label="教育内容" required>
              <ElCheckboxGroup v-if="educationOptions('jynr').length" v-model="educationContentValues">
                <ElCheckbox v-for="option in educationOptions('jynr')" :key="controller.optionValue(option)"
                  :value="controller.optionValue(option)">{{ controller.optionLabel(option) }}</ElCheckbox>
              </ElCheckboxGroup>
              <ElInput v-else v-model="educationForm.eduCont" type="textarea" :rows="2" />
            </ElFormItem>
            <ElFormItem label="教育方法" required>
              <ElCheckboxGroup v-if="educationOptions('jyff').length" v-model="educationMethodValues">
                <ElCheckbox v-for="option in educationOptions('jyff')" :key="controller.optionValue(option)"
                  :value="controller.optionValue(option)">{{ controller.optionLabel(option) }}</ElCheckbox>
              </ElCheckboxGroup>
              <ElInput v-else v-model="educationForm.eduMethod" />
            </ElFormItem>
            <ElFormItem label="效果评价" required>
              <ElRadioGroup v-if="educationOptions('jyxg').length" v-model="educationForm.eduRes">
                <ElRadio v-for="option in educationOptions('jyxg')" :key="controller.optionValue(option)"
                  :value="controller.optionValue(option)">{{ controller.optionLabel(option) }}</ElRadio>
              </ElRadioGroup>
              <ElInput v-else v-model="educationForm.eduRes" />
            </ElFormItem>
            <ElFormItem label="教育时间" required>
              <ElDatePicker v-model="educationForm.eduDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
            </ElFormItem>
            <ElFormItem label="项目">
              <ElInput :model-value="educationItemNames" readonly placeholder="从左侧选择宣教项目" />
            </ElFormItem>
            <ElFormItem label="备注">
              <ElInput v-model="educationForm.eduOther" type="textarea" :rows="3" />
            </ElFormItem>
            <div class="form-actions">
              <ElButton type="primary" :loading="saving" @click="saveHealthEducation">新增宣教记录</ElButton>
            </div>
          </ElForm>
        </div>
        <ElTable :data="healthEducation" border stripe height="310" empty-text="暂无健康宣教记录">
          <ElTableColumn type="index" label="#" width="48" />
          <ElTableColumn prop="eduDat" label="教育时间" min-width="155" />
          <ElTableColumn prop="eduCont" label="教育内容" min-width="180" show-overflow-tooltip />
          <ElTableColumn prop="eduItem" label="教育项目" min-width="120" />
          <ElTableColumn prop="eduObj" label="教育对象" width="100" />
          <ElTableColumn prop="eduTime" label="教育时机" min-width="110" />
          <ElTableColumn prop="eduMethod" label="教育方法" min-width="110" />
          <ElTableColumn prop="eduRes" label="效果评价" min-width="110" />
          <ElTableColumn prop="eduOther" label="备注" min-width="130" />
          <ElTableColumn fixed="right" label="操作" width="70"><template #default="{ row }">
              <ElButton link type="danger" @click="removeHealthEducation(row)">删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </section>

      <section v-else-if="activeOperation === 'consultation-register'" class="record-section split-operation">
        <ElForm class="operation-form form-grid-2" label-position="top" size="small">
          <ElFormItem label="日期" required>
            <ElDatePicker v-model="consultationForm.cstDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
          </ElFormItem>
          <ElFormItem label="通知时间" required>
            <ElDatePicker v-model="consultationForm.cstTzDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" />
          </ElFormItem>
          <ElFormItem label="会诊方式">
            <ElSelect v-if="consultationMethods.length" v-model="consultationForm.hzfs">
              <ElOption v-for="option in consultationMethods" :key="controller.optionValue(option)"
                :label="controller.optionLabel(option)" :value="controller.optionValue(option)" />
            </ElSelect>
            <ElInput v-else v-model="consultationForm.hzfs" />
          </ElFormItem>
          <ElFormItem label="会诊科室" required>
            <ElSelect :model-value="consultationForm.cstDepCod" filterable
              @update:model-value="selectConsultationDepartment">
              <ElOption v-for="department in departments" :key="String(department.id)" :label="department.comcname"
                :value="department.comno || String(department.id)" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem class="span-2" label="诊断">
            <ElInput v-model="consultationForm.jbzdDes" />
          </ElFormItem>
          <ElFormItem class="span-2" label="会诊主题">
            <ElInput v-model="consultationForm.hzTopic" />
          </ElFormItem>
          <ElFormItem class="span-2" label="会诊意见">
            <ElInput v-model="consultationForm.cstComm" type="textarea" :rows="2" />
          </ElFormItem>
          <div class="span-2 form-actions">
            <ElButton type="primary" :loading="saving" @click="saveConsultation">新增会诊登记</ElButton>
          </div>
        </ElForm>
        <ElTable :data="records" border stripe height="275" empty-text="暂无会诊登记">
          <ElTableColumn label="日期" min-width="155"><template #default="{ row }">{{ fieldValue(row, 'sqDate', 'CSTDAT',
            'occurredAt') }}</template></ElTableColumn>
          <ElTableColumn label="会诊科室" min-width="120"><template #default="{ row }">{{ fieldValue(row, 'CSTDEPNAME',
            'cstDepName') }}</template></ElTableColumn>
          <ElTableColumn label="会诊方式" min-width="100"><template #default="{ row }">{{ fieldValue(row, 'HZFS', 'hzfs')
              }}</template></ElTableColumn>
          <ElTableColumn label="会诊主题" min-width="160"><template #default="{ row }">{{ fieldValue(row, 'hzmd', 'hzTopic')
              }}</template></ElTableColumn>
          <ElTableColumn label="诊断" min-width="160"><template #default="{ row }">{{ fieldValue(row, 'JBZD_DES',
            'jbzdDes')
              }}</template></ElTableColumn>
          <ElTableColumn label="会诊意见" min-width="180"><template #default="{ row }">{{ fieldValue(row, 'hzyj', 'cstComm')
              }}</template></ElTableColumn>
          <ElTableColumn label="申请人" width="100"><template #default="{ row }">{{ fieldValue(row, 'sqrName')
          }}</template>
          </ElTableColumn>
        </ElTable>
      </section>

      <section v-else-if="activeOperation === 'visit-history'" class="record-section">
        <ElTable :data="visitHistory" border stripe height="520" empty-text="暂无历史就诊记录">
          <ElTableColumn type="index" label="#" width="48" />
          <ElTableColumn prop="emgDat" label="预检日期" min-width="155" />
          <ElTableColumn prop="vstCad" label="就诊卡号" min-width="110" />
          <ElTableColumn prop="cstNam" label="姓名" width="90" />
          <ElTableColumn prop="emgDepCodName" label="分级" width="80" />
          <ElTableColumn prop="emgFkCodName" label="分科" min-width="100" />
          <ElTableColumn prop="preDgnCod" label="初步印象" min-width="180" />
          <ElTableColumn prop="hisYsZd" label="医生诊断" min-width="180" />
          <ElTableColumn prop="cstDspCodNameNew" label="转归" min-width="100" />
          <ElTableColumn prop="sqlDat" label="转归时间" min-width="155" />
          <ElTableColumn prop="doctorName" label="负责医生" width="100" />
        </ElTable>
      </section>

      <section v-else-if="activeOperation === 'exam-results'" class="record-section">
        <ElTable :data="records" border stripe height="520" empty-text="暂无检查检验结果">
          <ElTableColumn type="index" label="#" width="48" />
          <ElTableColumn label="报告序号" min-width="120"><template #default="{ row }">{{ fieldValue(row, 'SERIALNO',
            'businessNo') }}</template></ElTableColumn>
          <ElTableColumn label="检查/报告名称" min-width="180"><template #default="{ row }">{{ fieldValue(row, 'JIANYANTC',
            'JIANCHAXM', 'XIANGMUMC', 'itemName') }}</template>
          </ElTableColumn>
          <ElTableColumn label="报告时间" min-width="155"><template #default="{ row }">{{ fieldValue(row, 'JIANYANSJ',
            'JCSJ',
            'occurredAt') }}</template></ElTableColumn>
          <ElTableColumn label="结果" min-width="160"><template #default="{ row }">{{ fieldValue(row, 'JIEGUOZ', 'result',
            'resultValue') }}</template></ElTableColumn>
          <ElTableColumn label="单位" width="90"><template #default="{ row }">{{ fieldValue(row, 'JIEGUODW', 'unit')
              }}</template>
          </ElTableColumn>
          <ElTableColumn label="参考值" min-width="120"><template #default="{ row }">{{ fieldValue(row, 'XIAXIAN',
            'lowerLimit') }}<template v-if="fieldValue(row, 'SHANGXIAN', 'upperLimit')"> - {{ fieldValue(row,
                'SHANGXIAN', 'upperLimit') }}</template></template>
          </ElTableColumn>
          <ElTableColumn label="医生" width="100"><template #default="{ row }">{{ fieldValue(row, 'YISHENGXM',
            'doctorName')
              }}</template></ElTableColumn>
        </ElTable>
      </section>

      <section v-else-if="activeOperation === 'statistics'" class="statistics-section">
        <div v-if="statistics" class="statistics-summary">
          <article><span>患者总数</span><strong>{{ statistics.total }}</strong></article>
          <article><span>已审签</span><strong>{{ statistics.signed }}</strong></article>
          <article><span>未审签</span><strong>{{ statistics.unsigned }}</strong></article>
          <article><span>大于 72 小时滞留</span><strong>{{ statistics.over72Hours }}</strong></article>
        </div>
        <div class="section-toolbar"><span>统计范围沿用患者列表当前筛选条件</span>
          <ElButton type="primary" :icon="Download" :loading="exporting" @click="exportStatistics">导出明细</ElButton>
        </div>
        <ElTable :data="statisticsTypes" border stripe height="370" empty-text="当前条件下暂无患者">
          <ElTableColumn type="index" label="#" width="60" />
          <ElTableColumn prop="code" label="患者类型编码" min-width="140" />
          <ElTableColumn prop="name" label="患者类型" min-width="200" />
          <ElTableColumn prop="count" label="人数" min-width="120" />
          <ElTableColumn label="占比" min-width="140"><template #default="{ row }">
              <ElTag type="primary">{{ statistics?.total ? `${(row.count * 100 / statistics.total).toFixed(1)}%` : '0%'
                }}</ElTag>
            </template>
          </ElTableColumn>
        </ElTable>
      </section>

      <ElEmpty v-else-if="!loading && !errorMessage" description="该业务由对应工作站页面处理" />
    </div>

    <template #footer>
      <div class="drawer-footer">
        <ElButton @click="visible = false">关闭</ElButton>
        <ElButton v-if="activeOperation === 'sign-patient'" type="primary" :loading="saving" @click="saveSignature">确定
        </ElButton>
        <ElButton v-else-if="activeOperation === 'edit-information'" type="primary" :loading="saving"
          @click="saveRegistration">保存</ElButton>
        <ElButton v-else-if="activeOperation === 'outcome-register'" type="primary" :loading="saving"
          @click="saveOutcome">确定</ElButton>
        <ElButton v-else-if="activeOperation === 'bed-allocation'" type="primary" :loading="saving"
          :disabled="!currentBed || !selectedBedId" @click="moveBed">确定</ElButton>
      </div>
    </template>
  </EmisDrawer>
</template>

<style scoped>
.patient-operation-body {
  min-height: 560px;
  color: #303133;
}

.patient-context-strip {
  display: flex;
  min-height: 38px;
  align-items: center;
  gap: 10px 18px;
  flex-wrap: wrap;
  margin: -6px 0 14px;
  padding: 8px 12px;
  border: 1px solid #dbe6ec;
  background: #f6fafc;
  font-size: 12px;
}

.patient-context-strip strong {
  color: #175f9b;
  font-size: 15px;
}

.operation-form {
  margin-top: 14px;
}

.form-grid-2,
.form-grid-3 {
  display: grid;
  gap: 0 14px;
}

.form-grid-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.form-grid-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.span-2 {
  grid-column: span 2;
}

.span-3 {
  grid-column: span 3;
}

.operation-form :deep(.el-form-item) {
  min-width: 0;
  margin-bottom: 12px;
}

.operation-form :deep(.el-form-item__label) {
  padding: 0 0 4px;
  color: #526570;
  font-size: 12px;
  line-height: 20px;
}

.operation-form :deep(.el-input),
.operation-form :deep(.el-select),
.operation-form :deep(.el-date-editor) {
  width: 100%;
}

.dependency-alert {
  margin-bottom: 12px;
}

.narrow-form {
  width: min(520px, 100%);
  margin-inline: auto;
}

.signer-option-meta {
  float: right;
  margin-left: 18px;
  color: #84939b;
  font-size: 12px;
}

.record-section {
  min-width: 0;
  margin-top: 14px;
}

.split-operation {
  display: grid;
  gap: 12px;
}

.split-operation .operation-form {
  margin-top: 0;
  padding-bottom: 4px;
  border-bottom: 1px solid #e3e8eb;
}

.education-editor {
  display: grid;
  grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
  min-height: 360px;
  border-bottom: 1px solid #e3e8eb;
}

.education-catalog {
  min-width: 0;
  max-height: 410px;
  overflow: auto;
  padding-right: 14px;
  border-right: 1px solid #e3e8eb;
}

.education-catalog :deep(.el-tree) {
  margin-top: 8px;
}

.education-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 14px;
  padding-left: 14px;
  border-bottom: 0 !important;
}

.education-form .form-actions {
  grid-column: 1 / -1;
}

.section-toolbar {
  display: flex;
  min-height: 38px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  color: #60717a;
  font-size: 12px;
}

.section-toolbar :deep(.el-date-editor) {
  width: min(390px, 100%);
}

.temperature-query-controls {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  padding-bottom: 8px;
}

.statistics-section {
  margin-top: 14px;
}

.statistics-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}

.statistics-summary article {
  display: grid;
  gap: 4px;
  padding: 12px 14px;
  border: 1px solid #dce5ea;
  border-radius: 5px;
  background: #f8fafb;
}

.statistics-summary span {
  color: #657782;
  font-size: 12px;
}

.statistics-summary strong {
  color: #1d526e;
  font-size: 24px;
  letter-spacing: 0;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 760px) {

  .form-grid-2,
  .form-grid-3,
  .statistics-summary {
    grid-template-columns: 1fr;
  }

  .span-2,
  .span-3 {
    grid-column: auto;
  }

  .education-editor,
  .education-form {
    grid-template-columns: 1fr;
  }

  .education-catalog {
    max-height: 260px;
    padding: 0 0 12px;
    border-right: 0;
    border-bottom: 1px solid #e3e8eb;
  }

  .education-form {
    padding: 12px 0 0;
  }

  .temperature-section-toolbar,
  .temperature-query-controls {
    align-items: stretch;
    flex-direction: column;
  }
}
</style>
