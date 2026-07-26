<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import type {BusinessApplicationProps} from '@emis/runtime-contract';
import {WorkstationPatientList, type WorkstationPatient} from '@emis/ui-vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElLoading,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {Back, Check, CopyDocument, Delete, Edit, Plus, Printer, Refresh} from '@element-plus/icons-vue';
import {
  createDoctorOrder,
  deleteDoctorOrder,
  getDoctorOrderEntryOptions,
  getDoctorOrderEntryPatient,
  listDoctorPatients,
  listDoctorOrderEntryItems,
  listDoctorParentOrders,
  listDoctorRecords,
  transitionDoctorRecord,
  updateDoctorOrder,
  type DoctorOrderEntryItem,
  type DoctorPatient,
  type DoctorPermissionSet,
  type DoctorRecord,
  type DoctorRecordInput,
  type DoctorWorkstationApiContext
} from './doctor-workstation-api';
import {
  calculateOrderQuantity,
  flattenDoctorOrder,
  normalizeOrderItem,
  normalizeOrderOptions,
  numberValue,
  textValue,
  type DoctorOrderKind,
  type NormalizedOrderOption
} from './doctor-order-entry';
import {vEnterNext} from './directives/enter-next';

type Props = BusinessApplicationProps;
type DisplayOrder = DoctorRecord & Record<string, unknown>;

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const vLoading = ElLoading.directive;
const context = computed<DoctorWorkstationApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const emgSeq = computed(() => numberValue(route.query.emgSeq));

const loading = ref(true);
const saving = ref(false);
const catalogLoading = ref(false);
const batchSaving = ref(false);
const errorMessage = ref('');
const optionMessage = ref('');
const patient = ref<DoctorPatient>();
const patients = ref<DoctorPatient[]>([]);
const patientSearch = ref('');
const loadingPatients = ref(false);
const orders = ref<DisplayOrder[]>([]);
const permissions = ref<DoctorPermissionSet>({query: false, create: false, update: false, delete: false, export: false});
const selectedOrders = ref<DisplayOrder[]>([]);
const editingOrder = ref<DisplayOrder>();
const orderView = ref<'current' | 'history'>('current');
const catalogItems = ref<DoctorOrderEntryItem[]>([]);
const parentOrders = ref<DoctorOrderEntryItem[]>([]);
let catalogTimer: ReturnType<typeof setTimeout> | undefined;

const orderTypes = ref<NormalizedOrderOption[]>([]);
const medicationSystems = ref<NormalizedOrderOption[]>([]);
const dosageUnits = ref<NormalizedOrderOption[]>([]);
const routes = ref<NormalizedOrderOption[]>([]);
const frequencies = ref<NormalizedOrderOption[]>([]);
const pickupFrequencies = ref<NormalizedOrderOption[]>([]);
const physicianInstructions = ref<NormalizedOrderOption[]>([]);

const form = reactive({
  orderKind: 'MEDICATION' as DoctorOrderKind,
  itemCode: '',
  orderName: '',
  systemCode: '',
  systemName: '',
  orderType: '',
  spec: '',
  dosageForm: '',
  dosage: 1,
  dosageUnit: '',
  quantity: 1,
  quantityUnit: '',
  routeCode: '',
  routeName: '',
  frequencyCode: '',
  frequencyName: '',
  pickupFrequencyCode: '',
  pickupFrequencyName: '',
  days: 1,
  startTime: nowText(),
  parentOrderId: 0,
  parentOrderNo: '',
  parentOrderName: '',
  skinTest: false,
  infusionFee: false,
  forceSelfPay: false,
  description: '',
  physicianInstruction: ''
});

const currentStates = new Set(['PENDING', 'ACTIVE', 'SPLIT']);
const visibleOrders = computed(() => orders.value.filter(order => (
  orderView.value === 'current' ? currentStates.has(order.state) : !currentStates.has(order.state)
)));
const selectedCatalogItem = computed(() => catalogItems.value.find(item => itemIdentity(item) === form.itemCode));
const selectedFrequency = computed(() => frequencies.value.find(item => item.value === form.frequencyCode));
const canSubmitSelection = computed(() => selectedOrders.value.some(order => order.state === 'PENDING'));
const canStopSelection = computed(() => selectedOrders.value.some(order => ['PENDING', 'ACTIVE', 'SPLIT'].includes(order.state)));
const canDeleteSelection = computed(() => selectedOrders.value.some(order => order.state === 'PENDING'));
const hasDiagnosis = computed(() => Boolean(textValue(patient.value?.jbzdDes || patient.value?.hisYsZd || patient.value?.preDgnCod).trim()));
const selectedPatientArea = computed(() => patientArea(patient.value));

function nowText() {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 19).replace('T', ' ');
}

function patientFallback(): DoctorPatient {
  return {
    emgSeq: emgSeq.value,
    patientId: numberValue(route.query.patientId),
    cstNam: textValue(route.query.patientName),
    vstCad: textValue(route.query.vstCad)
  };
}

function itemIdentity(item: DoctorOrderEntryItem) {
  return textValue(item.itemCode || item.name);
}

