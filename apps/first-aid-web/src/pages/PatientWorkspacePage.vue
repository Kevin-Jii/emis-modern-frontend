<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {EmisDialog, EmisDrawer} from '@emis/ui-vue';
import {
  ElAlert,
  ElButton,
  ElDatePicker,
  ElDescriptions,
  ElDescriptionsItem,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElOption,
  ElPagination,
  ElSelect,
  ElSkeleton,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTimeline,
  ElTimelineItem,
  ElMessage,
  type FormInstance,
  type FormRules
} from 'element-plus';
import {
  ArrowRight,
  EditPen,
  Files,
  Plus,
  Refresh,
  Search,
  Switch,
  View
} from '@element-plus/icons-vue';
import {
  createFirstAidPatient,
  FirstAidPatientApiError,
  getFirstAidPatient,
  listFirstAidPatients,
  transitionFirstAidEncounter,
  updateFirstAidPatient,
  type FirstAidCenterType,
  type FirstAidEncounter,
  type FirstAidEncounterEvent,
  type FirstAidEncounterStatus,
  type FirstAidPatientDetail,
  type FirstAidPatientPermissions,
  type FirstAidPatientRecord
} from '../api/first-aid-patient-api';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

const route = useRoute();
const router = useRouter();
const centerMap: Record<FirstAidCenterType, {
  name: string;
  shortName: string;
  legacyType: '1' | '2' | '3';
  description: string;
  image: string;
}> = {
  'chest-pain': {
    name: '胸痛中心', shortName: '胸痛', legacyType: '1',
    description: '胸痛患者救治登记、专病资料维护与状态协同',
    image: '/legacy/public/static/img/hert.png'
  },
  stroke: {
    name: '卒中中心', shortName: '卒中', legacyType: '2',
    description: '卒中患者绿色通道、关键就诊信息与状态协同',
    image: '/legacy/public/static/img/head.png'
  },
  trauma: {
    name: '创伤中心', shortName: '创伤', legacyType: '3',
    description: '严重创伤患者救治登记、复苏资料与状态协同',
    image: '/legacy/public/static/img/vulnus.png'
  }
};

const rawCenterType = computed(() => String(route.params.centerType || ''));
const centerType = computed<FirstAidCenterType | null>(() => rawCenterType.value in centerMap ? rawCenterType.value as FirstAidCenterType : null);
const center = computed(() => centerType.value ? centerMap[centerType.value] : null);
const apiContext = computed(() => ({
  projectId: props.projectId,
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));

const statusOptions: Array<{value: FirstAidEncounterStatus; label: string}> = [
  {value: 'REGISTERED', label: '已登记'},
  {value: 'IN_TREATMENT', label: '救治中'},
  {value: 'COMPLETED', label: '已完成'},
  {value: 'ARCHIVED', label: '已归档'}
];
const transitions: Record<FirstAidEncounterStatus, FirstAidEncounterStatus[]> = {
  REGISTERED: ['IN_TREATMENT', 'COMPLETED'],
  IN_TREATMENT: ['COMPLETED'],
  COMPLETED: ['IN_TREATMENT', 'ARCHIVED'],
  ARCHIVED: []
};

const loading = ref(false);
const errorMessage = ref('');
const permissionDenied = ref(false);
const rows = ref<FirstAidPatientRecord[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<FirstAidPatientPermissions>({canQuery: true, canCreate: false, canUpdate: false});
const filters = reactive({keyword: '', status: '' as FirstAidEncounterStatus | ''});
const dateRange = ref<[string, string] | []>([]);

type PatientFormModel = {
  mpiPatientId: string;
  medicalRecordNo: string;
  patientName: string;
  gender: string;
  birthDate: string;
  identityNumber: string;
  phone: string;
  address: string;
  legacyEmgSeq: string;
  visitNo: string;
  arrivedAt: string;
  diagnosis: string;
  remark: string;
};

const formOpen = ref(false);
const formMode = ref<'create' | 'edit'>('create');
const formSaving = ref(false);
const formRef = ref<FormInstance>();
const form = reactive<PatientFormModel>(emptyPatientForm());
const editingRecord = ref<FirstAidPatientRecord | null>(null);
const detailOpen = ref(false);
const detailLoading = ref(false);
const detailError = ref('');
const detail = ref<FirstAidPatientDetail | null>(null);
const selectedEncounterId = ref(0);
const transitionOpen = ref(false);
const transitionSaving = ref(false);
const transitionForm = reactive({targetStatus: '' as FirstAidEncounterStatus | '', note: ''});

const formRules: FormRules<PatientFormModel> = {
  patientName: [
    {required: true, message: '请输入患者姓名', trigger: 'blur'},
    {max: 100, message: '不能超过 100 个字符', trigger: 'blur'}
  ],
  arrivedAt: [{required: true, message: '请选择到院时间', trigger: 'change'}]
};

const selectedEncounter = computed(() => {
  const encounters = detail.value?.encounters || [];
  return encounters.find(item => item.encounterId === selectedEncounterId.value) || encounters[0] || null;
});
const selectedEvents = computed(() => (detail.value?.events || []).filter(event => event.encounterId === selectedEncounter.value?.encounterId));
const availableTransitions = computed(() => selectedEncounter.value ? transitions[selectedEncounter.value.status] : []);

function emptyPatientForm(): PatientFormModel {
  return {
    mpiPatientId: '', medicalRecordNo: '', patientName: '', gender: '', birthDate: '',
    identityNumber: '', phone: '', address: '', legacyEmgSeq: '', visitNo: '',
    arrivedAt: currentDateTimeValue(), diagnosis: '', remark: ''
  };
}

function currentDateTimeValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 19);
}

