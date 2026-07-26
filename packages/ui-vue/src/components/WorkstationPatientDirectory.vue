<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElIcon,
  ElInput,
  ElLoading,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn
} from 'element-plus';
import {ArrowDown, DataAnalysis, Delete, Edit, Search} from '@element-plus/icons-vue';
import EmisDialog from './EmisDialog.vue';
import Pagination, {type PaginationModel} from './Pagination.vue';
import WorkstationPatientOperations from './WorkstationPatientOperations.vue';
import {
  WorkstationPatientController,
  type WorkstationPatientDictionaries,
  type WorkstationPatientDirectoryAction,
  type WorkstationPatientDirectoryActionKey,
  type WorkstationPatientDirectoryRow,
  type WorkstationPatientRole
} from './workstation-patient-controller';
import type {WorkstationPatientVariantOverride} from './workstation-patient-variants';

const props = withDefaults(defineProps<{
  role: WorkstationPatientRole;
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  hospitalCode?: string | number;
  variantConfig?: WorkstationPatientVariantOverride;
}>(), {
  accessToken: '',
  hospitalCode: 0,
  variantConfig: () => ({})
});

const emit = defineEmits<{
  action: [request: {action: WorkstationPatientDirectoryActionKey; patient: WorkstationPatientDirectoryRow}];
  'patient-selected': [patient: WorkstationPatientDirectoryRow];
}>();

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
const filters = reactive(controller.value.createDefaultFilters());
const rows = ref<WorkstationPatientDirectoryRow[]>([]);
const total = ref(0);
const loading = ref(false);
const errorMessage = ref('');
const dictionaryMessage = ref('');
const dictionaries = ref<WorkstationPatientDictionaries>({});
const selectedEmgSeq = ref<string | number>('');
const overviewPatient = ref<WorkstationPatientDirectoryRow>();
const overviewVisible = ref(false);
const operationsRef = ref<InstanceType<typeof WorkstationPatientOperations>>();
let requestSequence = 0;

const dateRange = computed(() => [filters.startTime, filters.endTime]);
const features = computed(() => controller.value.features());
const patientColumns = computed(() => controller.value.patientColumns());
const outcomeOptions = computed(() => controller.value.outcomeOptions(dictionaries.value));
const firstDiagnosisOptions = computed(() => controller.value.firstDiagnosisOptions(dictionaries.value));
const departmentOptions = computed(() => controller.value.departmentOptions(dictionaries.value));
const operationWidth = computed(() => Math.max(96, ...rows.value.map(row => (
  visibleDirectActions(row).length * 72 + (visibleMoreActions(row).length ? 62 : 0) + 16
))));
const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: value => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize;
  }
});
const overviewGroups = computed(() => overviewPatient.value ? [
  {
    title: '基本信息',
    fields: [
      ['cstNam', '姓名'], ['cstSexCodName', '性别'], ['age', '年龄'], ['bthDat', '出生年月'],
      ['pheNbr', '电话号码'], ['vstCad', '就诊卡号'], ['mzh', '门诊号码'], ['binganhao', '病历号']
    ]
  },
  {
    title: '急诊信息',
    fields: [
      ['emgDat', '预检日期'], ['emgDepCodName', '分诊等级'], ['cstDspCodName', '首诊'],
      ['emgFkCodName', '分科'], ['cstDspCodNameNew', '转归'], ['sqlDat', '转归时间'],
      ['preDgnCod', features.value.directory.preliminaryDiagnosisLabel], ['hisYsZd', '医生诊断']
    ]
  },
  {
    title: '床位与人员',
    fields: [
      ['rqDate', '入抢时间'], ['lqBedNam', '抢床'], ['fssBedNam', '复苏床'], ['rgDate', '入观时间'],
      ['lgBedNam', '留观床'], ['cyBed', '出床'], ['preUsrNam', '分诊护士'], ['doctorName', '负责医生'],
      ['modUsrNam', '修改人'], ['shenqianrName', '审签人']
    ]
  }
] : []);