function orderField(order: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = order[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}

function stateLabel(state: string) {
  return ({
    PENDING: '暂存', ACTIVE: '已提交', SPLIT: '已拆分', EXECUTED: '已执行',
    STOPPED: '已停止', CANCELLED: '已撤销'
  } as Record<string, string>)[state] || state;
}

function stateTagType(state: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  if (state === 'ACTIVE' || state === 'EXECUTED') return 'success';
  if (state === 'STOPPED' || state === 'CANCELLED') return 'info';
  if (state === 'PENDING') return 'warning';
  return 'primary';
}

function kindLabel(value: unknown) {
  const kind = textValue(value).toUpperCase();
  if (kind === 'MEDICATION') return '药品医嘱';
  if (kind === 'SERVICE') return '收费医嘱';
  if (kind === 'TEXT') return '文本医嘱';
  return '医嘱';
}

function patientSex() {
  return patient.value?.cstSexCodName || patient.value?.sexNam || ({'0': '男', '1': '女'} as Record<string, string>)[textValue(patient.value?.cstSexCod)] || '-';
}

function patientAge() {
  return textValue(patient.value?.age) || `${textValue(patient.value?.cstAge)}${textValue(patient.value?.cstAgeCodeNam)}` || '-';
}

function patientBed() {
  const source = patient.value;
  return textValue(source?.bedNum || source?.bedNumber || source?.lqBedNam || source?.lgBedNam || source?.fssBedNam || source?.frlgBedNam || source?.cyBed) || '-';
}

function patientArea(source: DoctorPatient | undefined): '290' | '291' | '292' {
  if (!source) return '290';
  const explicit = textValue(source.bedPlace || source.type);
  if (explicit === '290' || explicit === '291' || explicit === '292') return explicit;
  const bed = textValue(source.bedNum || source.bedNumber);
  const prefix = bed.match(/(?:^|[-_])(290|291|292)(?:[-_]|$)/)?.[1];
  if (prefix === '290' || prefix === '291' || prefix === '292') return prefix;
  if (source.lqBedNam) return '291';
  if (source.fssBedNam || source.frlgBedNam) return '292';
  return '290';
}

async function loadPatient() {
  patient.value = await getDoctorOrderEntryPatient(context.value, emgSeq.value);
}

async function loadPatients() {
  loadingPatients.value = true;
  try {
    const pageSize = 100;
    const result = await listDoctorPatients(context.value, 'DOCTOR_ORDER', {pageNum: 1, pageSize});
    const rows = [...result.rows];
    let pageNum = 2;
    while (rows.length < result.total && pageNum <= 100) {
      const next = await listDoctorPatients(context.value, 'DOCTOR_ORDER', {pageNum, pageSize});
      rows.push(...next.rows);
      if (!next.rows.length) break;
      pageNum += 1;
    }
    patients.value = rows;
  } catch {
    patients.value = [];
  } finally {
    loadingPatients.value = false;
  }
}

function ensureSelectedPatientInList() {
  if (!patient.value) return;
  if (!patients.value.some(item => Number(item.emgSeq) === Number(patient.value?.emgSeq))) {
    patients.value.unshift(patient.value);
  }
}

function selectPatient(source: WorkstationPatient) {
  const nextEmgSeq = numberValue(source.emgSeq);
  if (!nextEmgSeq || nextEmgSeq === emgSeq.value) return;
  void router.replace({
    path: route.path,
    query: {
      ...route.query,
      emgSeq: String(nextEmgSeq),
      patientId: source.patientId ? String(source.patientId) : undefined,
      patientName: textValue(source.cstNam) || undefined,
      vstCad: textValue(source.vstCad) || undefined
    }
  });
}

async function loadOrders() {
  const result = await listDoctorRecords(context.value, 'DOCTOR_ORDER', 'orders', {
    emgSeq: emgSeq.value,
    pageNum: 1,
    pageSize: 100
  });
  orders.value = result.rows.map(flattenDoctorOrder);
  permissions.value = result.permissions;
  selectedOrders.value = [];
}

async function loadOptions() {
  optionMessage.value = '';
  try {
    const result = await getDoctorOrderEntryOptions(context.value);
    orderTypes.value = normalizeOrderOptions(result.orderTypes);
    medicationSystems.value = normalizeOrderOptions(result.medicationSystems);
    dosageUnits.value = normalizeOrderOptions(result.dosageUnits);
    routes.value = normalizeOrderOptions(result.routes);
    frequencies.value = normalizeOrderOptions(result.frequencies);
    pickupFrequencies.value = normalizeOrderOptions(result.pickupFrequencies);
    physicianInstructions.value = normalizeOrderOptions(result.physicianInstructions);
    resetForm();
  } catch (error) {
    optionMessage.value = error instanceof Error ? error.message : '医嘱选项加载失败';
  }
}

async function loadParentOrders(condition = '') {
  if (!emgSeq.value) return;
  try {
    const result = await listDoctorParentOrders(context.value, {
      emgSeq: emgSeq.value,
      condition: condition.trim(),
      pageNum: 1,
      pageSize: 50
    });
    parentOrders.value = result.rows.map(normalizeOrderItem);
  } catch (error) {
    parentOrders.value = [];
    if (condition) ElMessage.error(error instanceof Error ? error.message : '父医嘱查询失败');
  }
}

async function loadPage() {
  if (!props.projectId || !emgSeq.value) {
    errorMessage.value = !props.projectId ? '缺少项目上下文' : '缺少患者就诊序号 emgSeq';
    loading.value = false;
    return;
  }
  loading.value = true;
  errorMessage.value = '';
  try {
    await Promise.all([loadPatient(), loadPatients(), loadOrders(), loadOptions()]);
    ensureSelectedPatientInList();
    await Promise.all([loadParentOrders(), searchCatalogNow('')]);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '医嘱开设页面加载失败';
  } finally {
    loading.value = false;
  }
}

function resetForm() {
  editingOrder.value = undefined;
  Object.assign(form, {
    orderKind: 'MEDICATION',
    itemCode: '',
    orderName: '',
    systemCode: medicationSystems.value[0]?.value || '',
    systemName: medicationSystems.value[0]?.label || '',
    orderType: orderTypes.value[0]?.value || '',
    spec: '',
    dosageForm: '',
    dosage: 1,
    dosageUnit: dosageUnits.value[0]?.value || '',
    quantity: 1,
    quantityUnit: dosageUnits.value[0]?.value || '',
    routeCode: routes.value[0]?.value || '',
    routeName: routes.value[0]?.label || '',
    frequencyCode: frequencies.value.find(item => item.value === 'ONCE')?.value || frequencies.value[0]?.value || '',
    frequencyName: frequencies.value.find(item => item.value === 'ONCE')?.label || frequencies.value[0]?.label || '',
    pickupFrequencyCode: pickupFrequencies.value.find(item => item.value === 'ST')?.value || pickupFrequencies.value[0]?.value || '',
    pickupFrequencyName: pickupFrequencies.value.find(item => item.value === 'ST')?.label || pickupFrequencies.value[0]?.label || '',
    days: 1,
    startTime: nowText(),
    parentOrderId: 0,
    parentOrderNo: '',
    parentOrderName: '',
    skinTest: false,
    infusionFee: false,
    forceSelfPay: false,
    description: '',
    physicianInstruction: ''
  });
  recalculateQuantity();
}

function changeKind(kind: string | number | boolean | undefined) {
  form.orderKind = String(kind || 'MEDICATION') as DoctorOrderKind;
  form.itemCode = '';
  form.orderName = '';
  form.spec = '';
  form.dosageForm = '';
  catalogItems.value = [];
  if (form.orderKind !== 'TEXT') void searchCatalogNow('');
}

function changeSystem(value: string) {
  form.systemName = medicationSystems.value.find(item => item.value === value)?.label || '';
  form.itemCode = '';
  form.orderName = '';
  void searchCatalogNow('');
}

function searchCatalog(condition: string) {
  if (catalogTimer) clearTimeout(catalogTimer);
  catalogTimer = setTimeout(() => void searchCatalogNow(condition), 220);
}

async function searchCatalogNow(condition: string) {
  if (form.orderKind === 'TEXT') return;
  catalogLoading.value = true;
  try {
    const result = await listDoctorOrderEntryItems(context.value, {
      kind: form.orderKind,
      condition: condition.trim(),
      systemCode: form.systemCode,
      pageNum: 1,
      pageSize: 50
    });
    catalogItems.value = result.rows.map(normalizeOrderItem);
  } catch (error) {
    catalogItems.value = [];
    ElMessage.error(error instanceof Error ? error.message : '医嘱项目检索失败');
  } finally {
    catalogLoading.value = false;
  }
}

function selectCatalogItem(value: string) {
  const item = catalogItems.value.find(candidate => itemIdentity(candidate) === value);
  if (!item) return;
  form.itemCode = itemIdentity(item);
  form.orderName = textValue(item.name);
  form.systemCode = textValue(item.systemCode || form.systemCode);
  form.systemName = textValue(item.systemName || medicationSystems.value.find(option => option.value === form.systemCode)?.label);
  form.spec = textValue(item.spec);
  form.dosageForm = textValue(item.dosageForm);
  form.dosage = numberValue(item.defaultDosage, 1) || 1;
  form.dosageUnit = textValue(item.dosageUnit || form.dosageUnit);
  form.quantityUnit = textValue(item.quantityUnit || form.quantityUnit);
  if (item.routeCode) changeRoute(textValue(item.routeCode));
  if (item.frequencyCode) changeFrequency(textValue(item.frequencyCode));
  if (item.pickupFrequencyCode) changePickupFrequency(textValue(item.pickupFrequencyCode));
  if (item.skinTestRequired) form.skinTest = true;
  recalculateQuantity();
}

function changeRoute(value: string) {
  form.routeName = routes.value.find(item => item.value === value)?.label || textValue(selectedCatalogItem.value?.routeName);
}

function changeFrequency(value: string) {
  form.frequencyName = frequencies.value.find(item => item.value === value)?.label || textValue(selectedCatalogItem.value?.frequencyName);
  recalculateQuantity();
}

function changePickupFrequency(value: string) {
  form.pickupFrequencyName = pickupFrequencies.value.find(item => item.value === value)?.label || textValue(selectedCatalogItem.value?.pickupFrequencyName);
}

function selectParent(value: string | number) {
  const item = parentOrders.value.find(candidate => itemIdentity(candidate) === String(value));
  form.parentOrderId = numberValue(item?.recordId ?? item?.id);
  form.parentOrderNo = textValue(item?.businessNo ?? item?.orderNo ?? value);
  form.parentOrderName = textValue(item?.name ?? item?.orderName);
  if (item?.routeCode) {
    form.routeCode = textValue(item.routeCode);
    form.routeName = textValue(item.routeName);
  }
  if (item?.frequencyCode) {
    form.frequencyCode = textValue(item.frequencyCode);
    form.frequencyName = textValue(item.frequencyName);
  }
}

function clearParent() {
  form.parentOrderId = 0;
  form.parentOrderNo = '';
  form.parentOrderName = '';
}

function recalculateQuantity() {
  form.quantity = calculateOrderQuantity(
    numberValue(form.dosage),
    numberValue(form.days, 1),
    selectedFrequency.value,
    numberValue(selectedCatalogItem.value?.conversionRatio, 1)
  );
}

function orderInput(): DoctorRecordInput {
  const source = patient.value || patientFallback();
  const fields: Record<string, unknown> = {
    orderKind: form.orderKind,
    itemCode: form.itemCode,
    orderName: form.orderName.trim(),
    mc: form.orderName.trim(),
    systemCode: form.systemCode,
    systemName: form.systemName,
    xtxh: form.systemCode,
    orderType: form.orderType,
    yzlx: form.orderType,
    spec: form.spec,
    ypgg: form.spec,
    dosageForm: form.dosageForm,
    dosage: form.dosage,
    drugQuan: form.dosage,
    smallSl: form.dosage,
    dosageUnit: form.dosageUnit,
    zxdw: form.dosageUnit,
    smallDw: form.dosageUnit,
    quantity: form.quantity,
    bigSl: form.quantity,
    quantityUnit: form.quantityUnit,
    bigDw: form.quantityUnit,
    routeCode: form.routeCode,
    routeName: form.routeName,
    supplyCode: form.routeCode,
    supplyName: form.routeName,
    frequencyCode: form.frequencyCode,
    frequencyName: form.frequencyName,
    frequCode: form.frequencyCode,
    frequName: form.frequencyName,
    pickupFrequencyCode: form.pickupFrequencyCode,
    pickupFrequencyName: form.pickupFrequencyName,
    lypcCode: form.pickupFrequencyCode,
    lypcName: form.pickupFrequencyName,
    days: form.days,
    tianshu: form.days,
    startTime: form.startTime,
    orderTime: form.startTime,
    parentOrderId: form.parentOrderId,
    parentOrderNo: form.parentOrderNo,
    parentOrderName: form.parentOrderName,
    fuyzxh: form.parentOrderNo,
    fuyzmc: form.parentOrderName,
    skinTest: form.skinTest,
    psbz: form.skinTest ? 1 : 0,
    infusionFee: form.infusionFee,
    syzlFlag: form.infusionFee ? 1 : 0,
    forceSelfPay: form.forceSelfPay,
    sfkz: form.forceSelfPay ? 10 : 0,
    description: form.description.trim(),
    yizhums: form.description.trim(),
    physicianInstruction: form.physicianInstruction,
    orderFlag: '5',
    statusFlag: '0'
  };
  return {
    emgSeq: Number(source.emgSeq || emgSeq.value),
    patientId: numberValue(source.patientId || route.query.patientId),
    vstCad: textValue(source.vstCad || route.query.vstCad),
    patientName: textValue(source.cstNam || route.query.patientName),
    occurredAt: form.startTime,
    version: editingOrder.value?.version,
    fields
  };
}

async function saveOrder() {
  if (!permissions.value.create && !editingOrder.value) {
    ElMessage.warning('当前账号没有开设医嘱权限');
    return;
  }
  if (!form.orderName.trim()) {
    ElMessage.warning('请输入或选择医嘱名称');
    return;
  }
  if (!hasDiagnosis.value) {
    ElMessage.warning('患者尚未记录诊断，请先完成病历或诊断');
    return;
  }
  if (form.orderKind !== 'TEXT' && !form.itemCode) {
    ElMessage.warning('请从医嘱项目目录中选择项目');
    return;
  }
  if (!form.startTime) {
    ElMessage.warning('请选择开始时间');
    return;
  }
  if (form.orderKind === 'MEDICATION' && (form.dosage <= 0 || !form.dosageUnit)) {
    ElMessage.warning('请填写有效的单次剂量和单位');
    return;
  }
  saving.value = true;
  try {
    if (editingOrder.value) {
      await updateDoctorOrder(context.value, editingOrder.value.recordId, orderInput());
      ElMessage.success('医嘱修改成功');
    } else {
      await createDoctorOrder(context.value, orderInput());
      ElMessage.success('医嘱已暂存');
    }
    resetForm();
    await Promise.all([loadOrders(), loadParentOrders()]);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '医嘱保存失败');
  } finally {
    saving.value = false;
  }
}