function resetForm() {
  Object.assign(form, emptyPatientForm());
  editingRecord.value = null;
  formRef.value?.clearValidate();
}

function statusLabel(status?: string) {
  return statusOptions.find(item => item.value === status)?.label || status || '未设置';
}

function statusType(status?: string): 'info' | 'primary' | 'success' | 'warning' {
  if (status === 'IN_TREATMENT') return 'primary';
  if (status === 'COMPLETED') return 'success';
  if (status === 'ARCHIVED') return 'info';
  return 'warning';
}

function genderLabel(gender?: string) {
  const value = String(gender || '').toUpperCase();
  if (['1', 'M', 'MALE', '男'].includes(value)) return '男';
  if (['2', 'F', 'FEMALE', '女'].includes(value)) return '女';
  return gender || '未录入';
}

function ageLabel(birthDate?: string) {
  if (!birthDate) return '年龄未录入';
  const birth = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return birthDate;
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) years--;
  return years >= 0 ? `${years} 岁` : birthDate;
}

function formatDateTime(value?: string) {
  if (!value) return '未设置';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  }).format(date);
}

function apiErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

async function loadList() {
  if (!centerType.value) return;
  loading.value = true;
  errorMessage.value = '';
  permissionDenied.value = false;
  try {
    const result = await listFirstAidPatients(apiContext.value, {
      centerType: centerType.value,
      keyword: filters.keyword.trim() || undefined,
      status: filters.status || undefined,
      startTime: dateRange.value[0] || undefined,
      endTime: dateRange.value[1] || undefined,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    });
    rows.value = result.rows;
    total.value = result.total;
    pageNum.value = result.pageNum;
    pageSize.value = result.pageSize;
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    if (error instanceof FirstAidPatientApiError && error.status === 403) {
      permissionDenied.value = true;
    } else {
      errorMessage.value = apiErrorMessage(error, '查询患者失败');
    }
  } finally {
    loading.value = false;
  }
}

function search() {
  pageNum.value = 1;
  void loadList();
}

function resetFilters() {
  filters.keyword = '';
  filters.status = '';
  dateRange.value = [];
  pageNum.value = 1;
  void loadList();
}

function switchCenter(target: FirstAidCenterType) {
  if (target === centerType.value) return;
  const targetCenter = centerMap[target];
  window.sessionStorage.setItem('first-aid.center', target);
  window.sessionStorage.setItem('jiJiuType', targetCenter.legacyType);
  void router.push({path: `/first-aid/centers/${target}`, query: {center_type: targetCenter.legacyType}});
}

function openCreate() {
  resetForm();
  formMode.value = 'create';
  formOpen.value = true;
}

function fillForm(record: FirstAidPatientRecord) {
  Object.assign(form, {
    mpiPatientId: record.patient.mpiPatientId || '',
    medicalRecordNo: record.patient.medicalRecordNo || '',
    patientName: record.patient.patientName || '',
    gender: record.patient.gender || '',
    birthDate: record.patient.birthDate || '',
    identityNumber: record.patient.identityNumber || '',
    phone: record.patient.phone || '',
    address: record.patient.address || '',
    legacyEmgSeq: record.encounter.legacyEmgSeq || '',
    visitNo: record.encounter.visitNo || '',
    arrivedAt: record.encounter.arrivedAt || currentDateTimeValue(),
    diagnosis: record.encounter.diagnosis || '',
    remark: record.encounter.remark || ''
  });
}

