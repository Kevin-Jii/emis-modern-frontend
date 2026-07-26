<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch, type Component} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {
  ChatLineRound,
  CircleCloseFilled,
  Clock,
  Delete,
  Document,
  Edit,
  Files,
  FirstAidKit,
  Grid,
  List,
  Memo,
  Menu,
  Operation,
  Plus,
  Printer,
  Reading,
  Refresh,
  Search,
  Switch,
  Tickets
} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElDialog,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElSkeleton,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import {
  BedCardList,
  Pagination,
  WorkstationPatientOperations,
  type PaginationModel,
  type WorkstationPatientDirectoryActionKey,
  type WorkstationPatientDirectoryRow
} from '@emis/ui-vue';
import type {BedCardDropDetail, BedCardRecord} from '@emis/ui-vue';
import {
  clearObservationBed,
  createObservationBed,
  deleteObservationBed,
  listObservationBeds,
  listObservationPatients,
  listWaitingPatients,
  moveObservationPatient,
  ObservationRoomApiError,
  updateObservationBed,
  type ObservationBed,
  type ObservationBedInput,
  type ObservationPatient,
  type ObservationPatientQuery,
  type ObservationRoomApiContext
} from './observation-room-api';

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

type Section = 'beds' | 'patients' | 'waiting';
type RoomKey = 'rescue' | 'observation' | 'resuscitation' | 'feverObservation';
type BedRoomType = 'rescue' | 'observation' | 'resuscitation' | 'fever-observation';
type BedOperationKey = WorkstationPatientDirectoryActionKey | 'clear-bed';
type BedOperation = {key: BedOperationKey; label: string; icon: Component; danger?: boolean};
type BedOperationGroup = {label: string; actions: BedOperation[]};
type BedViewMode = 'cards' | 'list';

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const apiContext = computed<ObservationRoomApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken,
  user: props.user
}));

const section = ref<Section>(initialSection());
const roomKey = ref<RoomKey>('observation');
const inBed = ref('2');
const bedSearch = ref('');
const bedViewMode = ref<BedViewMode>('cards');
const beds = ref<ObservationBed[]>([]);
const selectedBed = ref<ObservationBed | null>(null);
const bedError = ref('');
const isLoadingBeds = ref(false);
const isUpdatingBed = ref(false);
const bedDialogVisible = ref(false);
const bedDialogMode = ref<'create' | 'edit'>('create');
const isSavingBed = ref(false);
const patientOperationsRef = ref<InstanceType<typeof WorkstationPatientOperations>>();
const bedForm = reactive<Required<ObservationBedInput>>({
  bedNum: '',
  bedPlace: '',
  type: '290',
  orderNum: 10,
  version: 0
});
const patientRows = ref<ObservationPatient[]>([]);
const patientTotal = ref(0);
const patientError = ref('');
const isLoadingPatients = ref(false);
const requestSequence = ref(0);
const patientQuery = reactive<ObservationPatientQuery>(createDefaultPatientQuery());

const roomMeta: Record<RoomKey, {label: string; type: BedRoomType; bedType: string}> = {
  rescue: {label: '抢救床', type: 'rescue', bedType: '291'},
  observation: {label: '留观床', type: 'observation', bedType: '290'},
  resuscitation: {label: '复苏床', type: 'resuscitation', bedType: '292'},
  feverObservation: {label: '发热留观床', type: 'fever-observation', bedType: '293'}
};
const bedOperationGroups: BedOperationGroup[] = [
  {
    label: '患者管理',
    actions: [
      {key: 'edit-information', label: '修改信息', icon: Edit},
      {key: 'outcome-register', label: '转归登记', icon: Operation},
      {key: 'bed-allocation', label: '床位调配', icon: Switch},
      {key: 'clear-bed', label: '清空床位', icon: CircleCloseFilled, danger: true}
    ]
  },
  {
    label: '医疗文书',
    actions: [
      {key: 'document-management', label: '病历文书', icon: Document},
      {key: 'temperature-sheet', label: '体温单', icon: Clock},
      {key: 'temporary-order', label: '临时医嘱', icon: Memo},
      {key: 'long-term-order', label: '长期医嘱', icon: List},
      {key: 'consultation-register', label: '会诊申请', icon: ChatLineRound},
      {key: 'exam-results', label: '检查检验', icon: Search}
    ]
  },
  {
    label: '护理管理',
    actions: [
      {key: 'nursing-management', label: '护理记录', icon: FirstAidKit},
      {key: 'health-education', label: '健康宣教', icon: Reading}
    ]
  },
  {
    label: '打印与查询',
    actions: [
      {key: 'wristband-print', label: '腕带打印', icon: Printer},
      {key: 'medical-order-print', label: '医嘱打印', icon: Printer},
      {key: 'outcome-record', label: '转归记录', icon: Tickets},
      {key: 'visit-history', label: '历史就诊', icon: Files}
    ]
  }
];

const roomBeds = computed(() => beds.value.filter(bed => String(bed.type || '') === roomMeta[roomKey.value].bedType));
const occupiedBeds = computed(() => roomBeds.value.filter(bed => String(bed.emgSeq || '').trim() !== '').length);
const bedCount = computed(() => roomBeds.value.length);
const filteredRoomBeds = computed(() => {
  const query = bedSearch.value.trim().toLocaleLowerCase();
  if (!query) return roomBeds.value;
  return roomBeds.value.filter(bed => ['bedNum', 'bedPlace', 'cstNam', 'vstCad', 'sqlInpatientNum', 'binganhao']
    .some(field => String(bed[field] ?? '').toLocaleLowerCase().includes(query)));
});
const pageConfig = computed<PaginationModel>({
  get: () => ({total: patientTotal.value, currentPage: patientQuery.pageNum, pageSize: patientQuery.pageSize}),
  set: value => {
    patientQuery.pageNum = value.currentPage ?? value.pageNum ?? 1;
    patientQuery.pageSize = value.pageSize;
  }
});
const sectionTitle = computed(() => section.value === 'beds' ? '床位卡' : section.value === 'patients' ? '留观患者' : '待分配患者');
const selectedBedId = computed(() => selectedBed.value ? bedKey(selectedBed.value) : '');
const dateRange = computed(() => [patientQuery.startTime || '', patientQuery.endTime || '']);
const bedDialogTitle = computed(() => bedDialogMode.value === 'create' ? '新增床位' : '编辑床位');
const selectedBedOccupied = computed(() => Boolean(String(selectedBed.value?.emgSeq || '').trim()));
const selectedPatient = computed<WorkstationPatientDirectoryRow | undefined>(() => {
  if (!selectedBed.value || !selectedBedOccupied.value) return undefined;
  return {
    ...selectedBed.value,
    version: Number(selectedBed.value.patientVersion || 0)
  } as WorkstationPatientDirectoryRow;
});