function editOrder(source: unknown) {
  const order = source as DisplayOrder;
  editingOrder.value = order;
  const kind = textValue(orderField(order, 'orderKind')).toUpperCase();
  Object.assign(form, {
    orderKind: (['MEDICATION', 'SERVICE', 'TEXT'].includes(kind) ? kind : 'MEDICATION') as DoctorOrderKind,
    itemCode: textValue(orderField(order, 'itemCode')),
    orderName: textValue(orderField(order, 'orderName', 'mc')),
    systemCode: textValue(orderField(order, 'systemCode', 'xtxh')),
    systemName: textValue(orderField(order, 'systemName')),
    orderType: textValue(orderField(order, 'orderType', 'yzlx')),
    spec: textValue(orderField(order, 'spec', 'ypgg')),
    dosageForm: textValue(orderField(order, 'dosageForm')),
    dosage: numberValue(orderField(order, 'dosage', 'drugQuan', 'smallSl'), 1),
    dosageUnit: textValue(orderField(order, 'dosageUnit', 'zxdw', 'smallDw')),
    quantity: numberValue(orderField(order, 'quantity', 'bigSl'), 1),
    quantityUnit: textValue(orderField(order, 'quantityUnit', 'bigDw')),
    routeCode: textValue(orderField(order, 'routeCode', 'supplyCode')),
    routeName: textValue(orderField(order, 'routeName', 'supplyName')),
    frequencyCode: textValue(orderField(order, 'frequencyCode', 'frequCode')),
    frequencyName: textValue(orderField(order, 'frequencyName', 'frequName')),
    pickupFrequencyCode: textValue(orderField(order, 'pickupFrequencyCode', 'lypcCode')),
    pickupFrequencyName: textValue(orderField(order, 'pickupFrequencyName', 'lypcName')),
    days: numberValue(orderField(order, 'days', 'tianshu'), 1),
    startTime: textValue(orderField(order, 'startTime', 'orderTime', 'occurredAt')) || nowText(),
    parentOrderId: numberValue(orderField(order, 'parentOrderId')),
    parentOrderNo: textValue(orderField(order, 'parentOrderNo', 'fuyzxh')),
    parentOrderName: textValue(orderField(order, 'parentOrderName', 'fuyzmc')),
    skinTest: Boolean(orderField(order, 'skinTest')) || textValue(orderField(order, 'psbz')) === '1',
    infusionFee: Boolean(orderField(order, 'infusionFee')) || textValue(orderField(order, 'syzlFlag')) === '1',
    forceSelfPay: Boolean(orderField(order, 'forceSelfPay')) || textValue(orderField(order, 'sfkz')) === '10',
    description: textValue(orderField(order, 'description', 'yizhums')),
    physicianInstruction: textValue(orderField(order, 'physicianInstruction'))
  });
  if (form.orderKind !== 'TEXT') {
    const current = normalizeOrderItem({
      ...order,
      itemCode: form.itemCode,
      name: form.orderName,
      kind: form.orderKind,
      spec: form.spec,
      dosageForm: form.dosageForm,
      dosageUnit: form.dosageUnit,
      quantityUnit: form.quantityUnit
    });
    if (!catalogItems.value.some(item => itemIdentity(item) === itemIdentity(current))) catalogItems.value.unshift(current);
  }
}