async function loadPatients() {
  const sequence = ++requestSequence;
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await controller.value.listPatients(filters);
    if (sequence !== requestSequence) return;
    rows.value = result.rows;
    total.value = result.total;
    if (selectedEmgSeq.value && !rows.value.some(row => String(row.emgSeq) === String(selectedEmgSeq.value))) {
      selectedEmgSeq.value = '';
    }
  } catch (error) {
    if (sequence !== requestSequence) return;
    rows.value = [];
    total.value = 0;
    errorMessage.value = error instanceof Error ? error.message : '患者列表请求失败';
  } finally {
    if (sequence === requestSequence) loading.value = false;
  }
}

async function loadDictionaries() {
  dictionaryMessage.value = '';
  try {
    dictionaries.value = await controller.value.listDictionaries();
  } catch (error) {
    dictionaries.value = {};
    dictionaryMessage.value = error instanceof Error ? error.message : '患者筛选字典请求失败';
  }
}

function submitQuery() {
  filters.pageNum = 1;
  void loadPatients();
}

function updateDateRange(value: string | string[] | null) {
  const range = Array.isArray(value) ? value : [];
  filters.startTime = range[0] || '';
  filters.endTime = range[1] || '';
}

function changePage(page: number) {
  filters.pageNum = page;
  void loadPatients();
}

function changePageSize(size: number) {
  filters.pageSize = size;
  filters.pageNum = 1;
  void loadPatients();
}

function rowNumber(index: number) {
  return (filters.pageNum - 1) * filters.pageSize + index + 1;
}

function selectPatient(row: WorkstationPatientDirectoryRow) {
  selectedEmgSeq.value = row.emgSeq ?? '';
  emit('patient-selected', row);
}

function rowClassName({row}: {row: WorkstationPatientDirectoryRow}) {
  return String(row.emgSeq) === String(selectedEmgSeq.value) ? 'is-selected-patient' : '';
}

function triggerAction(action: WorkstationPatientDirectoryAction, patient: WorkstationPatientDirectoryRow) {
  if (action.disabled) return;
  if (action.key === 'patient-overview') {
    overviewPatient.value = patient;
    overviewVisible.value = true;
    return;
  }
  if (action.key === 'order-entry' || action.key === 'document-management' || action.key === 'nursing-management') {
    emit('action', {action: action.key, patient});
    return;
  }
  void operationsRef.value?.open(action.key, patient);
}

function visibleDirectActions(patient: WorkstationPatientDirectoryRow) {
  return controller.value.directActions(patient);
}

function visibleMoreActions(patient: WorkstationPatientDirectoryRow) {
  return controller.value.moreActions(patient);
}

function openStatistics() {
  void operationsRef.value?.openStatistics({...filters});
}

function handleDropdownCommand(key: unknown, patient: WorkstationPatientDirectoryRow) {
  const action = visibleMoreActions(patient).find(item => item.key === String(key));
  if (action) triggerAction(action, patient);
}

function directActionIcon(key: WorkstationPatientDirectoryActionKey) {
  if (key === 'edit-information') return Edit;
  if (key === 'delete-patient') return Delete;
  return undefined;
}

function detailValue(key: string) {
  return overviewPatient.value ? controller.value.readValue(overviewPatient.value, key) || '未记录' : '未记录';
}

watch(() => [
  props.projectId,
  props.accessToken,
  props.role,
  String(props.hospitalCode),
  props.variantConfig
], () => {
  Object.assign(filters, controller.value.createDefaultFilters());
  rows.value = [];
  total.value = 0;
  selectedEmgSeq.value = '';
  void Promise.all([loadDictionaries(), loadPatients()]);
}, {immediate: true, deep: true});
</script>