function initialSection(): Section {
  const path = window.location.pathname.toLowerCase();
  if (path.includes('patient-wait')) return 'waiting';
  if (path.includes('patient-list')) return 'patients';
  return 'beds';
}

function dateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createDefaultPatientQuery(): ObservationPatientQuery {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 2);
  return {
    pageNum: 1,
    pageSize: 20,
    startTime: dateString(start),
    endTime: dateString(today),
    cstNam: '',
    vstCad: '',
    cstDspCod: '11',
    emgDepCod: '',
    usingBed: false,
    noWriteWs: false,
    shenqianStatus: '',
    emgFkCode: ''
  };
}

function bedKey(bed: BedCardRecord) {
  return String(bed.bedid ?? bed.emgSeq ?? '');
}

function bedIsOccupied(bed: ObservationBed) {
  return String(bed.emgSeq ?? '').trim() !== '';
}

function bedNeedsCleaning(bed: ObservationBed) {
  const directFlag = bed.pendingCleanup ?? bed.needClean ?? bed.needsCleaning;
  if (directFlag === true || String(directFlag ?? '') === '1') return true;
  const status = [bed.cleanStatus, bed.bedStatus, bed.bedState]
    .map(value => String(value ?? '').toLocaleLowerCase())
    .join(' ');
  return /待清|未清|dirty|pending clean/.test(status);
}

function bedIsCritical(bed: ObservationBed) {
  if (!bedIsOccupied(bed)) return false;
  if (String(bed.emgDepCod ?? '') === '0') return true;
  const label = String(bed.emgDepCodName ?? '').replace(/\s/g, '').toLocaleLowerCase();
  return label === 'i级' || label === '一级' || label.includes('危急') || label.includes('危重');
}

function bedGradeLabel(bed: ObservationBed) {
  if (!bedIsOccupied(bed)) return '空床';
  if (bed.emgDepCodName) return String(bed.emgDepCodName);
  const labels: Record<string, string> = {'0': 'I 级', '1': 'II 级', '2': 'III 级', '3': 'IV 级', '4': 'IV 级'};
  return labels[String(bed.emgDepCod ?? '')] || '未分级';
}

function bedStayLabel(bed: ObservationBed) {
  const value = String(bed.timeHour ?? '').trim();
  if (!value) return '未记录';
  return `${value} ${roomMeta[roomKey.value].type === 'observation' ? '小时' : '分钟'}`;
}

function bedOccupancyLabel(bed: ObservationBed) {
  if (bedNeedsCleaning(bed)) return '待清理';
  return bedIsOccupied(bed) ? '已占用' : '空床';
}

function bedNumberLabel(bed: ObservationBed) {
  const value = String(bed.bedNum ?? '未命名床位');
  return /床\s*$/.test(value) ? value : `${value} 床`;
}

function patientInitial(bed: ObservationBed) {
  const name = String(bed.cstNam ?? '').trim();
  return name ? name.slice(-1) : '患';
}

function patientGenderLabel(patient: ObservationPatient) {
  const label = String(patient.cstSexCodName ?? '').trim();
  if (label) return label;
  const value = String(patient.sexNam ?? patient.cstSexCod ?? '').toLocaleLowerCase();
  if (value === '1' || value === 'f' || value === 'female') return '女';
  return value ? '男' : '未记录';
}

function patientStatusLabel(patient: ObservationPatient) {
  return String(patient.cstDspCodNameNew ?? patient.cstDspCodName ?? '').trim() || '在床患者';
}

function valueOf(record: Record<string, unknown>, key: string) {
  const value = record[key];
  return value === undefined || value === null || value === '' ? '未填写' : String(value);
}

function patientAge(patient: ObservationPatient) {
  const age = patient.cstAge ?? patient.age;
  if (age === undefined || age === null || age === '') return '未记录';
  const value = String(age);
  if (/岁|月|天|小时/.test(value)) return value;
  return `${value}${patient.cstAgeCodeNam || '岁'}`;
}

function patientBed(patient: ObservationPatient) {
  return patient.lgBedNam || patient.frlgBedNam || patient.lqBedNam || patient.fssBedNam || patient.bedNum || '未分配';
}