function copyOrder(source: unknown) {
  const order = source as DisplayOrder;
  editOrder(order);
  editingOrder.value = undefined;
  form.startTime = nowText();
}

function selectionChanged(rows: DisplayOrder[]) {
  selectedOrders.value = rows;
}

async function submitSelected() {
  const targets = selectedOrders.value.filter(order => order.state === 'PENDING');
  if (!targets.length) return;
  await runBatch(targets, 'confirm', {}, '医嘱提交成功');
}

async function stopSelected() {
  const targets = selectedOrders.value.filter(order => ['PENDING', 'ACTIVE', 'SPLIT'].includes(order.state));
  if (!targets.length) return;
  try {
    const result = await ElMessageBox.prompt('请输入停止原因', '停止医嘱', {
      confirmButtonText: '确认停止',
      cancelButtonText: '取消',
      inputValidator: value => Boolean(value?.trim()) || '停止原因不能为空'
    });
    await runBatch(targets, 'stop', {stopReason: result.value.trim(), stopTime: nowText()}, '医嘱停止成功');
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '停止医嘱失败');
  }
}

async function runBatch(targets: DisplayOrder[], action: 'confirm' | 'stop', fields: Record<string, unknown>, success: string) {
  batchSaving.value = true;
  let completed = 0;
  try {
    for (const order of targets) {
      await transitionDoctorRecord(context.value, 'DOCTOR_ORDER', 'orders', order.recordId, action, order.version, fields);
      completed += 1;
    }
    ElMessage.success(targets.length === 1 ? success : `已完成 ${completed} 条医嘱`);
  } catch (error) {
    ElMessage.error(`${completed ? `已完成 ${completed} 条，` : ''}${error instanceof Error ? error.message : '批量操作失败'}`);
  } finally {
    batchSaving.value = false;
    await Promise.all([loadOrders(), loadParentOrders()]);
  }
}