<template>
  <section class="workstation-patient-directory" aria-label="患者列表">
    <form class="patient-directory-filters" @submit.prevent="submitQuery">
      <label class="filter-field filter-date">
        <span>日期</span>
        <ElDatePicker
          :model-value="dateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="-"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          @update:model-value="updateDateRange"
        />
      </label>
      <label class="filter-field filter-short">
        <span>姓名</span>
        <ElInput v-model="filters.cstNam" clearable placeholder="姓名" />
      </label>
      <label class="filter-field filter-short">
        <span>就诊卡</span>
        <ElInput v-model="filters.vstCad" clearable placeholder="就诊卡" />
      </label>
      <label v-if="features.filters.showFirstDiagnosisStatus" class="filter-field filter-short">
        <span>首诊状态</span>
        <ElSelect v-model="filters.szStatus" clearable placeholder="首诊状态">
          <ElOption label="全部" value="" />
          <ElOption
            v-for="option in firstDiagnosisOptions"
            :key="controller.optionValue(option)"
            :label="controller.optionLabel(option)"
            :value="controller.optionValue(option)"
          />
        </ElSelect>
      </label>
      <label class="filter-field filter-short">
        <span>患者类型</span>
        <ElSelect v-model="filters.cstDspCod" clearable placeholder="全部">
          <ElOption label="全部" value="" />
          <ElOption
            v-for="option in outcomeOptions"
            :key="controller.optionValue(option)"
            :label="controller.optionLabel(option)"
            :value="controller.optionValue(option)"
          />
        </ElSelect>
      </label>
      <label v-if="features.filters.showSignatureStatus" class="filter-field filter-short">
        <span>审签状态</span>
        <ElSelect v-model="filters.shenqianStatus">
          <ElOption label="全部" value="-1" />
          <ElOption label="未审签" value="0" />
          <ElOption label="已审签" value="1" />
        </ElSelect>
      </label>
      <label v-if="features.filters.showDepartment" class="filter-field filter-short">
        <span>内外科</span>
        <ElSelect v-model="filters.emgFkCode" clearable placeholder="全部">
          <ElOption label="全部" value="" />
          <ElOption
            v-for="option in departmentOptions"
            :key="controller.optionValue(option)"
            :label="controller.optionLabel(option)"
            :value="controller.optionValue(option)"
          />
        </ElSelect>
      </label>
      <div class="filter-checks">
        <ElCheckbox v-if="features.filters.showUnwrittenMedicalRecord" v-model="filters.noWriteWs">未写病历</ElCheckbox>
        <ElCheckbox v-model="filters.usingBed">已占用床位</ElCheckbox>
        <ElCheckbox v-model="filters.max24hzlflag">大于72小时留抢滞留</ElCheckbox>
        <ElCheckbox v-if="features.filters.showTemporaryInfusion" v-model="filters.lssyFlag">临时输液</ElCheckbox>
      </div>
      <div class="filter-actions">
        <ElButton native-type="submit" type="primary" :icon="Search" :loading="loading">查询</ElButton>
        <ElButton type="primary" plain :icon="DataAnalysis" @click="openStatistics">统计</ElButton>
      </div>
    </form>

    <ElAlert v-if="errorMessage" class="directory-alert" type="error" :closable="false" show-icon :title="errorMessage" />
    <ElAlert
      v-else-if="dictionaryMessage"
      class="directory-alert"
      type="warning"
      :closable="false"
      :title="`患者列表已加载，筛选字典未加载：${dictionaryMessage}`"
    />

    <main v-loading="loading" class="patient-directory-table">
      <ElTable
        :data="rows"
        row-key="emgSeq"
        border
        stripe
        size="small"
        height="100%"
        :empty-text="errorMessage ? '患者列表请求失败' : '暂无患者记录'"
        :row-class-name="rowClassName"
        @row-click="selectPatient"
      >
        <ElTableColumn type="index" label=" " width="50" align="center" :index="rowNumber" />
        <ElTableColumn label=" " width="32" align="center">
          <template #default="{row}">
            <span class="grade-cell" :title="controller.gradeTitle(row)">
              <i :class="`grade-dot grade-${row.emgDepCod || 'unknown'}`" />
            </span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          v-for="column in patientColumns"
          :key="column.key"
          :label="column.label"
          :width="column.width"
          :min-width="column.minWidth"
          show-overflow-tooltip
        >
          <template #default="{row}">{{ controller.readValue(row, column.key) }}</template>
        </ElTableColumn>
        <ElTableColumn fixed="right" label="操作" :width="operationWidth">
          <template #default="{row}">
            <div class="patient-row-actions" @click.stop>
              <span
                v-for="action in visibleDirectActions(row)"
                :key="action.key"
                :title="action.reason"
              >
                <ElButton
                  link
                  size="small"
                  :type="action.danger ? 'danger' : 'primary'"
                  :icon="directActionIcon(action.key)"
                  :disabled="action.disabled"
                  @click="triggerAction(action, row)"
                >
                  {{ action.label }}
                </ElButton>
              </span>
              <ElDropdown
                v-if="visibleMoreActions(row).length"
                trigger="click"
                @command="handleDropdownCommand($event, row)"
              >
                <ElButton link type="primary" size="small">
                  更多<ElIcon class="more-arrow"><ArrowDown /></ElIcon>
                </ElButton>
                <template #dropdown>
                  <ElDropdownMenu>
                    <ElDropdownItem
                      v-for="action in visibleMoreActions(row)"
                      :key="`${action.key}-${action.label}`"
                      :command="action.key"
                      :disabled="action.disabled"
                      :title="action.reason"
                      :class="{'is-danger-action': action.danger}"
                    >
                      {{ action.label }}
                    </ElDropdownItem>
                  </ElDropdownMenu>
                </template>
              </ElDropdown>
            </div>
          </template>
        </ElTableColumn>
      </ElTable>
    </main>

    <footer class="patient-directory-pagination">
      <Pagination
        v-model="pageConfig"
        :page-sizes="[15, 30, 60, 100]"
        @turning-page="changePage"
        @turning-size="changePageSize"
      />
    </footer>

    <EmisDialog v-model="overviewVisible" title="患者一览" width="min(920px, calc(100vw - 32px))" append-to-body destroy-on-close>
      <div v-if="overviewPatient" class="patient-overview">
        <section v-for="group in overviewGroups" :key="group.title">
          <h3>{{ group.title }}</h3>
          <dl>
            <div v-for="field in group.fields" :key="field[0]">
              <dt>{{ field[1] }}</dt>
              <dd>{{ detailValue(field[0]) }}</dd>
            </div>
          </dl>
        </section>
      </div>
      <template #footer><ElButton @click="overviewVisible = false">关闭</ElButton></template>
    </EmisDialog>

    <WorkstationPatientOperations
      ref="operationsRef"
      :role="role"
      :project-id="projectId"
      :api-base-url="apiBaseUrl"
      :access-token="accessToken"
      :hospital-code="hospitalCode"
      :variant-config="variantConfig"
      :dictionaries="dictionaries"
      @changed="loadPatients"
    />
  </section>