function errorText(error: unknown, fallback: string) {
  if (error instanceof ObservationRoomApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}

async function loadBeds() {
  isLoadingBeds.value = true;
  bedError.value = '';
  try {
    beds.value = await listObservationBeds(apiContext.value, inBed.value);
    if (selectedBed.value) selectedBed.value = beds.value.find(bed => bedKey(bed) === selectedBedId.value) || null;
  } catch (error) {
    beds.value = [];
    selectedBed.value = null;
    bedError.value = errorText(error, '床位接口请求失败');
  } finally {
    isLoadingBeds.value = false;
  }
}

function queryPatients() {
  patientQuery.pageNum = 1;
  void loadPatients();
}

function resetPatientQuery() {
  Object.assign(patientQuery, createDefaultPatientQuery(), {cstDspCod: section.value === 'patients' ? '11' : ''});
  void loadPatients();
}

function updateDateRange(value: string | string[] | null) {
  const range = Array.isArray(value) ? value : [];
  patientQuery.startTime = range[0] || '';
  patientQuery.endTime = range[1] || '';
}

async function loadPatients() {
  const sequence = ++requestSequence.value;
  isLoadingPatients.value = true;
  patientError.value = '';
  try {
    const result = section.value === 'waiting'
      ? await listWaitingPatients(apiContext.value, patientQuery.pageNum, 50)
      : await listObservationPatients(apiContext.value, patientQuery);
    if (sequence !== requestSequence.value) return;
    patientRows.value = result.rows;
    patientTotal.value = result.total;
  } catch (error) {
    if (sequence !== requestSequence.value) return;
    patientRows.value = [];
    patientTotal.value = 0;
    patientError.value = errorText(error, '患者接口请求失败');
  } finally {
    if (sequence === requestSequence.value) isLoadingPatients.value = false;
  }
}

function switchSection(nextSection: Section) {
  section.value = nextSection;
  if (nextSection === 'beds') {
    void loadBeds();
    return;
  }
  if (nextSection === 'waiting') patientQuery.cstDspCod = '';
  if (nextSection === 'patients') patientQuery.cstDspCod = '11';
  patientQuery.pageNum = 1;
  void loadPatients();
}

function selectRoom(value: string) {
  if (!(value in roomMeta) || roomKey.value === value) return;
  roomKey.value = value as RoomKey;
  selectedBed.value = null;
}

function selectBed(detail: {bed: BedCardRecord}) {
  selectedBed.value = detail.bed as ObservationBed;
}

function selectBedRow(row: ObservationBed) {
  selectedBed.value = row;
}

function bedRowClassName({row}: {row: ObservationBed}) {
  return bedKey(row) === selectedBedId.value ? 'is-selected-bed' : '';
}

function resetBedSearch() {
  bedSearch.value = '';
}

function operationButtonTitle(action: BedOperation) {
  if (!selectedBed.value) return '未选择床位';
  if (!selectedBedOccupied.value) return '当前床位没有患者';
  return action.label;
}

function patientRouteQuery(patient: WorkstationPatientDirectoryRow) {
  return {
    ...route.query,
    emgSeq: patient.emgSeq === undefined ? undefined : String(patient.emgSeq),
    patientId: patient.patientId === undefined ? undefined : String(patient.patientId),
    patientName: patient.cstNam || undefined,
    vstCad: patient.vstCad || undefined
  };
}

async function openBedOperation(action: BedOperation) {
  const patient = selectedPatient.value;
  if (!patient) {
    ElMessage.warning(selectedBed.value ? '当前为空床，无法执行患者操作' : '请先选择床位');
    return;
  }
  if (action.key === 'clear-bed') {
    await clearSelectedBed();
    return;
  }
  if (action.key === 'document-management') {
    await router.push({
      path: '/documents/records',
      query: {...patientRouteQuery(patient), mode: 'edit'}
    });
    return;
  }
  if (action.key === 'nursing-management') {
    await router.push({
      path: '/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet',
      query: patientRouteQuery(patient)
    });
    return;
  }
  await patientOperationsRef.value?.open(action.key, patient);
}

function handlePatientOperationChanged() {
  void loadBeds();
}

function roomKeyForType(type: string): RoomKey | undefined {
  return (Object.keys(roomMeta) as RoomKey[]).find(key => roomMeta[key].bedType === type);
}

function nextBedOrder(type: string) {
  const currentOrders = beds.value
    .filter(bed => String(bed.type || '') === type)
    .map(bed => Number(bed.orderNum || 0))
    .filter(Number.isFinite);
  return (currentOrders.length ? Math.max(...currentOrders) : 0) + 10;
}

function openCreateBed() {
  const type = roomMeta[roomKey.value].bedType;
  bedDialogMode.value = 'create';
  Object.assign(bedForm, {bedNum: '', bedPlace: '', type, orderNum: nextBedOrder(type), version: 0});
  bedDialogVisible.value = true;
}

function openEditBed() {
  const bed = selectedBed.value;
  if (!bed?.bedid) return;
  bedDialogMode.value = 'edit';
  Object.assign(bedForm, {
    bedNum: String(bed.bedNum || ''),
    bedPlace: String(bed.bedPlace || ''),
    type: String(bed.type || roomMeta[roomKey.value].bedType),
    orderNum: Number(bed.orderNum || 0),
    version: Number(bed.version || 0)
  });
  bedDialogVisible.value = true;
}

async function saveBed() {
  const bedNum = bedForm.bedNum.trim();
  if (!bedNum) {
    ElMessage.warning('请填写床位号');
    return;
  }
  const input: ObservationBedInput = {
    bedNum,
    bedPlace: bedForm.bedPlace.trim(),
    type: bedForm.type,
    orderNum: Number(bedForm.orderNum) || 0,
    ...(bedDialogMode.value === 'edit' ? {version: bedForm.version} : {})
  };
  isSavingBed.value = true;
  bedError.value = '';
  try {
    if (bedDialogMode.value === 'edit') {
      const bedid = selectedBed.value?.bedid;
      if (bedid === undefined || bedid === null) return;
      await updateObservationBed(apiContext.value, bedid as string | number, input);
    } else {
      await createObservationBed(apiContext.value, input);
    }
    const nextRoom = roomKeyForType(input.type);
    if (nextRoom) roomKey.value = nextRoom;
    bedDialogVisible.value = false;
    selectedBed.value = null;
    ElMessage.success(bedDialogMode.value === 'create' ? '床位已新增' : '床位已更新');
    await loadBeds();
  } catch (error) {
    const message = errorText(error, '床位保存失败');
    bedError.value = message;
    ElMessage.error(message);
  } finally {
    isSavingBed.value = false;
  }
}

async function removeSelectedBed() {
  const bed = selectedBed.value;
  const bedid = bed?.bedid;
  if (!bed || bedid === undefined || bedid === null || selectedBedOccupied.value) return;
  try {
    await ElMessageBox.confirm(`确认删除床位“${String(bed.bedNum || '')}”吗？`, '删除床位', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  isUpdatingBed.value = true;
  bedError.value = '';
  try {
    await deleteObservationBed(apiContext.value, bedid as string | number, Number(bed.version));
    selectedBed.value = null;
    ElMessage.success('床位已删除');
    await loadBeds();
  } catch (error) {
    bedError.value = errorText(error, '床位删除失败');
  } finally {
    isUpdatingBed.value = false;
  }
}

async function handleBedDrop(detail: BedCardDropDetail) {
  const sourceSequence = detail.sourceBed.emgSeq;
  const oldBedId = detail.sourceBed.bedid;
  const newBedId = detail.targetBed.bedid;
  const oldBedVersion = Number((detail.sourceBed as ObservationBed).version);
  const newBedVersion = Number((detail.targetBed as ObservationBed).version);
  if (sourceSequence === null || sourceSequence === undefined || oldBedId === null || oldBedId === undefined || newBedId === null || newBedId === undefined || oldBedId === newBedId) return;
  isUpdatingBed.value = true;
  bedError.value = '';
  try {
    await moveObservationPatient(
      apiContext.value,
      oldBedId as string | number,
      newBedId as string | number,
      sourceSequence as string | number,
      oldBedVersion,
      newBedVersion
    );
    ElMessage.success('床位调配成功');
    await loadBeds();
  } catch (error) {
    bedError.value = errorText(error, '床位调配失败');
  } finally {
    isUpdatingBed.value = false;
  }
}

async function clearSelectedBed() {
  const selected = selectedBed.value;
  const bedid = selected?.bedid;
  if (bedid === undefined || !selected?.emgSeq) return;
  try {
    await ElMessageBox.confirm('清空床位会解除当前患者与床位的关联，是否继续？', '确认清空床位', {
      type: 'warning',
      confirmButtonText: '继续清空',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  isUpdatingBed.value = true;
  bedError.value = '';
  try {
    await clearObservationBed(
      apiContext.value,
      bedid,
      selected.emgSeq as string | number,
      Number(selected.version)
    );
    selectedBed.value = null;
    ElMessage.success('床位已清空');
    await loadBeds();
  } catch (error) {
    bedError.value = errorText(error, '清空床位失败');
  } finally {
    isUpdatingBed.value = false;
  }
}

function changePage(page: number) {
  patientQuery.pageNum = page;
  void loadPatients();
}

function changePageSize(size: number) {
  patientQuery.pageSize = size;
  patientQuery.pageNum = 1;
  void loadPatients();
}

watch(() => [props.projectId, props.accessToken], () => {
  patientRows.value = [];
  beds.value = [];
  selectedBed.value = null;
  if (section.value === 'beds') void loadBeds();
  else void loadPatients();
});

onMounted(() => {
  if (section.value === 'beds') void loadBeds();
  else void loadPatients();
});
</script>

<template>
  <section class="observation-room-page">
    <header class="page-header">
      <div class="page-title-block">
        <span class="page-title-icon" aria-hidden="true"><Grid /></span>
        <div>
          <h1>{{ sectionTitle }}</h1>
          <p v-if="section === 'beds'" aria-live="polite">{{ roomMeta[roomKey].label }} · {{ occupiedBeds }} 人在床</p>
          <p v-else aria-live="polite">当前查询共 {{ patientTotal }} 人</p>
        </div>
      </div>
      <div v-if="section === 'beds'" class="page-actions">
        <ElInput v-model="bedSearch" class="bed-search" clearable placeholder="搜索患者姓名 / 就诊号 / 床位号" aria-label="搜索床位">
          <template #prefix><Search /></template>
        </ElInput>
        <ElButton :icon="Refresh" :loading="isLoadingBeds" @click="loadBeds">刷新</ElButton>
        <ElButton :icon="Edit" :disabled="!selectedBed || isUpdatingBed" @click="openEditBed">编辑</ElButton>
        <ElButton :icon="Delete" type="danger" plain :disabled="!selectedBed || selectedBedOccupied || isUpdatingBed" @click="removeSelectedBed">删除</ElButton>
        <ElButton type="primary" :icon="Plus" @click="openCreateBed">新增床位</ElButton>
      </div>
    </header>

    <nav class="section-tabs" aria-label="留观病区工作区">
      <button type="button" :class="{active: section === 'beds'}" @click="switchSection('beds')">床位卡</button>
      <button type="button" :class="{active: section === 'patients'}" @click="switchSection('patients')">留观患者</button>
      <button type="button" :class="{active: section === 'waiting'}" @click="switchSection('waiting')">待分配患者</button>
    </nav>

    <template v-if="section === 'beds'">
      <div class="workspace-toolbar">
        <div class="room-tabs" role="tablist" aria-label="床位区域">
          <button v-for="(meta, key) in roomMeta" :key="key" type="button" :class="{active: roomKey === key}" role="tab" :aria-selected="roomKey === key" @click="selectRoom(key)">
            {{ meta.label }}
          </button>
        </div>
        <div class="bed-view-actions">
          <ElCheckbox v-model="inBed" true-value="1" false-value="2" @change="loadBeds">仅显示在床患者</ElCheckbox>
          <div class="view-switch" role="group" aria-label="床位显示方式">
            <button type="button" :class="{active: bedViewMode === 'cards'}" :aria-pressed="bedViewMode === 'cards'" title="卡片视图" @click="bedViewMode = 'cards'">
              <Grid aria-hidden="true" /><span>卡片</span>
            </button>
            <button type="button" :class="{active: bedViewMode === 'list'}" :aria-pressed="bedViewMode === 'list'" title="列表视图" @click="bedViewMode = 'list'">
              <Menu aria-hidden="true" /><span>列表</span>
            </button>
          </div>
        </div>
      </div>

      <ElAlert v-if="bedError" class="page-alert" type="error" :closable="false" :title="bedError" />
      <div class="bed-workspace">
        <div class="bed-board" aria-live="polite">
          <div class="bed-results-meta">
            <strong>{{ roomMeta[roomKey].label }}</strong>
            <span>显示 {{ filteredRoomBeds.length }} / {{ bedCount }} 张床位</span>
          </div>
          <ElSkeleton v-if="isLoadingBeds" class="bed-skeleton" :rows="8" animated />
          <ElEmpty v-else-if="!bedError && !filteredRoomBeds.length" :description="roomBeds.length ? '没有匹配搜索的床位' : '当前区域暂无床位'">
            <ElButton v-if="roomBeds.length" @click="resetBedSearch">清除搜索</ElButton>
            <ElButton v-else type="primary" :icon="Plus" @click="openCreateBed">新增床位</ElButton>
          </ElEmpty>
          <BedCardList
            v-else-if="!bedError && bedViewMode === 'cards'"
            :beds="filteredRoomBeds"
            :room-type="roomMeta[roomKey].type"
            patient-number-id="0"
            :active-bed-id="selectedBedId"
            :enable-drag="true"
            :show-empty-state="true"
            @selected="selectBed"
            @drop="handleBedDrop"
            @copy-success="ElMessage.success('就诊卡号已复制')"
          />
          <div v-else-if="!bedError" class="bed-list-view">
            <ElTable
              :data="filteredRoomBeds"
              row-key="bedid"
              size="small"
              :row-class-name="bedRowClassName"
              highlight-current-row
              @row-click="selectBedRow"
            >
              <ElTableColumn prop="bedNum" label="床位" width="90" />
              <ElTableColumn label="状态" width="92"><template #default="{row}">{{ bedOccupancyLabel(row) }}</template></ElTableColumn>
              <ElTableColumn prop="cstNam" label="患者" min-width="100" show-overflow-tooltip />
              <ElTableColumn label="性别 / 年龄" width="108"><template #default="{row}">{{ bedIsOccupied(row) ? `${patientGenderLabel(row)} / ${patientAge(row)}` : '/' }}</template></ElTableColumn>
              <ElTableColumn label="分级" width="82"><template #default="{row}">{{ bedGradeLabel(row) }}</template></ElTableColumn>
              <ElTableColumn label="留观时长" width="100"><template #default="{row}">{{ bedIsOccupied(row) ? bedStayLabel(row) : '/' }}</template></ElTableColumn>
              <ElTableColumn prop="vstCad" label="就诊卡号" min-width="120" show-overflow-tooltip />
              <ElTableColumn prop="doctorName" label="主诊医生" min-width="96" show-overflow-tooltip />
              <ElTableColumn prop="preDgnCod" label="初步诊断" min-width="160" show-overflow-tooltip />
            </ElTable>
          </div>
        </div>
        <aside class="bed-detail" aria-label="床位患者操作">
          <div class="panel-heading">
            <div>
              <h2>当前选中患者</h2>
              <span>{{ selectedBed ? `${roomMeta[roomKey].label} · ${valueOf(selectedBed, 'bedNum')}` : '等待选择床位' }}</span>
            </div>
            <ElTag v-if="selectedBed" :type="selectedBedOccupied ? 'success' : 'info'" effect="plain">
              {{ bedOccupancyLabel(selectedBed) }}
            </ElTag>
          </div>

          <template v-if="selectedBed && selectedBedOccupied">
            <div class="selected-patient-hero">
              <span class="selected-avatar" aria-hidden="true">{{ patientInitial(selectedBed) }}</span>
              <div class="selected-patient-copy">
                <div class="selected-patient-name">
                  <strong>{{ valueOf(selectedBed, 'cstNam') }}</strong>
                  <span>{{ patientGenderLabel(selectedBed) }} · {{ patientAge(selectedBed) }}</span>
                </div>
                <ElTag size="small" type="warning" effect="light">{{ patientStatusLabel(selectedBed) }}</ElTag>
                <p>就诊号：{{ valueOf(selectedBed, 'vstCad') }}</p>
                <p>床位：{{ valueOf(selectedBed, 'bedNum') }}　留观 {{ bedStayLabel(selectedBed) }}</p>
              </div>
            </div>

            <section class="selected-info-section">
              <h3>基本信息</h3>
              <dl class="detail-list">
                <div><dt>急诊分级</dt><dd><span class="grade-dot" :class="{'is-critical': bedIsCritical(selectedBed)}" />{{ bedGradeLabel(selectedBed) }}</dd></div>
                <div><dt>入观时间</dt><dd>{{ valueOf(selectedBed, 'rgDate') }}</dd></div>
                <div><dt>主诊医生</dt><dd>{{ valueOf(selectedBed, 'doctorName') }}</dd></div>
                <div><dt>初步诊断</dt><dd>{{ valueOf(selectedBed, 'preDgnCod') }}</dd></div>
              </dl>
            </section>

            <div class="operation-groups">
              <section v-for="(group, groupIndex) in bedOperationGroups" :key="group.label" class="operation-group" :class="`operation-group--${groupIndex}`">
                <h3>{{ group.label }}</h3>
                <div class="operation-grid">
                  <ElButton
                    v-for="action in group.actions"
                    :key="action.key"
                    class="operation-action"
                    :class="{'is-danger-action': action.danger}"
                    :type="action.danger ? 'danger' : undefined"
                    :plain="Boolean(action.danger)"
                    :icon="action.icon"
                    :disabled="isUpdatingBed"
                    :loading="action.key === 'clear-bed' && isUpdatingBed"
                    :title="operationButtonTitle(action)"
                    @click="openBedOperation(action)"
                  >
                    {{ action.label }}
                  </ElButton>
                </div>
              </section>
            </div>
          </template>
          <div v-else-if="selectedBed" class="selected-empty-bed">
            <span class="empty-bed-icon" aria-hidden="true"><Grid /></span>
            <strong>{{ bedNumberLabel(selectedBed) }}</strong>
            <p>{{ valueOf(selectedBed, 'bedPlace') }}</p>
            <span>当前为空床，可接收患者</span>
            <div>
              <ElButton :icon="Edit" @click="openEditBed">编辑床位</ElButton>
              <ElButton type="danger" plain :icon="Delete" @click="removeSelectedBed">删除床位</ElButton>
            </div>
          </div>
          <div v-else class="bed-selection-empty">
            <span aria-hidden="true"><Grid /></span>
            <strong>未选择床位</strong>
            <p>暂无患者信息</p>
          </div>
        </aside>
      </div>
    </template>

    <template v-else>
      <form class="filter-bar" @submit.prevent="queryPatients">
        <div class="filter-field date-field"><label for="observation-date">预检日期</label><ElDatePicker id="observation-date" :model-value="dateRange" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" @update:model-value="updateDateRange" /></div>
        <div class="filter-field"><label for="observation-name">患者姓名</label><ElInput id="observation-name" v-model="patientQuery.cstNam" clearable placeholder="按姓名查询" /></div>
        <div class="filter-field"><label for="observation-card">就诊卡号</label><ElInput id="observation-card" v-model="patientQuery.vstCad" clearable placeholder="按就诊卡查询" /></div>
        <div class="filter-field"><label for="observation-status">患者类型</label><ElSelect id="observation-status" v-model="patientQuery.cstDspCod" clearable><ElOption label="全部" value="" /><ElOption label="留观患者" value="11" /><ElOption label="留抢患者" value="6" /></ElSelect></div>
        <div class="filter-checks"><ElCheckbox v-model="patientQuery.usingBed">已占用床位</ElCheckbox><ElCheckbox v-model="patientQuery.noWriteWs">未写病历</ElCheckbox></div>
        <div class="filter-actions"><ElButton @click="resetPatientQuery">重置</ElButton><ElButton type="primary" native-type="submit" :loading="isLoadingPatients">查询</ElButton></div>
      </form>
      <ElAlert v-if="patientError" class="page-alert" type="error" :closable="false" :title="patientError" />
      <section class="table-section" aria-labelledby="patient-table-title">
        <div class="panel-heading"><div><h2 id="patient-table-title">{{ sectionTitle }}</h2><span>患者数据由服务端按项目与岗位权限返回。</span></div><span v-if="isLoadingPatients" class="loading-label" role="status">正在加载</span></div>
        <div class="table-wrap">
          <ElTable :data="patientRows" row-key="emgSeq" height="100%" size="small" :empty-text="patientError ? '接口请求失败' : '当前查询暂无患者记录'">
            <ElTableColumn type="index" label="#" width="52" align="center" />
            <ElTableColumn prop="emgDat" label="预检时间" min-width="150" show-overflow-tooltip />
            <ElTableColumn prop="vstCad" label="就诊卡号" min-width="120" show-overflow-tooltip />
            <ElTableColumn prop="cstNam" label="姓名" width="88" show-overflow-tooltip />
            <ElTableColumn prop="cstSexCodName" label="性别" width="68" />
            <ElTableColumn label="年龄" width="82"><template #default="{row}">{{ patientAge(row) }}</template></ElTableColumn>
            <ElTableColumn prop="emgDepCodName" label="分级" width="88" show-overflow-tooltip />
            <ElTableColumn label="床位" min-width="110" show-overflow-tooltip><template #default="{row}">{{ patientBed(row) }}</template></ElTableColumn>
            <ElTableColumn prop="cstDspCodName" label="患者类型" min-width="100" show-overflow-tooltip />
            <ElTableColumn prop="preDgnCod" label="初步印象" min-width="180" show-overflow-tooltip />
            <ElTableColumn prop="doctorName" label="负责医生" min-width="100" show-overflow-tooltip />
          </ElTable>
        </div>
      </section>
      <footer class="pagination-footer"><Pagination v-model="pageConfig" :page-sizes="[20, 50, 100]" @turning-page="changePage" @turning-size="changePageSize" /></footer>
    </template>

    <ElDialog v-model="bedDialogVisible" :title="bedDialogTitle" width="min(520px, calc(100vw - 32px))" destroy-on-close align-center>
      <ElForm class="bed-form" label-position="top" @submit.prevent="saveBed">
        <ElFormItem label="床位号" required>
          <ElInput v-model="bedForm.bedNum" maxlength="64" autofocus :disabled="bedDialogMode === 'edit' && selectedBedOccupied" @keyup.enter="saveBed" />
        </ElFormItem>
        <ElFormItem label="床位区域" required>
          <ElSelect v-model="bedForm.type" :disabled="bedDialogMode === 'edit' && selectedBedOccupied">
            <ElOption v-for="meta in roomMeta" :key="meta.bedType" :label="meta.label" :value="meta.bedType" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="床位位置">
          <ElInput v-model="bedForm.bedPlace" maxlength="150" placeholder="例如：留观区 A 区" />
        </ElFormItem>
        <ElFormItem label="显示顺序">
          <ElInputNumber v-model="bedForm.orderNum" :min="0" :max="9999" controls-position="right" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="bedDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="isSavingBed" @click="saveBed">保存</ElButton>
      </template>
    </ElDialog>

    <WorkstationPatientOperations
      ref="patientOperationsRef"
      role="nurse"
      :project-id="projectId"
      :api-base-url="apiBaseUrl"
      :access-token="accessToken"
      :hospital-code="user?.hospitalCode"
      @changed="handlePatientOperationChanged"
    />
  </section>
</template>

<style scoped>
.observation-room-page {
  min-height: 100%;
  color: #28364a;
  background: #f5f7fb;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
}

.page-header {
  display: flex;
  min-height: 76px;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 15px 22px;
  border-bottom: 1px solid #e3e8ef;
  background: #fff;
}
.page-title-block { display: flex; min-width: 0; align-items: center; gap: 11px; }
.page-title-icon {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  place-items: center;
  border-radius: 7px;
  color: #0c68d6;
  background: #edf5ff;
}
.page-title-icon svg { width: 19px; height: 19px; }
.page-title-block h1 { margin: 0; color: #1f2e43; font-size: 20px; font-weight: 750; line-height: 1.2; }
.page-title-block p { margin: 4px 0 0; color: #728095; font-size: 11px; }
.page-actions { display: flex; min-width: 0; align-items: center; justify-content: flex-end; gap: 8px; }
.bed-search { width: 300px; }
.bed-search :deep(.el-input__wrapper) { min-height: 34px; border-radius: 6px; }
.page-actions :deep(.el-button) { min-height: 34px; margin-left: 0; border-radius: 6px; }

.section-tabs {
  display: flex;
  min-height: 46px;
  align-items: flex-end;
  gap: 4px;
  padding: 0 22px;
  border-bottom: 1px solid #dfe5ed;
  background: #fff;
}
.section-tabs button {
  position: relative;
  min-height: 45px;
  border: 0;
  padding: 0 18px;
  color: #596a7f;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
}
.section-tabs button::after { position: absolute; right: 16px; bottom: -1px; left: 16px; height: 2px; background: transparent; content: ''; }
.section-tabs button:hover { color: #0c68d6; }
.section-tabs button:focus-visible { outline: 2px solid rgb(12 104 214 / 28%); outline-offset: -3px; }
.section-tabs button.active { color: #0c68d6; font-weight: 700; }
.section-tabs button.active::after { background: #0c68d6; }

.workspace-toolbar,
.filter-bar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  padding: 12px 22px;
  border-bottom: 1px solid #e1e6ed;
  background: #fff;
}
.room-tabs { display: flex; min-width: 0; flex: 1 1 auto; align-items: center; gap: 6px; }
.room-tabs button {
  min-height: 30px;
  border: 1px solid #dce3ec;
  border-radius: 5px;
  padding: 0 10px;
  color: #56677c;
  background: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  white-space: nowrap;
}
.room-tabs button:hover { border-color: #93bcea; color: #0c68d6; }
.room-tabs button:focus-visible,
.view-switch button:focus-visible { outline: 2px solid rgb(12 104 214 / 24%); outline-offset: 2px; }
.room-tabs button.active { border-color: #0c68d6; color: #fff; background: #0c68d6; }
.bed-view-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 10px; }
.view-switch { display: inline-flex; overflow: hidden; border: 1px solid #d7e0ea; border-radius: 5px; background: #f8fafc; }
.view-switch button {
  display: inline-flex;
  min-width: 64px;
  min-height: 30px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 0;
  padding: 0 8px;
  color: #6a788a;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
}
.view-switch button + button { border-left: 1px solid #d7e0ea; }
.view-switch button svg { width: 14px; height: 14px; }
.view-switch button.active { color: #0c68d6; background: #eaf4ff; font-weight: 650; }

.page-alert { margin: 12px 22px 0; border-radius: 5px; }
.bed-workspace {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) 350px;
  align-items: start;
  gap: 16px;
  padding: 14px 22px 22px;
}
.bed-board { min-width: 0; }
.bed-results-meta { display: flex; min-height: 30px; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.bed-results-meta strong { color: #33445a; font-size: 12px; }
.bed-results-meta span { color: #7c8999; font-size: 10px; }
.bed-skeleton { padding: 10px; border: 1px solid #e1e7ee; border-radius: 7px; background: #fff; }
.bed-list-view { overflow: hidden; border: 1px solid #dfe5ed; border-radius: 7px; background: #fff; }
.bed-list-view :deep(.el-table th.el-table__cell) { height: 38px; color: #56677a; background: #f6f8fb; }
.bed-list-view :deep(.el-table td.el-table__cell) { height: 39px; cursor: pointer; }
.bed-list-view :deep(.el-table .is-selected-bed td.el-table__cell) { background: #edf5ff; }

.bed-detail {
  position: sticky;
  top: 14px;
  width: 350px;
  max-height: calc(100dvh - 136px);
  overflow-x: hidden;
  overflow-y: auto;
  border: 1px solid #dce3eb;
  border-radius: 7px;
  background: #fff;
  box-shadow: 0 2px 7px rgb(24 57 94 / 7%);
}
.panel-heading {
  position: sticky;
  z-index: 2;
  top: 0;
  display: flex;
  min-height: 55px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 14px;
  border-bottom: 1px solid #e8edf2;
  background: #fff;
}
.panel-heading h2 { margin: 0; color: #27374d; font-size: 13px; font-weight: 750; }
.panel-heading span { display: block; margin-top: 3px; color: #7b8898; font-size: 10px; }
.panel-heading .loading-label { flex: 0 0 auto; margin: 0; color: #0c68d6; }

.selected-patient-hero { display: grid; grid-template-columns: 54px minmax(0, 1fr); gap: 11px; padding: 14px; border-bottom: 1px solid #edf1f5; }
.selected-avatar {
  display: grid;
  width: 54px;
  height: 54px;
  place-items: center;
  border-radius: 50%;
  color: #176fcf;
  background: #e7f2ff;
  box-shadow: inset 0 0 0 1px #cfe3fa;
  font-size: 18px;
  font-weight: 750;
}
.selected-patient-copy { min-width: 0; }
.selected-patient-name { display: flex; min-width: 0; align-items: baseline; gap: 8px; }
.selected-patient-name strong { overflow: hidden; color: #203047; font-size: 15px; text-overflow: ellipsis; white-space: nowrap; }
.selected-patient-name span { flex: 0 0 auto; color: #647389; font-size: 10px; }
.selected-patient-copy :deep(.el-tag) { margin-top: 5px; border-radius: 9px; }
.selected-patient-copy p { margin: 6px 0 0; overflow: hidden; color: #66758a; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }

.selected-info-section { padding: 11px 14px 12px; border-bottom: 1px solid #edf1f5; }
.selected-info-section h3,
.operation-group h3 { margin: 0 0 8px; color: #47576c; font-size: 10px; font-weight: 750; }
.detail-list { display: grid; gap: 7px; margin: 0; }
.detail-list div { display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 8px; font-size: 11px; }
.detail-list dt { color: #8490a0; }
.detail-list dd { min-width: 0; margin: 0; overflow: hidden; color: #3d4c61; text-overflow: ellipsis; white-space: nowrap; }
.grade-dot { display: inline-block; width: 7px; height: 7px; margin-right: 6px; border-radius: 50%; background: #efb41f; vertical-align: 1px; }
.grade-dot.is-critical { background: #dc3434; }

.operation-groups { padding: 11px 12px 14px; }
.operation-group + .operation-group { margin-top: 12px; padding-top: 11px; border-top: 1px solid #edf1f5; }
.operation-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; }
.operation-grid :deep(.el-button) {
  display: flex;
  min-width: 0;
  min-height: 62px;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  margin: 0;
  border-color: #dfe6ee;
  border-radius: 6px;
  padding: 5px 2px;
  color: #3e70aa;
  background: #fff;
}
.operation-grid :deep(.el-button + .el-button) { margin-left: 0; }
.operation-grid :deep(.el-button:hover) { border-color: #a9c9eb; color: #0c68d6; background: #f4f9ff; }
.operation-grid :deep(.el-button .el-icon) { margin-right: 0; font-size: 18px; }
.operation-grid :deep(.el-button > span) { max-width: 100%; font-size: 9px; line-height: 1.2; white-space: normal; }
.operation-group--1 .operation-grid :deep(.el-button) { color: #397fc0; }
.operation-group--2 .operation-grid :deep(.el-button) { color: #7658bb; }
.operation-group--3 .operation-grid :deep(.el-button) { color: #567292; }
.operation-grid :deep(.is-danger-action) { border-color: #f2d6d6; color: #d83b3b; background: #fffafa; }

.selected-empty-bed,
.bed-selection-empty {
  display: grid;
  min-height: 290px;
  place-content: center;
  justify-items: center;
  padding: 24px;
  color: #7c8999;
  text-align: center;
}
.selected-empty-bed > span:first-child,
.bed-selection-empty > span {
  display: grid;
  width: 58px;
  height: 58px;
  place-items: center;
  border-radius: 50%;
  color: #7994b7;
  background: #edf2f8;
}
.selected-empty-bed svg,
.bed-selection-empty svg { width: 25px; height: 25px; }
.selected-empty-bed strong,
.bed-selection-empty strong { margin-top: 10px; color: #34445a; font-size: 15px; }
.selected-empty-bed p,
.bed-selection-empty p { margin: 5px 0 0; font-size: 10px; }
.selected-empty-bed > span:not(:first-child) { margin-top: 4px; font-size: 10px; }
.selected-empty-bed > div { display: flex; gap: 7px; margin-top: 15px; }

.filter-bar { flex-wrap: wrap; }
.filter-actions,
.filter-checks { display: flex; align-items: center; gap: 8px; }
.filter-checks { min-height: 32px; }
.filter-field { min-width: 142px; flex: 1 1 142px; }
.date-field { flex-basis: 260px; }
.filter-field label { display: block; margin-bottom: 5px; color: #536579; font-size: 11px; line-height: 1; }
.filter-field :deep(.el-input),
.filter-field :deep(.el-select),
.filter-field :deep(.el-date-editor) { width: 100%; }
.filter-field :deep(.el-input__wrapper),
.filter-field :deep(.el-range-editor.el-input__wrapper) { min-height: 32px; border-radius: 5px; }
.bed-form :deep(.el-select),
.bed-form :deep(.el-input-number) { width: 100%; }
.table-section { display: flex; min-width: 0; min-height: 360px; flex-direction: column; margin: 14px 22px 0; overflow: hidden; border: 1px solid #dce3eb; border-radius: 7px; background: #fff; }
.table-wrap { min-width: 0; min-height: 0; flex: 1 1 auto; overflow: auto; }
.table-wrap :deep(.el-table) { height: 100%; }
.table-wrap :deep(.el-table th.el-table__cell) { height: 36px; padding: 5px 0; color: #536579; font-weight: 700; background: #f7f9fb; }
.table-wrap :deep(.el-table td.el-table__cell) { height: 36px; padding: 4px 0; }
.table-wrap :deep(.el-table .cell) { padding: 0 8px; font-size: 11px; line-height: 24px; }
.pagination-footer { display: flex; min-height: 48px; align-items: center; justify-content: flex-end; padding: 2px 22px; border-top: 1px solid #dce3eb; background: #fff; }

@media (max-width: 1180px) {
  .page-header { align-items: flex-start; }
  .page-actions { flex-wrap: wrap; }
  .bed-search { width: 260px; }
}

@media (max-width: 980px) {
  .bed-workspace { grid-template-columns: 1fr; }
  .bed-detail { position: static; width: 100%; max-height: none; }
  .operation-grid { grid-template-columns: repeat(auto-fit, minmax(74px, 1fr)); }
}

@media (max-width: 760px) {
  .page-header,
  .workspace-toolbar,
  .filter-bar { padding-right: 12px; padding-left: 12px; }
  .page-header { flex-direction: column; }
  .page-actions { width: 100%; justify-content: flex-start; }
  .bed-search { width: 100%; }
  .section-tabs { overflow-x: auto; padding-right: 12px; padding-left: 12px; }
  .workspace-toolbar { align-items: stretch; flex-direction: column; }
  .room-tabs { width: 100%; overflow-x: auto; }
  .bed-view-actions { width: 100%; justify-content: space-between; }
  .page-alert { margin-right: 12px; margin-left: 12px; }
  .bed-workspace { padding-right: 12px; padding-left: 12px; }
  .filter-actions,
  .filter-checks { width: 100%; }
  .filter-actions { justify-content: flex-end; }
  .filter-field,
  .date-field { width: 100%; min-width: 100%; }
  .table-section { margin-right: 12px; margin-left: 12px; }
  .pagination-footer { justify-content: flex-start; overflow-x: auto; padding-right: 12px; padding-left: 12px; }
}

@media (max-width: 420px) {
  .page-actions :deep(.el-button) { flex: 1 1 auto; }
  .operation-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