function openEdit(record?: FirstAidPatientRecord) {
  const target = record || (detail.value && selectedEncounter.value ? {patient: detail.value.patient, encounter: selectedEncounter.value} : null);
  if (!target) return;
  editingRecord.value = target;
  fillForm(target);
  formMode.value = 'edit';
  formOpen.value = true;
}

async function savePatient() {
  if (!centerType.value || !formRef.value || !(await formRef.value.validate().catch(() => false))) return;
  formSaving.value = true;
  try {
    let saved: FirstAidPatientDetail;
    if (formMode.value === 'edit' && editingRecord.value) {
      const current = editingRecord.value;
      saved = await updateFirstAidPatient(apiContext.value, current.patient.patientId, centerType.value, {
        patientVersion: current.patient.version,
        encounterId: current.encounter.encounterId,
        encounterVersion: current.encounter.version,
        mpiPatientId: form.mpiPatientId.trim(),
        medicalRecordNo: form.medicalRecordNo.trim(),
        patientName: form.patientName.trim(),
        gender: form.gender,
        birthDate: form.birthDate,
        identityNumber: form.identityNumber.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        visitNo: form.visitNo.trim(),
        arrivedAt: form.arrivedAt,
        diagnosis: form.diagnosis.trim(),
        remark: form.remark.trim()
      });
    } else {
      saved = await createFirstAidPatient(apiContext.value, {
        ...form,
        centerType: centerType.value,
        patientName: form.patientName.trim(),
        mpiPatientId: form.mpiPatientId.trim(),
        medicalRecordNo: form.medicalRecordNo.trim(),
        identityNumber: form.identityNumber.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        legacyEmgSeq: form.legacyEmgSeq.trim(),
        visitNo: form.visitNo.trim(),
        diagnosis: form.diagnosis.trim(),
        remark: form.remark.trim()
      });
    }
    formOpen.value = false;
    ElMessage.success(formMode.value === 'edit' ? '患者信息已更新' : '患者已登记');
    await loadList();
    if (detailOpen.value) await loadDetail(saved.patient.patientId, saved.encounters[0]?.encounterId);
  } catch (error) {
    if (error instanceof FirstAidPatientApiError && error.status === 409 && editingRecord.value) {
      ElMessage.warning('患者信息已被其他人员更新，已重新加载最新数据');
      formOpen.value = false;
      await Promise.all([loadList(), loadDetail(editingRecord.value.patient.patientId, editingRecord.value.encounter.encounterId)]);
    } else {
      ElMessage.error(apiErrorMessage(error, '保存患者失败'));
    }
  } finally {
    formSaving.value = false;
  }
}

async function loadDetail(patientId: number, encounterId?: number) {
  if (!centerType.value) return;
  detailLoading.value = true;
  detailError.value = '';
  try {
    detail.value = await getFirstAidPatient(apiContext.value, patientId, centerType.value);
    selectedEncounterId.value = encounterId || detail.value.encounters[0]?.encounterId || 0;
  } catch (error) {
    detail.value = null;
    detailError.value = apiErrorMessage(error, '查询患者详情失败');
  } finally {
    detailLoading.value = false;
  }
}

function openDetail(record: FirstAidPatientRecord) {
  detailOpen.value = true;
  selectedEncounterId.value = record.encounter.encounterId;
  void loadDetail(record.patient.patientId, record.encounter.encounterId);
}

function openTableRowDetail(row: unknown) {
  openDetail(row as FirstAidPatientRecord);
}

function openTableRowEdit(row: unknown) {
  openEdit(row as FirstAidPatientRecord);
}

function openTransition(targetStatus: FirstAidEncounterStatus) {
  transitionForm.targetStatus = targetStatus;
  transitionForm.note = '';
  transitionOpen.value = true;
}

async function submitTransition() {
  const encounter = selectedEncounter.value;
  if (!encounter || !transitionForm.targetStatus) return;
  transitionSaving.value = true;
  try {
    await transitionFirstAidEncounter(apiContext.value, encounter.encounterId, {
      targetStatus: transitionForm.targetStatus,
      note: transitionForm.note.trim(),
      version: encounter.version
    });
    transitionOpen.value = false;
    ElMessage.success(`状态已更新为“${statusLabel(transitionForm.targetStatus)}”`);
    await Promise.all([loadList(), loadDetail(encounter.patientId, encounter.encounterId)]);
  } catch (error) {
    if (error instanceof FirstAidPatientApiError && error.status === 409) {
      transitionOpen.value = false;
      ElMessage.warning('就诊状态已变化，已加载最新数据');
      await Promise.all([loadList(), loadDetail(encounter.patientId, encounter.encounterId)]);
    } else {
      ElMessage.error(apiErrorMessage(error, '状态流转失败'));
    }
  } finally {
    transitionSaving.value = false;
  }
}