</template>

<style scoped>
.workstation-patient-directory {
  display: flex;
  min-width: 0;
  min-height: 520px;
  height: 100%;
  flex-direction: column;
  overflow: hidden;
  color: #303133;
  background: #f5f7fa;
}

.patient-directory-filters {
  display: flex;
  flex: 0 0 auto;
  align-items: flex-end;
  gap: 8px 10px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border-bottom: 1px solid #dfe5ea;
  background: #fff;
}

.filter-field { display: grid; min-width: 112px; flex: 1 1 128px; gap: 4px; color: #5d6c75; font-size: 11px; }
.filter-date { min-width: 220px; flex-basis: 220px; }
.filter-short { max-width: 152px; }
.filter-field :deep(.el-input), .filter-field :deep(.el-select), .filter-field :deep(.el-date-editor) { width: 100%; }
.filter-field :deep(.el-input__wrapper), .filter-field :deep(.el-select__wrapper), .filter-field :deep(.el-range-editor.el-input__wrapper) { min-height: 28px; border-radius: 3px; }
.filter-checks { display: flex; min-height: 28px; flex: 1 1 450px; align-items: center; gap: 10px; flex-wrap: wrap; }
.filter-checks :deep(.el-checkbox) { height: 26px; margin-right: 0; font-size: 11px; }
.filter-actions { display: flex; flex: 0 0 auto; gap: 7px; }
.filter-actions :deep(.el-button) { min-height: 28px; border-radius: 3px; }

.directory-alert { flex: 0 0 auto; margin: 8px 12px 0; border-radius: 3px; }
.patient-directory-table { min-width: 0; min-height: 260px; flex: 1 1 auto; margin: 10px 12px 0; overflow: hidden; border: 1px solid #dfe5ea; background: #fff; }
.patient-directory-table :deep(.el-table th.el-table__cell) { height: 34px; padding: 4px 0; color: #536873; font-weight: 650; background: #f7fafb; }
.patient-directory-table :deep(.el-table td.el-table__cell) { height: 34px; padding: 3px 0; }
.patient-directory-table :deep(.el-table .cell) { padding: 0 7px; font-size: 11px; line-height: 24px; }
.patient-directory-table :deep(.el-table__body tr.is-selected-patient > td.el-table__cell) { background: #fff4e8; }
.grade-cell { display: inline-flex; width: 100%; align-items: center; justify-content: center; }
.grade-dot { display: inline-block; width: 11px; height: 11px; border-radius: 50%; background: #aeb8bf; }
.grade-0 { background: #d94747; }
.grade-1 { background: #e2872e; }
.grade-2 { background: #e2ba26; }
.grade-3, .grade-4 { background: #4b9b57; }
.patient-row-actions { display: flex; min-height: 28px; align-items: center; gap: 2px; white-space: nowrap; }
.patient-row-actions :deep(.el-button) { margin-left: 0; padding: 3px 4px; font-size: 11px; }
.more-arrow { margin-left: 2px; font-size: 10px; }
:global(.el-dropdown-menu__item.is-danger-action) { color: #c45656; }

.patient-directory-pagination { display: flex; min-height: 44px; flex: 0 0 44px; align-items: center; justify-content: flex-end; padding: 2px 12px; border-top: 1px solid #dfe5ea; background: #fff; }
.patient-overview { display: grid; gap: 18px; }
.patient-overview section + section { padding-top: 16px; border-top: 1px solid #e5eaee; }
.patient-overview h3 { margin: 0 0 10px; color: #294752; font-size: 14px; letter-spacing: 0; }
.patient-overview dl { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0; border-top: 1px solid #e5eaee; border-left: 1px solid #e5eaee; }
.patient-overview dl div { min-width: 0; min-height: 60px; padding: 8px 10px; border-right: 1px solid #e5eaee; border-bottom: 1px solid #e5eaee; }
.patient-overview dt { color: #7b8992; font-size: 11px; }
.patient-overview dd { margin: 5px 0 0; overflow-wrap: anywhere; color: #273a44; font-size: 12px; }

@media (max-width: 900px) {
  .filter-field, .filter-date, .filter-short { width: calc(50% - 5px); min-width: calc(50% - 5px); max-width: none; flex-basis: calc(50% - 5px); }
  .filter-checks { width: 100%; flex-basis: 100%; }
  .patient-directory-pagination { justify-content: flex-start; overflow-x: auto; }
  .patient-overview dl { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 560px) {
  .filter-field, .filter-date, .filter-short { width: 100%; min-width: 100%; flex-basis: 100%; }
  .filter-actions { width: 100%; justify-content: flex-end; }
  .patient-overview dl { grid-template-columns: 1fr; }
}
</style>
