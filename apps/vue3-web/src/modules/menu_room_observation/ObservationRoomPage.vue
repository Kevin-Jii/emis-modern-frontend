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
  List,
  Memo,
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
    label: '核心业务',
    actions: [
      {key: 'document-management', label: '医疗文书', icon: Document},
      {key: 'nursing-management', label: '护理管理', icon: FirstAidKit},
      {key: 'edit-information', label: '修改信息', icon: Edit},
      {key: 'outcome-register', label: '转归登记', icon: Operation},
      {key: 'bed-allocation', label: '床位调配', icon: Switch},
      {key: 'clear-bed', label: '清空床位', icon: CircleCloseFilled, danger: true}
    ]
  },
  {
    label: '诊疗记录',
    actions: [
      {key: 'temperature-sheet', label: '体温单', icon: Clock},
      {key: 'temporary-order', label: '临时医嘱', icon: Memo},
      {key: 'long-term-order', label: '长期医嘱', icon: List},
      {key: 'health-education', label: '健康宣教', icon: Reading},
      {key: 'consultation-register', label: '会诊申请', icon: ChatLineRound},
      {key: 'exam-results', label: '检查检验', icon: Search}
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

function valueOf(record: Record<string, unknown>, key: string) {
  const value = record[key];
  return value === undefined || value === null || value === '' ? '未填写' : String(value);
}

function patientAge(patient: ObservationPatient) {
  if (patient.cstAge === undefined || patient.cstAge === null || patient.cstAge === '') return '未填写';
  return `${patient.cstAge}${patient.cstAgeCodeNam || '岁'}`;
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
  if (value in roomMeta) roomKey.value = value as RoomKey;
}

function selectBed(detail: {bed: BedCardRecord}) {
  selectedBed.value = detail.bed as ObservationBed;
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
      <div class="page-header-meta" aria-live="polite">
        <span>{{ sectionTitle }}</span>
        <strong v-if="section === 'beds'">{{ occupiedBeds }} / {{ bedCount }}</strong>
        <strong v-else>{{ patientTotal }}</strong>
        <span>人</span>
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
        <div class="toolbar-actions">
          <ElCheckbox v-model="inBed" true-value="1" false-value="2" @change="loadBeds">仅显示在床患者</ElCheckbox>
          <ElButton size="small" :icon="Plus" @click="openCreateBed">新增床位</ElButton>
          <ElButton size="small" :icon="Edit" :disabled="!selectedBed || isUpdatingBed" @click="openEditBed">编辑</ElButton>
          <ElButton size="small" :icon="Delete" :disabled="!selectedBed || selectedBedOccupied || isUpdatingBed" @click="removeSelectedBed">删除</ElButton>
          <ElButton size="small" :icon="Refresh" :loading="isLoadingBeds" @click="loadBeds">刷新</ElButton>
        </div>
      </div>

      <ElAlert v-if="bedError" class="page-alert" type="error" :closable="false" :title="bedError" />
      <div class="bed-workspace">
        <div class="bed-board" aria-live="polite">
          <ElSkeleton v-if="isLoadingBeds" :rows="6" animated />
          <ElEmpty v-else-if="!bedError && !roomBeds.length" description="当前区域暂无床位">
            <ElButton type="primary" :icon="Plus" @click="openCreateBed">新增床位</ElButton>
          </ElEmpty>
          <BedCardList
            v-else-if="!bedError"
            :beds="roomBeds"
            :room-type="roomMeta[roomKey].type"
            patient-number-id="0"
            :active-bed-id="selectedBedId"
            :enable-drag="true"
            :show-empty-state="true"
            @selected="selectBed"
            @drop="handleBedDrop"
            @copy-success="ElMessage.success('就诊卡号已复制')"
          />
        </div>
        <aside class="bed-detail" aria-label="床位患者操作">
          <div class="panel-heading">
            <div>
              <h2>床位操作</h2>
              <span>{{ selectedBed ? `${roomMeta[roomKey].label} · ${valueOf(selectedBed, 'bedNum')}` : '未选择床位' }}</span>
            </div>
            <ElTag v-if="selectedBed" :type="selectedBedOccupied ? 'success' : 'info'" effect="plain">
              {{ selectedBedOccupied ? '已占用' : '空床' }}
            </ElTag>
          </div>

          <div v-if="selectedBed" class="selected-bed-summary">
            <dl class="detail-list">
              <div><dt>患者</dt><dd>{{ selectedBedOccupied ? valueOf(selectedBed, 'cstNam') : '暂无患者' }}</dd></div>
              <div><dt>就诊卡</dt><dd>{{ selectedBedOccupied ? valueOf(selectedBed, 'vstCad') : '/' }}</dd></div>
              <div><dt>年龄 / 性别</dt><dd>{{ selectedBedOccupied ? `${patientAge(selectedBed)} · ${valueOf(selectedBed, 'cstSexCodName')}` : '/' }}</dd></div>
              <div><dt>急诊分级</dt><dd>{{ selectedBedOccupied ? valueOf(selectedBed, 'emgDepCodName') : '/' }}</dd></div>
              <div><dt>入观时间</dt><dd>{{ selectedBedOccupied ? valueOf(selectedBed, 'rgDate') : '/' }}</dd></div>
              <div><dt>床位位置</dt><dd>{{ valueOf(selectedBed, 'bedPlace') }}</dd></div>
            </dl>
          </div>
          <ElEmpty v-else class="bed-selection-empty" :image-size="54" description="未选择床位" />

          <div class="operation-groups" :aria-disabled="!selectedBedOccupied">
            <section v-for="group in bedOperationGroups" :key="group.label" class="operation-group">
              <h3>{{ group.label }}</h3>
              <div class="operation-grid">
                <ElButton
                  v-for="action in group.actions"
                  :key="action.key"
                  size="small"
                  :type="action.danger ? 'danger' : undefined"
                  :plain="Boolean(action.danger)"
                  :icon="action.icon"
                  :disabled="!selectedBedOccupied || isUpdatingBed"
                  :loading="action.key === 'clear-bed' && isUpdatingBed"
                  :title="operationButtonTitle(action)"
                  @click="openBedOperation(action)"
                >
                  {{ action.label }}
                </ElButton>
              </div>
            </section>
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
.observation-room-page { display: flex; min-height: 100%; flex-direction: column; color: #253746; background: #f3f6f8; }
.page-header { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 18px; padding: 18px 22px 14px; border-bottom: 1px solid #dce5e9; background: #fff; }
.page-header-meta { display: flex; align-items: baseline; gap: 5px; color: #61717a; font-size: 13px; white-space: nowrap; }
.page-header-meta strong { color: #2f7c80; font-size: 22px; line-height: 1; }
.section-tabs { display: flex; flex: 0 0 auto; gap: 2px; padding: 0 22px; border-bottom: 1px solid #dce5e9; background: #fff; }
.section-tabs button, .room-tabs button { min-height: 38px; border: 0; color: #60747c; background: transparent; cursor: pointer; font: inherit; font-size: 13px; }
.section-tabs button { position: relative; padding: 0 16px; }
.section-tabs button::after { position: absolute; right: 16px; bottom: -1px; left: 16px; height: 2px; background: transparent; content: ''; }
.section-tabs button.active { color: #1f6870; font-weight: 700; }
.section-tabs button.active::after { background: #2f7c80; }
.workspace-toolbar, .filter-bar { display: flex; flex: 0 0 auto; align-items: flex-end; gap: 12px; flex-wrap: wrap; padding: 14px 22px; border-bottom: 1px solid #dce5e9; background: #fff; }
.room-tabs { display: flex; align-items: center; gap: 4px; margin-right: auto; }
.room-tabs button { min-height: 30px; padding: 0 12px; border: 1px solid #d4e0e3; border-radius: 3px; background: #fff; }
.room-tabs button.active { border-color: #2f7c80; color: #fff; background: #2f7c80; }
.toolbar-actions, .filter-actions, .filter-checks { display: flex; align-items: center; gap: 8px; }
.filter-checks { min-height: 32px; }
.filter-field { flex: 1 1 142px; min-width: 142px; }
.date-field { flex-basis: 260px; }
.filter-field label { display: block; margin-bottom: 5px; color: #536873; font-size: 12px; line-height: 1; }
.filter-field :deep(.el-input), .filter-field :deep(.el-select), .filter-field :deep(.el-date-editor) { width: 100%; }
.filter-field :deep(.el-input__wrapper), .filter-field :deep(.el-range-editor.el-input__wrapper) { min-height: 32px; border-radius: 3px; }
.page-alert { flex: 0 0 auto; margin: 12px 22px 0; border-radius: 3px; }
.bed-workspace { display: flex; min-height: 0; flex: 1 1 auto; gap: 14px; padding: 14px 22px 18px; }
.bed-board { min-width: 0; flex: 1 1 auto; overflow: auto; padding: 12px; border: 1px solid #dce5e9; background: #fff; }
.bed-detail { display: flex; width: 330px; flex: 0 0 330px; flex-direction: column; overflow: auto; border: 1px solid #dce5e9; background: #fff; }
.panel-heading { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 12px; min-height: 54px; padding: 8px 14px; border-bottom: 1px solid #e8eef0; }
.panel-heading h2 { margin: 0; color: #264754; font-size: 14px; font-weight: 700; }
.panel-heading span { display: block; margin-top: 3px; color: #71818a; font-size: 11px; }
.panel-heading .loading-label { flex: 0 0 auto; margin: 0; color: #2f7c80; }
.selected-bed-summary { flex: 0 0 auto; border-bottom: 1px solid #e8eef0; }
.detail-list { margin: 0; padding: 8px 14px; }
.detail-list div { display: flex; gap: 12px; padding: 7px 0; border-bottom: 1px solid #eef2f3; font-size: 12px; }
.detail-list div:last-child { border-bottom: 0; }
.detail-list dt { width: 66px; flex: 0 0 66px; color: #71818a; }
.detail-list dd { min-width: 0; margin: 0; overflow: hidden; color: #253746; text-overflow: ellipsis; white-space: nowrap; }
.bed-selection-empty { min-height: 142px; flex: 0 0 142px; border-bottom: 1px solid #e8eef0; }
.operation-groups { padding: 11px 12px 14px; }
.operation-group + .operation-group { margin-top: 13px; padding-top: 12px; border-top: 1px solid #edf1f3; }
.operation-group h3 { margin: 0 0 7px; color: #5f737c; font-size: 11px; font-weight: 700; letter-spacing: 0; }
.operation-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
.operation-grid :deep(.el-button) { width: 100%; min-width: 0; min-height: 30px; justify-content: flex-start; margin: 0; border-radius: 3px; }
.operation-grid :deep(.el-button + .el-button) { margin-left: 0; }
.operation-grid :deep(.el-button > span) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bed-form :deep(.el-select), .bed-form :deep(.el-input-number) { width: 100%; }
.table-section { display: flex; min-width: 0; min-height: 280px; flex: 1 1 auto; flex-direction: column; margin: 14px 22px 0; overflow: hidden; border: 1px solid #dce5e9; background: #fff; }
.table-wrap { min-width: 0; min-height: 0; flex: 1 1 auto; overflow: auto; }
.table-wrap :deep(.el-table) { height: 100%; }
.table-wrap :deep(.el-table th.el-table__cell) { height: 36px; padding: 5px 0; color: #536873; font-weight: 700; background: #f7fafb; }
.table-wrap :deep(.el-table td.el-table__cell) { height: 36px; padding: 4px 0; }
.table-wrap :deep(.el-table .cell) { padding: 0 8px; font-size: 12px; line-height: 24px; }
.pagination-footer { display: flex; flex: 0 0 48px; min-height: 48px; align-items: center; justify-content: flex-end; padding: 2px 22px; border-top: 1px solid #dce5e9; background: #fff; }
@media (max-width: 900px) {
  .page-header, .workspace-toolbar, .filter-bar { padding-right: 12px; padding-left: 12px; }
  .page-header { align-items: flex-start; }
  .section-tabs { overflow-x: auto; padding-right: 12px; padding-left: 12px; }
  .toolbar-actions, .filter-actions, .filter-checks { width: 100%; }
  .toolbar-actions, .filter-actions { justify-content: flex-end; }
  .room-tabs { width: 100%; margin-right: 0; overflow-x: auto; }
  .filter-field, .date-field { width: 100%; min-width: 100%; }
  .page-alert { margin-right: 12px; margin-left: 12px; }
  .bed-workspace { flex-direction: column; padding-right: 12px; padding-left: 12px; }
  .bed-detail { width: 100%; flex-basis: auto; }
  .operation-grid { grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)); }
  .table-section { margin-right: 12px; margin-left: 12px; }
  .pagination-footer { justify-content: flex-start; overflow-x: auto; padding-right: 12px; padding-left: 12px; }
}
</style>