async function deleteSelected() {
  const targets = selectedOrders.value.filter(order => order.state === 'PENDING');
  if (!targets.length) return;
  try {
    await ElMessageBox.confirm(`确认删除选中的 ${targets.length} 条暂存医嘱吗？`, '删除医嘱', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消'
    });
    batchSaving.value = true;
    for (const order of targets) await deleteDoctorOrder(context.value, order.recordId, order.version);
    ElMessage.success('医嘱删除成功');
    await Promise.all([loadOrders(), loadParentOrders()]);
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '医嘱删除失败');
  } finally {
    batchSaving.value = false;
  }
}

function printOrders() {
  if (!visibleOrders.value.length || !patient.value) {
    ElMessage.warning('当前没有可打印的医嘱');
    return;
  }
  const popup = window.open('', '_blank', 'noopener,noreferrer,width=1080,height=760');
  if (!popup) {
    ElMessage.warning('浏览器阻止了打印窗口，请允许弹窗后重试');
    return;
  }
  const escape = (value: unknown) => textValue(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character] || character));
  const body = visibleOrders.value.map(order => `<tr><td>${escape(orderField(order, 'startTime', 'occurredAt'))}</td><td>${escape(orderField(order, 'orderName', 'mc'))}</td><td>${escape(orderField(order, 'spec', 'ypgg'))}</td><td>${escape(orderField(order, 'dosage', 'drugQuan', 'smallSl'))} ${escape(orderField(order, 'dosageUnit', 'zxdw', 'smallDw'))}</td><td>${escape(orderField(order, 'frequencyName', 'frequName'))}</td><td>${escape(orderField(order, 'routeName', 'supplyName'))}</td><td>${escape(stateLabel(order.state))}</td></tr>`).join('');
  popup.document.write(`<title>患者医嘱单</title><style>body{font:13px/1.5 sans-serif;padding:24px;color:#202a35}h1{text-align:center;font-size:20px}p{margin:4px 0 18px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #555;padding:6px;text-align:left}th{background:#f1f3f5}</style><h1>患者医嘱单</h1><p>姓名：${escape(patient.value.cstNam)}　就诊卡：${escape(patient.value.vstCad)}　科室：${escape(patient.value.emgFkCodName)}　床位：${escape(patientBed())}</p><table><thead><tr><th>开始时间</th><th>医嘱内容</th><th>规格</th><th>剂量</th><th>频次</th><th>给药方式</th><th>状态</th></tr></thead><tbody>${body}</tbody></table>`);
  popup.document.close();
  popup.focus();
  popup.print();
}

function goBack() {
  const returnTo = textValue(route.query.returnTo);
  if (returnTo.startsWith('/')) {
    void router.push({path: returnTo, query: {...route.query, returnTo: undefined}});
    return;
  }
  router.back();
}

function openPatientDocument() {
  void router.push({
    path: '/documents/records',
    query: {
      ...route.query,
      mode: 'edit',
      emgSeq: String(emgSeq.value),
      patientId: patient.value?.patientId ? String(patient.value.patientId) : route.query.patientId,
      patientName: patient.value?.cstNam || route.query.patientName,
      vstCad: patient.value?.vstCad || route.query.vstCad,
      returnTo: route.path
    }
  });
}

watch(() => [form.dosage, form.days, form.frequencyCode], recalculateQuantity);
watch(() => route.query.emgSeq, () => void loadPage());
onMounted(loadPage);
</script>