function eventTitle(event: FirstAidEncounterEvent) {
  if (event.eventType === 'CREATED') return '患者已登记';
  if (event.eventType === 'UPDATED') return '患者资料已更新';
  if (event.eventType === 'STATUS_CHANGED') return '就诊状态已流转';
  return event.eventType;
}

function openDynamicForms() {
  if (!center.value || !detail.value || !selectedEncounter.value) return;
  void router.push({
    path: '/first-aid/dynamic-forms',
    query: {
      center_type: center.value.legacyType,
      subject_type: 'ENCOUNTER',
      subject_id: String(selectedEncounter.value.encounterId)
    }
  });
}

watch(centerType, () => {
  pageNum.value = 1;
  filters.keyword = '';
  filters.status = '';
  dateRange.value = [];
  detailOpen.value = false;
  detail.value = null;
  if (centerType.value) void loadList();
});

onMounted(() => {
  if (centerType.value) void loadList();
});
</script>

<template>
  <div v-if="center && centerType" class="workspace-page patient-workspace">
    <header class="page-heading patient-page-heading">
      <div class="center-heading-copy">
        <span class="center-heading-icon"><img :src="center.image" alt="" /></span>
        <div>
          <h1>{{ center.name }}患者管理</h1>
          <p>{{ center.description }} · 项目 {{ projectId }}</p>
        </div>
      </div>
      <div class="heading-actions">
        <ElButton :icon="Refresh" :loading="loading" circle title="刷新" @click="loadList" />
        <ElButton :icon="Switch" @click="router.push('/first-aid/dashboard')">切换中心</ElButton>
        <ElButton v-if="permissions.canCreate" type="primary" :icon="Plus" @click="openCreate">新增患者</ElButton>
      </div>
    </header>

    <nav class="center-segment" aria-label="专病中心">
      <button
        v-for="(item, key) in centerMap"
        :key="key"
        type="button"
        :class="{active: key === centerType}"
        :aria-current="key === centerType ? 'page' : undefined"
        @click="switchCenter(key as FirstAidCenterType)"
      >
        <img :src="item.image" alt="" />
        <span>{{ item.shortName }}</span>
      </button>
    </nav>

    <section class="patient-toolbar" aria-label="筛选患者">
      <ElInput v-model="filters.keyword" class="keyword-filter" clearable placeholder="姓名、病历号、患者主索引、就诊号" @keyup.enter="search">
        <template #prefix><Search /></template>
      </ElInput>
      <ElSelect v-model="filters.status" class="status-filter" clearable placeholder="全部状态">
        <ElOption v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
      </ElSelect>
      <ElDatePicker
        v-model="dateRange"
        class="date-filter"
        type="datetimerange"
        value-format="YYYY-MM-DDTHH:mm:ss"
        format="YYYY-MM-DD HH:mm"
        start-placeholder="到院开始"
        end-placeholder="到院结束"
      />
      <ElButton type="primary" :icon="Search" @click="search">查询</ElButton>
      <ElButton @click="resetFilters">重置</ElButton>
      <span class="toolbar-total">共 {{ total }} 条</span>
    </section>

    <section v-if="permissionDenied" class="state-panel patient-state" role="alert">
      <strong>没有患者查询权限</strong>
      <span>请联系项目管理员授权 FIRST_AID_PATIENT 查询权限。</span>
    </section>
    <section v-else-if="errorMessage" class="state-panel patient-state" role="alert">
      <strong>患者列表加载失败</strong>
      <span>{{ errorMessage }}</span>
      <ElButton type="primary" @click="loadList">重新加载</ElButton>
    </section>
    <section v-else class="patient-list-surface">
      <ElSkeleton v-if="loading" animated :rows="8" class="patient-skeleton" />
      <template v-else-if="rows.length">
        <div class="patient-desktop-table">
          <ElTable :data="rows" row-key="encounter.encounterId" height="calc(100dvh - 310px)" @row-dblclick="openTableRowDetail">
            <ElTableColumn label="患者" min-width="150">
              <template #default="{row}">
                <div class="patient-name-cell">
                  <strong>{{ row.patient.patientName }}</strong>
                  <span>{{ genderLabel(row.patient.gender) }} · {{ ageLabel(row.patient.birthDate) }}</span>
                </div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="患者标识" min-width="160">
              <template #default="{row}">
                <div class="stacked-cell">
                  <span>病历号 {{ row.patient.medicalRecordNo || '-' }}</span>
                  <span>主索引 {{ row.patient.mpiPatientId || '-' }}</span>
                </div>
              </template>
            </ElTableColumn>
            <ElTableColumn label="就诊号" min-width="120" show-overflow-tooltip>
              <template #default="{row}">{{ row.encounter.visitNo || '-' }}</template>
            </ElTableColumn>
            <ElTableColumn label="到院时间" min-width="150">
              <template #default="{row}">{{ formatDateTime(row.encounter.arrivedAt) }}</template>
            </ElTableColumn>
            <ElTableColumn label="初步诊断" min-width="210" show-overflow-tooltip>
              <template #default="{row}">{{ row.encounter.diagnosis || '未录入' }}</template>
            </ElTableColumn>
            <ElTableColumn label="状态" width="100" align="center">
              <template #default="{row}"><ElTag :type="statusType(row.encounter.status)" effect="light">{{ statusLabel(row.encounter.status) }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="操作" width="154" fixed="right" align="center">
              <template #default="{row}">
                <ElButton link type="primary" :icon="View" @click.stop="openTableRowDetail(row)">详情</ElButton>
                <ElButton v-if="permissions.canUpdate" link type="primary" :icon="EditPen" @click.stop="openTableRowEdit(row)">编辑</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </div>

        <div class="patient-mobile-list">
          <article v-for="record in rows" :key="record.encounter.encounterId" @click="openDetail(record)">
            <header>
              <div><strong>{{ record.patient.patientName }}</strong><span>{{ genderLabel(record.patient.gender) }} · {{ ageLabel(record.patient.birthDate) }}</span></div>
              <ElTag :type="statusType(record.encounter.status)" effect="light">{{ statusLabel(record.encounter.status) }}</ElTag>
            </header>
            <dl>
              <div><dt>到院</dt><dd>{{ formatDateTime(record.encounter.arrivedAt) }}</dd></div>
              <div><dt>就诊号</dt><dd>{{ record.encounter.visitNo || '-' }}</dd></div>
              <div><dt>诊断</dt><dd>{{ record.encounter.diagnosis || '未录入' }}</dd></div>
            </dl>
          </article>
        </div>

        <div class="patient-pagination">
          <ElPagination
            v-model:current-page="pageNum"
            v-model:page-size="pageSize"
            :total="total"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @current-change="loadList"
            @size-change="pageNum = 1; loadList()"
          />
        </div>
      </template>
      <ElEmpty v-else class="patient-empty" description="当前筛选条件下暂无患者">
        <ElButton v-if="permissions.canCreate" type="primary" :icon="Plus" @click="openCreate">新增患者</ElButton>
      </ElEmpty>
    </section>

    <EmisDrawer v-model="formOpen" :title="formMode === 'edit' ? '编辑患者' : `新增${center.shortName}患者`" size="min(760px, 98vw)" destroy-on-close>
      <ElForm ref="formRef" :model="form" :rules="formRules" label-position="top" class="patient-form">
        <section class="form-section">
          <h2>患者信息</h2>
          <div class="form-grid">
            <ElFormItem label="患者姓名" prop="patientName"><ElInput v-model="form.patientName" maxlength="100" /></ElFormItem>
            <ElFormItem label="性别">
              <ElSelect v-model="form.gender" clearable placeholder="请选择"><ElOption label="男" value="M" /><ElOption label="女" value="F" /><ElOption label="未知" value="UNKNOWN" /></ElSelect>
            </ElFormItem>
            <ElFormItem label="出生日期"><ElDatePicker v-model="form.birthDate" type="date" value-format="YYYY-MM-DD" format="YYYY-MM-DD" placeholder="选择日期" /></ElFormItem>
            <ElFormItem label="联系电话"><ElInput v-model="form.phone" maxlength="50" /></ElFormItem>
            <ElFormItem label="患者主索引"><ElInput v-model="form.mpiPatientId" maxlength="100" /></ElFormItem>
            <ElFormItem label="病历号"><ElInput v-model="form.medicalRecordNo" maxlength="100" /></ElFormItem>
            <ElFormItem label="证件号码"><ElInput v-model="form.identityNumber" maxlength="100" /></ElFormItem>
            <ElFormItem label="联系地址"><ElInput v-model="form.address" maxlength="500" /></ElFormItem>
          </div>
        </section>
        <section class="form-section">
          <h2>本次就诊</h2>
          <div class="form-grid">
            <ElFormItem label="到院时间" prop="arrivedAt"><ElDatePicker v-model="form.arrivedAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" format="YYYY-MM-DD HH:mm" /></ElFormItem>
            <ElFormItem label="就诊号"><ElInput v-model="form.visitNo" maxlength="100" /></ElFormItem>
            <ElFormItem v-if="formMode === 'create'" label="旧急诊序号"><ElInput v-model="form.legacyEmgSeq" maxlength="64" /></ElFormItem>
            <ElFormItem label="初步诊断" class="form-wide"><ElInput v-model="form.diagnosis" type="textarea" :rows="3" maxlength="1000" show-word-limit /></ElFormItem>
            <ElFormItem label="备注" class="form-wide"><ElInput v-model="form.remark" type="textarea" :rows="3" maxlength="1000" show-word-limit /></ElFormItem>
          </div>
        </section>
      </ElForm>
      <template #footer><ElButton @click="formOpen = false">取消</ElButton><ElButton type="primary" :loading="formSaving" @click="savePatient">保存</ElButton></template>
    </EmisDrawer>

    <EmisDrawer v-model="detailOpen" :title="detail?.patient.patientName || '患者详情'" size="min(860px, 98vw)" destroy-on-close>
      <template #header>
        <div class="detail-heading">
          <div><strong>{{ detail?.patient.patientName || '患者详情' }}</strong><span v-if="selectedEncounter">{{ center.name }} · {{ formatDateTime(selectedEncounter.arrivedAt) }}</span></div>
          <div>
            <ElButton :icon="Files" @click="openDynamicForms">专病表单</ElButton>
            <ElButton v-if="permissions.canUpdate && selectedEncounter" :icon="EditPen" @click="openEdit()">编辑</ElButton>
          </div>
        </div>
      </template>
      <ElSkeleton v-if="detailLoading" animated :rows="10" />
      <ElAlert v-else-if="detailError" type="error" :title="detailError" show-icon :closable="false" />
      <div v-else-if="detail && selectedEncounter" class="patient-detail">
        <div class="detail-status-line">
          <ElTag :type="statusType(selectedEncounter.status)" effect="light">{{ statusLabel(selectedEncounter.status) }}</ElTag>
          <code v-if="selectedEncounter.visitNo">{{ selectedEncounter.visitNo }}</code>
          <span>版本 {{ selectedEncounter.version }}</span>
        </div>
        <ElDescriptions :column="2" border>
          <ElDescriptionsItem label="姓名">{{ detail.patient.patientName }}</ElDescriptionsItem>
          <ElDescriptionsItem label="性别 / 年龄">{{ genderLabel(detail.patient.gender) }} / {{ ageLabel(detail.patient.birthDate) }}</ElDescriptionsItem>
          <ElDescriptionsItem label="患者主索引">{{ detail.patient.mpiPatientId || '未录入' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="病历号">{{ detail.patient.medicalRecordNo || '未录入' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="证件号码">{{ detail.patient.identityNumber || '未录入' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="联系电话">{{ detail.patient.phone || '未录入' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="联系地址" :span="2">{{ detail.patient.address || '未录入' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="到院时间">{{ formatDateTime(selectedEncounter.arrivedAt) }}</ElDescriptionsItem>
          <ElDescriptionsItem label="旧急诊序号">{{ selectedEncounter.legacyEmgSeq || '未关联' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="初步诊断" :span="2">{{ selectedEncounter.diagnosis || '未录入' }}</ElDescriptionsItem>
          <ElDescriptionsItem label="备注" :span="2">{{ selectedEncounter.remark || '无' }}</ElDescriptionsItem>
        </ElDescriptions>

        <section v-if="permissions.canUpdate" class="detail-section">
          <div class="detail-section-heading"><h2>状态流转</h2><span>当前：{{ statusLabel(selectedEncounter.status) }}</span></div>
          <div v-if="availableTransitions.length" class="transition-actions">
            <ElButton v-for="status in availableTransitions" :key="status" type="primary" plain :icon="ArrowRight" @click="openTransition(status)">{{ statusLabel(status) }}</ElButton>
          </div>
          <span v-else class="terminal-note">当前就诊已归档。</span>
        </section>

        <section class="detail-section">
          <div class="detail-section-heading"><h2>操作记录</h2><span>{{ selectedEvents.length }} 条</span></div>
          <ElTimeline v-if="selectedEvents.length" class="patient-timeline">
            <ElTimelineItem v-for="event in selectedEvents" :key="event.eventId" :timestamp="formatDateTime(event.occurredAt)" placement="top" :type="event.eventType === 'STATUS_CHANGED' ? 'primary' : 'info'">
              <article class="timeline-event">
                <div><strong>{{ eventTitle(event) }}</strong><span>{{ event.actorName || '系统' }}</span></div>
                <div v-if="event.toStatus && event.fromStatus !== event.toStatus" class="timeline-transition">
                  <ElTag v-if="event.fromStatus" :type="statusType(event.fromStatus)" effect="plain">{{ statusLabel(event.fromStatus) }}</ElTag>
                  <ArrowRight />
                  <ElTag :type="statusType(event.toStatus)" effect="light">{{ statusLabel(event.toStatus) }}</ElTag>
                </div>
                <p v-if="event.note">{{ event.note }}</p>
              </article>
            </ElTimelineItem>
          </ElTimeline>
          <ElEmpty v-else :image-size="58" description="暂无操作记录" />
        </section>
      </div>
    </EmisDrawer>

    <EmisDialog v-model="transitionOpen" title="确认状态流转" width="min(520px, 94vw)" destroy-on-close>
      <ElAlert :title="`${statusLabel(selectedEncounter?.status)} → ${statusLabel(transitionForm.targetStatus)}`" type="warning" :closable="false" show-icon />
      <ElForm label-position="top" class="transition-form">
        <ElFormItem label="流转说明"><ElInput v-model="transitionForm.note" type="textarea" :rows="3" maxlength="1000" show-word-limit /></ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="transitionOpen = false">取消</ElButton><ElButton type="primary" :loading="transitionSaving" @click="submitTransition">确认流转</ElButton></template>
    </EmisDialog>
  </div>

  <section v-else class="state-panel unknown-center" role="alert">
    <strong>未识别的急救中心</strong>
    <ElButton type="primary" @click="router.push('/first-aid/dashboard')">返回中心首页</ElButton>
  </section>
</template>

<style scoped>
.patient-workspace { --patient-accent: #247b78; --patient-attention: #d45f43; }
.patient-page-heading { min-height: 64px; }
.center-heading-copy { display: flex; min-width: 0; align-items: flex-start; gap: 12px; }
.center-heading-icon { display: grid; width: 38px; height: 38px; flex: 0 0 auto; place-items: center; border: 1px solid #cddfdc; border-radius: 6px; background: #edf7f5; }
.center-heading-icon img { width: 26px; height: 26px; object-fit: contain; }
.heading-actions, .detail-heading > div:last-child { display: flex; flex: 0 0 auto; align-items: center; gap: 8px; }

.center-segment { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-bottom: 12px; overflow: hidden; border: 1px solid #dce3e5; border-radius: 6px; background: #fff; }
.center-segment button { display: flex; min-height: 48px; align-items: center; justify-content: center; gap: 9px; border: 0; border-right: 1px solid #e2e7e9; color: #65727b; background: transparent; cursor: pointer; }
.center-segment button:last-child { border-right: 0; }
.center-segment button:hover { background: #f6f9f8; }
.center-segment button:focus-visible { outline: 2px solid var(--patient-accent); outline-offset: -2px; }
.center-segment button.active { color: #20343b; background: #edf7f5; box-shadow: inset 0 -3px var(--patient-accent); font-weight: 650; }
.center-segment img { width: 25px; height: 25px; object-fit: contain; }

.patient-toolbar { display: flex; min-width: 0; align-items: center; gap: 8px; margin-bottom: 12px; padding: 10px 12px; border: 1px solid #dfe4e8; border-radius: 6px; background: #fff; }
.keyword-filter { width: min(340px, 30vw); }
.status-filter { width: 130px; }
.patient-toolbar :deep(.el-date-editor.date-filter) { width: 330px; min-width: 0; }
.toolbar-total { margin-left: auto; color: #6e7a83; font-size: 12px; white-space: nowrap; }
.patient-state { min-height: 360px; }

.patient-list-surface { min-height: 360px; border: 1px solid #dfe4e8; border-radius: 6px; background: #fff; }
.patient-skeleton { padding: 20px; }
.patient-desktop-table :deep(.el-table) { --el-table-header-bg-color: #f5f7f8; --el-table-row-hover-bg-color: #f5faf9; --el-table-border-color: #e7ebed; font-size: 12px; }
.patient-desktop-table :deep(.el-table th.el-table__cell) { height: 40px; color: #53616a; font-weight: 650; }
.patient-desktop-table :deep(.el-table td.el-table__cell) { padding: 8px 0; }
.patient-name-cell, .stacked-cell { display: grid; min-width: 0; gap: 4px; }
.patient-name-cell strong { overflow: hidden; color: #24353d; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.patient-name-cell span, .stacked-cell span { overflow: hidden; color: #738089; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.patient-pagination { display: flex; justify-content: flex-end; padding: 10px 12px; border-top: 1px solid #e8ecee; }
.patient-empty { min-height: 390px; }
.patient-mobile-list { display: none; }

.patient-form { display: grid; gap: 18px; }
.form-section { border-top: 1px solid #e4e8ea; }
.form-section:first-child { border-top: 0; }
.form-section h2 { margin: 0 0 14px; padding-top: 14px; color: #2e3d45; font-size: 14px; }
.form-section:first-child h2 { padding-top: 0; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 16px; }
.form-wide { grid-column: 1 / -1; }
.form-grid :deep(.el-date-editor), .form-grid :deep(.el-select) { width: 100%; }

.detail-heading { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 16px; }
.detail-heading > div:first-child { display: grid; min-width: 0; gap: 3px; }
.detail-heading strong { overflow: hidden; color: #253740; font-size: 15px; text-overflow: ellipsis; white-space: nowrap; }
.detail-heading span { color: #748089; font-size: 11px; }
.patient-detail { display: grid; gap: 18px; }
.detail-status-line { display: flex; align-items: center; gap: 10px; }
.detail-status-line code { color: #356273; font-size: 11px; }
.detail-status-line span { color: #7a858d; font-size: 11px; }
.patient-detail :deep(.el-descriptions__label) { width: 112px; color: #66737c; font-weight: 600; }
.detail-section { border-top: 1px solid #e4e8ea; padding-top: 16px; }
.detail-section-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.detail-section-heading h2 { margin: 0; color: #2d3c44; font-size: 14px; }
.detail-section-heading span, .terminal-note { color: #748089; font-size: 11px; }
.transition-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.patient-timeline { margin-top: 18px; padding-left: 4px; }
.timeline-event { display: grid; gap: 8px; padding-bottom: 4px; }
.timeline-event > div:first-child { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.timeline-event strong { color: #2b3b43; font-size: 13px; }
.timeline-event span { color: #7a858d; font-size: 11px; }
.timeline-event p { margin: 0; color: #59666f; font-size: 12px; line-height: 1.65; }
.timeline-transition { display: flex; align-items: center; gap: 8px; }
.timeline-transition svg { width: 14px; color: #8a949a; }
.transition-form { margin-top: 16px; }
.unknown-center { min-height: calc(100dvh - 64px); margin: 18px; }

@media (max-width: 1100px) {
  .patient-toolbar { align-items: stretch; flex-wrap: wrap; }
  .keyword-filter { width: min(420px, 52vw); }
  .date-filter { width: min(360px, 48vw); }
  .toolbar-total { display: flex; align-items: center; }
}

@media (max-width: 720px) {
  .patient-page-heading { min-height: 0; }
  .heading-actions { flex-wrap: wrap; }
  .heading-actions .el-button:first-child { align-self: center; }
  .center-segment button { min-height: 44px; }
  .center-segment img { width: 22px; height: 22px; }
  .patient-toolbar { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; }
  .keyword-filter, .status-filter { width: 100%; grid-column: 1 / -1; }
  .patient-toolbar :deep(.el-date-editor.date-filter) { width: 100%; max-width: 100%; grid-column: 1 / -1; }
  .toolbar-total { justify-self: end; margin-left: 0; }
  .patient-desktop-table { display: none; }
  .patient-mobile-list { display: grid; }
  .patient-mobile-list article { display: grid; gap: 12px; padding: 14px 12px; border-bottom: 1px solid #e6eaec; cursor: pointer; }
  .patient-mobile-list article:last-child { border-bottom: 0; }
  .patient-mobile-list header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  .patient-mobile-list header div { display: grid; gap: 4px; }
  .patient-mobile-list header strong { color: #25363e; font-size: 14px; }
  .patient-mobile-list header span { color: #738089; font-size: 11px; }
  .patient-mobile-list dl { display: grid; gap: 7px; margin: 0; }
  .patient-mobile-list dl div { display: grid; grid-template-columns: 54px minmax(0, 1fr); gap: 8px; font-size: 12px; }
  .patient-mobile-list dt { color: #7a858d; }
  .patient-mobile-list dd { min-width: 0; margin: 0; overflow: hidden; color: #42515a; text-overflow: ellipsis; white-space: nowrap; }
  .patient-pagination { justify-content: center; overflow: hidden; }
  .patient-pagination :deep(.el-pagination__total), .patient-pagination :deep(.el-pagination__sizes) { display: none; }
  .form-grid { grid-template-columns: minmax(0, 1fr); }
  .form-wide { grid-column: auto; }
  .detail-heading { align-items: flex-start; flex-direction: column; }
  .detail-heading > div:last-child { width: 100%; }
  .patient-detail :deep(.el-descriptions__body) { overflow-x: auto; }
}

@media (prefers-reduced-motion: reduce) {
  .center-segment button { transition: none; }
}
</style>