<template>
  <section v-loading="loading" class="doctor-order-entry-page" aria-label="开设医嘱">
    <WorkstationPatientList
      v-model:search="patientSearch"
      :patients="patients"
      :selected-emg-seq="emgSeq"
      :default-area="selectedPatientArea"
      :loading="loadingPatients"
      :show-header="false"
      :show-search="false"
      title="在床患者"
      @patient-selected="selectPatient"
      @refresh="loadPage"
    />

    <main class="order-entry-main">
      <header v-if="patient" class="patient-context-band">
        <ElButton text :icon="Back" title="返回患者列表" class="back-button" @click="goBack">返回</ElButton>
        <strong class="patient-name">{{ patient.cstNam || route.query.patientName || '-' }}</strong>
        <span>性别：{{ patientSex() }}</span>
        <span>年龄：{{ patientAge() }}</span>
        <span>科室/床位：{{ patient.emgFkCodName || '-' }}/{{ patientBed() }}</span>
        <span>余额：{{ patient.yjkzye || patient.yjkzje || 0 }} 元</span>
        <span class="green-channel">绿通：<ElTag v-if="Number(patient.grnChl) === 1 || Number(patient.grnChlPat) === 1" size="small" type="success" effect="dark">绿</ElTag><b v-else>/</b></span>
        <span>病人性质：{{ patient.brxz || '/' }}</span>
        <span class="patient-diagnosis" :title="textValue(patient.jbzdDes || patient.hisYsZd || patient.preDgnCod)">诊断：{{ patient.jbzdDes || patient.hisYsZd || patient.preDgnCod || '/' }}</span>
      </header>

      <ElAlert v-if="errorMessage" class="order-entry-alert" type="error" :closable="false" show-icon :title="errorMessage" />
      <ElAlert v-else-if="optionMessage" class="order-entry-alert" type="warning" :closable="false" show-icon :title="`部分医嘱选项未加载：${optionMessage}`" />

      <template v-if="!errorMessage && patient">
        <section v-if="!hasDiagnosis" class="clinical-prerequisite" role="alert">
          <span>患者尚未记录诊断，完成病历或诊断后才能开设医嘱。</span>
          <ElButton type="warning" plain size="small" @click="openPatientDocument">去填写病历</ElButton>
        </section>

        <section class="order-list-panel">
          <div class="panel-toolbar">
            <div class="toolbar-group">
              <ElRadioGroup v-model="orderView" size="small">
                <ElRadioButton value="current">当前医嘱</ElRadioButton>
                <ElRadioButton value="history">历史医嘱</ElRadioButton>
              </ElRadioGroup>
              <ElButton :icon="Refresh" :loading="loading" @click="loadPage">查询</ElButton>
            </div>
            <div class="selection-actions">
              <ElButton :icon="Check" type="primary" :disabled="!canSubmitSelection || !permissions.update" :loading="batchSaving" @click="submitSelected">提交</ElButton>
              <ElButton :disabled="!canStopSelection || !permissions.update" :loading="batchSaving" @click="stopSelected">停止</ElButton>
              <ElButton :icon="Delete" type="danger" plain :disabled="!canDeleteSelection || !permissions.delete" :loading="batchSaving" @click="deleteSelected">批量删除</ElButton>
              <ElButton :icon="Printer" @click="printOrders">打印</ElButton>
            </div>
          </div>

          <ElTable
            :data="visibleOrders"
            row-key="recordId"
            border
            size="small"
            height="100%"
            empty-text="暂无医嘱记录"
            @selection-change="selectionChanged"
          >
            <ElTableColumn type="selection" width="40" />
            <ElTableColumn label="医嘱名称" min-width="230" show-overflow-tooltip>
              <template #default="{row}">
                <div class="order-content-cell">
                  <strong>{{ orderField(row, 'orderName', 'mc') }}{{ orderField(row, 'spec', 'ypgg') }}</strong>
                  <small>{{ kindLabel(orderField(row, 'orderKind')) }} · {{ row.businessNo }}</small>
                </div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="状态" width="70"><template #default="{row}"><ElTag size="small" :type="stateTagType(row.state)">{{ stateLabel(row.state) }}</ElTag></template></ElTableColumn>
            <ElTableColumn label="起始时间" width="142" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'startTime', 'occurredAt') }}</template></ElTableColumn>
            <ElTableColumn label="单次剂量" width="92" align="center"><template #default="{row}">{{ orderField(row, 'dosage', 'drugQuan', 'smallSl') || '-' }}{{ orderField(row, 'dosageUnit', 'zxdw', 'smallDw') }}</template></ElTableColumn>
            <ElTableColumn label="频次" width="84" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'frequencyName', 'frequName') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="给药方式" width="92" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'routeName', 'supplyName') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="父医嘱" width="130" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'parentOrderName', 'fuyzmc') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="强制自费" width="72" align="center"><template #default="{row}">{{ Boolean(orderField(row, 'forceSelfPay')) || textValue(orderField(row, 'sfkz')) === '10' ? '是' : '否' }}</template></ElTableColumn>
            <ElTableColumn label="皮试" width="58" align="center"><template #default="{row}">{{ Boolean(orderField(row, 'skinTest')) || textValue(orderField(row, 'psbz')) === '1' ? '是' : '否' }}</template></ElTableColumn>
            <ElTableColumn label="医生嘱托" width="140" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'physicianInstruction') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="停止时间" width="142" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'stopTime') || '-' }}</template></ElTableColumn>
            <ElTableColumn label="药房名称" width="110" show-overflow-tooltip><template #default="{row}">{{ orderField(row, 'systemName') || '-' }}</template></ElTableColumn>
            <ElTableColumn fixed="right" label="操作" width="118">
              <template #default="{row}">
                <ElButton link type="primary" :icon="Edit" :disabled="!permissions.update || !['PENDING', 'ACTIVE'].includes(row.state)" @click="editOrder(row)">编辑</ElButton>
                <ElButton link type="primary" :icon="CopyDocument" @click="copyOrder(row)">复制</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </section>

        <footer class="order-editor-panel">
          <div class="editor-heading">
            <div>
              <strong>{{ editingOrder ? '修改医嘱' : '医嘱录入' }}</strong>
              <span v-if="editingOrder">{{ editingOrder.businessNo }}</span>
            </div>
            <div class="editor-actions">
              <ElButton size="small" @click="resetForm">清空</ElButton>
              <ElButton size="small" type="primary" :icon="Plus" :loading="saving" :disabled="!hasDiagnosis || (editingOrder ? !permissions.update : !permissions.create)" @click="saveOrder">
                {{ editingOrder ? '保存修改' : '暂存医嘱' }}
              </ElButton>
            </div>
          </div>

          <div v-enter-next="{onEnd: saveOrder}" class="editor-form-shell">
            <ElForm class="legacy-order-form" label-position="right" label-width="72px" size="small" @submit.prevent="saveOrder">
              <ElFormItem label="医嘱分类" required class="form-kind">
                <ElRadioGroup :model-value="form.orderKind" @update:model-value="changeKind">
                  <ElRadioButton value="MEDICATION">药品</ElRadioButton>
                  <ElRadioButton value="SERVICE">收费</ElRadioButton>
                  <ElRadioButton value="TEXT">文本</ElRadioButton>
                </ElRadioGroup>
              </ElFormItem>

              <ElFormItem label="医嘱名称" required class="form-name">
                <div class="order-name-field">
                  <ElSelect v-if="form.orderKind === 'MEDICATION'" v-model="form.systemCode" class="pharmacy-select" placeholder="药房" @change="changeSystem">
                    <ElOption v-for="item in medicationSystems" :key="item.value" :label="item.label" :value="item.value" />
                  </ElSelect>
                  <ElSelect
                    v-if="form.orderKind !== 'TEXT'"
                    v-model="form.itemCode"
                    filterable remote reserve-keyword clearable
                    :remote-method="searchCatalog"
                    :loading="catalogLoading"
                    placeholder="输入名称、拼音码或项目编码"
                    @change="selectCatalogItem"
                  >
                    <ElOption v-for="item in catalogItems" :key="itemIdentity(item)" :label="item.name" :value="itemIdentity(item)">
                      <div class="catalog-option">
                        <span :class="{warning: item.warning}">{{ item.name }}</span>
                        <small>{{ item.spec || item.dosageForm || '-' }} · {{ item.quantityUnit || item.dosageUnit || '-' }} · 库存 {{ item.stock ?? '-' }}</small>
                      </div>
                    </ElOption>
                  </ElSelect>
                  <ElInput v-else v-model="form.orderName" maxlength="200" placeholder="输入文本医嘱" />
                </div>
              </ElFormItem>

              <ElFormItem label="药品规格" class="form-spec"><ElInput v-model="form.spec" disabled /></ElFormItem>
              <ElFormItem label="剂型类别" class="form-dosage-form"><ElInput v-model="form.dosageForm" disabled /></ElFormItem>

              <ElFormItem label="父医嘱名称" class="form-parent">
                <ElSelect
                  :model-value="form.parentOrderId || form.parentOrderNo"
                  filterable remote clearable reserve-keyword
                  :remote-method="loadParentOrders"
                  placeholder="请选择"
                  @change="selectParent"
                  @clear="clearParent"
                >
                  <ElOption v-for="item in parentOrders" :key="itemIdentity(item)" :label="item.name" :value="itemIdentity(item)">
                    <div class="catalog-option"><span>{{ item.name }}</span><small>{{ item.spec || '-' }} · {{ item.frequencyName || '-' }} · {{ item.routeName || '-' }}</small></div>
                  </ElOption>
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="给药方式" class="form-route">
                <ElSelect v-model="form.routeCode" filterable @change="changeRoute">
                  <ElOption v-for="item in routes" :key="item.value" :label="item.label" :value="item.value" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="单次剂量" class="form-dose">
                <div class="compound-field">
                  <ElInputNumber v-model="form.dosage" :min="0.001" :max="99999" :precision="3" :controls="false" />
                  <ElSelect v-model="form.dosageUnit" filterable allow-create default-first-option>
                    <ElOption v-for="item in dosageUnits" :key="item.value" :label="item.label" :value="item.value" />
                  </ElSelect>
                </div>
              </ElFormItem>
              <ElFormItem label="一次领量" class="form-quantity">
                <ElInput :model-value="`${form.quantity} ${form.quantityUnit}`" disabled />
              </ElFormItem>
              <ElFormItem label="用药频率" class="form-frequency">
                <ElSelect v-model="form.frequencyCode" filterable @change="changeFrequency">
                  <ElOption v-for="item in frequencies" :key="item.value" :label="item.label" :value="item.value" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="天数" class="form-days"><ElInputNumber v-model="form.days" :min="1" :max="999" :controls="false" /></ElFormItem>

              <ElFormItem label="开始时间" class="form-start">
                <ElDatePicker v-model="form.startTime" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" :clearable="false" />
              </ElFormItem>
              <ElFormItem label="领药频次" class="form-pickup">
                <ElSelect v-model="form.pickupFrequencyCode" filterable @change="changePickupFrequency">
                  <ElOption v-for="item in pickupFrequencies" :key="item.value" :label="item.label" :value="item.value" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="医生嘱托" class="form-instruction">
                <ElSelect v-model="form.physicianInstruction" filterable allow-create default-first-option clearable>
                  <ElOption v-for="item in physicianInstructions" :key="item.value" :label="item.label" :value="item.label" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="医嘱描述" class="form-description"><ElInput v-model="form.description" maxlength="500" placeholder="医嘱描述" /></ElFormItem>
              <ElFormItem label="医嘱类型" class="form-order-type">
                <ElSelect v-model="form.orderType">
                  <ElOption v-for="item in orderTypes" :key="item.value" :label="item.label" :value="item.value" />
                </ElSelect>
              </ElFormItem>
              <ElFormItem label="费用标志" class="form-flags">
                <div class="order-flags">
                  <ElCheckbox v-model="form.infusionFee">输液诊疗费</ElCheckbox>
                  <ElCheckbox v-model="form.skinTest">皮试</ElCheckbox>
                  <ElCheckbox v-model="form.forceSelfPay">强制自费</ElCheckbox>
                </div>
              </ElFormItem>
            </ElForm>
          </div>
        </footer>
      </template>

      <ElEmpty v-else-if="!loading && !errorMessage" description="未找到患者信息" />
    </main>
  </section>
</template>

<style scoped>
.doctor-order-entry-page {
  display: grid;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 620px;
  grid-template-columns: 350px minmax(0, 1fr);
  overflow: hidden;
  color: #263746;
  border-top: 1px solid #dcdfe6;
  background: #fff;
}
.doctor-order-entry-page > :deep(.workstation-patient-list) {
  border-right: 1px solid #dcdfe6;
}
.doctor-order-entry-page > :deep(.workstation-patient-list__tabs button) {
  min-height: 30px;
  font-size: 12px;
}
.doctor-order-entry-page > :deep(.workstation-patient-row) {
  min-height: 50px;
  grid-template-columns: 42px minmax(0, 1fr) 34px;
  padding: 6px 9px;
}
.doctor-order-entry-page > :deep(.workstation-patient-row.selected) {
  box-shadow: none;
  color: #fff;
  background: #409eff;
}
.doctor-order-entry-page > :deep(.workstation-patient-row.selected *) {
  color: inherit;
}

.order-entry-main {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
}
.order-entry-alert { flex: 0 0 auto; border-radius: 0; }

.patient-context-band {
  display: flex;
  min-height: 50px;
  flex: 0 0 50px;
  align-items: center;
  gap: 18px;
  padding: 0 12px;
  overflow: hidden;
  color: #fff;
  background: #409eff;
  font-size: 12px;
}
.back-button { flex: 0 0 auto; color: #fff !important; }
.patient-name { flex: 0 0 auto; font-size: 18px; }
.patient-context-band > span { flex: 0 0 auto; white-space: nowrap; }
.patient-context-band .green-channel { display: inline-flex; align-items: center; gap: 4px; }
.patient-context-band .green-channel b { font-weight: 400; }
.patient-diagnosis { min-width: 100px; flex: 1 1 auto !important; overflow: hidden; text-overflow: ellipsis; }
.clinical-prerequisite { display: flex; min-height: 38px; flex: 0 0 auto; align-items: center; justify-content: center; gap: 12px; padding: 4px 12px; border-bottom: 1px solid #f1d29a; color: #875a11; background: #fff7e6; font-size: 12px; }

.order-list-panel {
  display: flex;
  min-width: 0;
  min-height: 220px;
  flex: 1 1 auto;
  flex-direction: column;
  padding: 6px 8px 8px;
  overflow: hidden;
  background: #fff;
}
.panel-toolbar { display: flex; min-height: 42px; flex: 0 0 42px; align-items: center; justify-content: space-between; gap: 10px; }
.toolbar-group,
.selection-actions { display: flex; min-width: 0; align-items: center; gap: 6px; }
.order-list-panel :deep(.el-table) { flex: 1 1 auto; }
.order-list-panel :deep(.el-table th.el-table__cell) { padding: 4px 0; color: #506675; background: #f5f8fa; }
.order-list-panel :deep(.el-table td.el-table__cell) { padding: 4px 0; }
.order-content-cell { display: grid; min-width: 0; gap: 1px; }
.order-content-cell strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
.order-content-cell small { overflow: hidden; color: #8a96a0; text-overflow: ellipsis; white-space: nowrap; font-size: 10px; }

.order-editor-panel {
  min-width: 0;
  min-height: 200px;
  flex: 0 0 200px;
  overflow: hidden;
  border: 1px solid #ddd;
  background: #fff;
}
.editor-heading {
  display: flex;
  min-height: 34px;
  align-items: center;
  justify-content: space-between;
  padding: 3px 8px;
  border-bottom: 1px solid #ddd;
  background: #f5f7fa;
}
.editor-heading > div:first-child { display: flex; align-items: baseline; gap: 8px; }
.editor-heading strong { color: #303133; font-size: 13px; }
.editor-heading span { color: #8996a0; font-size: 11px; }
.editor-actions { display: flex; align-items: center; gap: 6px; }
.editor-form-shell { height: calc(100% - 34px); overflow: auto hidden; }
.legacy-order-form {
  display: grid;
  min-width: 820px;
  grid-template-columns: repeat(12, minmax(70px, 1fr));
  gap: 6px 8px;
  padding: 7px 8px;
  font-weight: 600;
}
.legacy-order-form :deep(.el-form-item) { min-width: 0; margin: 0; }
.legacy-order-form :deep(.el-form-item__label) { height: 28px; padding-right: 5px; color: #4f5966; font-size: 11px; line-height: 28px; }
.legacy-order-form :deep(.el-form-item__content) { min-width: 0; line-height: 28px; }
.legacy-order-form :deep(.el-select),
.legacy-order-form :deep(.el-date-editor),
.legacy-order-form :deep(.el-input-number) { width: 100%; }
.legacy-order-form :deep(.el-input__wrapper),
.legacy-order-form :deep(.el-select__wrapper) { min-height: 28px; }
.legacy-order-form :deep(.el-input-number .el-input__inner) { text-align: left; }
.form-kind { grid-column: span 3; }
.form-name { grid-column: span 5; }
.form-spec,
.form-dosage-form { grid-column: span 2; }
.form-parent { grid-column: span 3; }
.form-route { grid-column: span 2; }
.form-dose { grid-column: span 3; }
.form-quantity,
.form-days { grid-column: span 2; }
.form-start { grid-column: span 3; }
.form-frequency,
.form-pickup,
.form-instruction { grid-column: span 2; }
.form-description { grid-column: span 3; }
.form-order-type { grid-column: span 2; }
.form-flags { grid-column: span 5; }
.form-kind :deep(.el-radio-group) { display: flex; flex-wrap: nowrap; }
.form-kind :deep(.el-radio-button__inner) { padding: 6px 10px; }
.order-name-field { display: flex; width: 100%; min-width: 0; gap: 4px; }
.order-name-field > :deep(.el-select),
.order-name-field > :deep(.el-input) { min-width: 0; flex: 1 1 auto; }
.order-name-field > :deep(.pharmacy-select) { width: 118px; flex: 0 0 118px; }
.compound-field { display: grid; width: 100%; grid-template-columns: minmax(0, 1fr) 68px; gap: 4px; }
.compound-field :deep(.el-input-number) { width: 100%; }
.order-flags { display: flex; min-width: 0; align-items: center; gap: 8px; white-space: nowrap; }
.order-flags :deep(.el-checkbox) { height: 28px; margin-right: 0; }
.order-flags :deep(.el-checkbox__label) { padding-left: 4px; font-size: 11px; }
.catalog-option { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 16px; }
.catalog-option span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.catalog-option span.warning { color: #b42318; font-weight: 650; }
.catalog-option small { flex: 0 0 auto; color: #8a96a0; font-size: 10px; }

@media (max-width: 1180px) {
  .doctor-order-entry-page { grid-template-columns: 260px minmax(0, 1fr); }
  .patient-context-band { gap: 10px; }
  .patient-context-band > span:nth-of-type(4),
  .patient-context-band > span:nth-of-type(6) { display: none; }
}

@media (max-width: 900px) {
  .doctor-order-entry-page { display: flex; height: auto; min-height: 900px; flex-direction: column; overflow: visible; }
  .doctor-order-entry-page > :deep(.workstation-patient-list) { max-height: 220px; flex: 0 0 220px; border-right: 0; border-bottom: 1px solid #dcdfe6; }
  .order-entry-main { min-height: 680px; }
  .patient-context-band { overflow-x: auto; }
  .patient-context-band > span { display: inline !important; }
  .order-editor-panel { flex-basis: 210px; }
}
</style>
