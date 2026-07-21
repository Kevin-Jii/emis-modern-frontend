<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  Delete,
  Edit,
  Plus,
  Refresh,
  Search,
  User
} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElPagination,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import {
  assignPersonnelStaff,
  deletePersonnelStaff,
  listPersonnelCandidates,
  listPersonnelStaff,
  PersonnelMaintainApiError,
  updatePersonnelStaff,
  type PersonnelCandidate,
  type PersonnelMaintainApiContext,
  type PersonnelPermissions,
  type PersonnelStaff,
  type PersonnelStaffUpdateInput
} from './personnel-maintain-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
type DialogMode = 'create' | 'edit' | null;

const props = defineProps<Props>();
const context = computed<PersonnelMaintainApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const staff = ref<PersonnelStaff[]>([]);
const candidates = ref<PersonnelCandidate[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const filters = reactive({condition: ''});
const candidateCondition = ref('');
const selectedCandidateNumbers = ref<string[]>([]);
const permissions = ref<PersonnelPermissions>({query: false, create: false, update: false, delete: false});
const isLoading = ref(false);
const isCandidateLoading = ref(false);
const isSaving = ref(false);
const deletingStaffId = ref<number | null>(null);
const errorMessage = ref('');
const formError = ref('');
const dialog = ref<DialogMode>(null);
const selectedStaff = ref<PersonnelStaff | null>(null);
const staffForm = reactive<PersonnelStaffUpdateInput>(emptyStaffForm());

const dialogOpen = computed({
  get: () => dialog.value !== null,
  set: (value: boolean) => {
    if (!value) closeDialog();
  }
});
const dialogTitle = computed(() => dialog.value === 'edit' ? '编辑组织人员' : '添加组织人员');
const canCreate = computed(() => permissions.value.create);
const canUpdate = computed(() => permissions.value.update);
const canDelete = computed(() => permissions.value.delete);
const permissionDenied = computed(() => errorMessage.value.includes('权限') || errorMessage.value.includes('无权'));

function emptyStaffForm(): PersonnelStaffUpdateInput {
  return {
    staffId: 0,
    empName: '',
    sex: '',
    phone: '',
    position: '',
    idcard: '',
    hierarchy: '',
    education: '',
    jobIndate: '',
    jizhenIndate: '',
    workHistory: '',
    version: 0
  };
}

function errorText(error: unknown, fallback: string) {
  if (error instanceof PersonnelMaintainApiError && error.status === 403) return error.message || '当前账号没有组织配置权限';
  if (error instanceof PersonnelMaintainApiError && error.status === 409) return '组织人员信息已被其他用户修改，请刷新后重试';
  return error instanceof Error ? error.message : fallback;
}

function staffFromRow(row: unknown) {
  return row as PersonnelStaff;
}

function resetForm() {
  Object.assign(staffForm, emptyStaffForm());
  formError.value = '';
}

async function loadStaff() {
  if (!props.projectId) {
    staff.value = [];
    errorMessage.value = '未获取项目上下文，页面不会发起组织配置请求';
    return;
  }
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const result = await listPersonnelStaff(context.value, {
      condition: filters.condition,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    });
    staff.value = result.rows;
    total.value = result.total;
    pageNum.value = result.pageNum;
    pageSize.value = result.pageSize;
    permissions.value = result.permissions;
  } catch (error) {
    staff.value = [];
    total.value = 0;
    errorMessage.value = errorText(error, '组织配置加载失败');
  } finally {
    isLoading.value = false;
  }
}

async function loadCandidates() {
  isCandidateLoading.value = true;
  formError.value = '';
  try {
    const result = await listPersonnelCandidates(context.value, {
      condition: candidateCondition.value,
      pageNum: 1,
      pageSize: 200
    });
    candidates.value = result.rows;
    permissions.value = result.permissions;
  } catch (error) {
    candidates.value = [];
    formError.value = errorText(error, '可分配人员加载失败');
  } finally {
    isCandidateLoading.value = false;
  }
}

function searchStaff() {
  pageNum.value = 1;
  void loadStaff();
}

function resetFilters() {
  filters.condition = '';
  searchStaff();
}

function openCreateDialog() {
  if (!canCreate.value) return;
  dialog.value = 'create';
  selectedStaff.value = null;
  selectedCandidateNumbers.value = [];
  candidateCondition.value = '';
  resetForm();
  void loadCandidates();
}

function openEditDialog(row: PersonnelStaff) {
  if (!canUpdate.value) return;
  dialog.value = 'edit';
  selectedStaff.value = row;
  Object.assign(staffForm, {
    staffId: row.staffId,
    empName: row.empName,
    sex: row.sex,
    phone: row.phone,
    position: row.position,
    idcard: row.idcard,
    hierarchy: row.hierarchy,
    education: row.education,
    jobIndate: row.jobIndate,
    jizhenIndate: row.jizhenIndate,
    workHistory: row.workHistory,
    version: row.version
  });
  formError.value = '';
}

function closeDialog(force = false) {
  if (isSaving.value && !force) return;
  dialog.value = null;
  selectedStaff.value = null;
  selectedCandidateNumbers.value = [];
  candidates.value = [];
  formError.value = '';
}

function validateStaffForm() {
  staffForm.empName = staffForm.empName.trim();
  staffForm.phone = staffForm.phone.trim();
  staffForm.position = staffForm.position.trim();
  staffForm.idcard = staffForm.idcard.trim();
  staffForm.hierarchy = staffForm.hierarchy.trim();
  staffForm.education = staffForm.education.trim();
  staffForm.jobIndate = staffForm.jobIndate.trim();
  staffForm.jizhenIndate = staffForm.jizhenIndate.trim();
  staffForm.workHistory = staffForm.workHistory.trim();
  if (!staffForm.empName) {
    formError.value = '请填写姓名';
    return false;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(staffForm.jobIndate) && staffForm.jobIndate) {
    formError.value = '参加工作日期格式应为 YYYY-MM-DD';
    return false;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(staffForm.jizhenIndate) && staffForm.jizhenIndate) {
    formError.value = '急诊入职日期格式应为 YYYY-MM-DD';
    return false;
  }
  if (!staffForm.version || !selectedStaff.value) {
    formError.value = '人员版本已丢失，请刷新后重新编辑';
    return false;
  }
  return true;
}

async function saveStaff() {
  if (isSaving.value || !dialog.value) return;
  if (dialog.value === 'create' && selectedCandidateNumbers.value.length === 0) {
    formError.value = '请选择至少一名待分配人员';
    return;
  }
  if (dialog.value === 'edit' && !validateStaffForm()) return;
  isSaving.value = true;
  formError.value = '';
  try {
    if (dialog.value === 'create') {
      await assignPersonnelStaff(context.value, selectedCandidateNumbers.value);
      ElMessage.success('组织人员已添加');
    } else {
      await updatePersonnelStaff(context.value, {...staffForm});
      ElMessage.success('组织人员信息已保存');
    }
    closeDialog(true);
    await loadStaff();
  } catch (error) {
    formError.value = errorText(error, dialog.value === 'create' ? '组织人员添加失败' : '组织人员保存失败');
  } finally {
    isSaving.value = false;
  }
}

function isMessageBoxCancel(error: unknown) {
  return error === 'cancel' || error === 'close';
}

async function removeStaff(row: PersonnelStaff) {
  if (!canDelete.value || deletingStaffId.value !== null) return;
  try {
    await ElMessageBox.confirm(`确认从当前组织移除“${row.empName}（${row.empId}）”吗？`, '移除组织人员', {
      type: 'warning',
      confirmButtonText: '确认移除',
      cancelButtonText: '取消'
    });
  } catch (error) {
    if (!isMessageBoxCancel(error)) errorMessage.value = errorText(error, '移除确认失败');
    return;
  }

  deletingStaffId.value = row.staffId;
  errorMessage.value = '';
  try {
    await deletePersonnelStaff(context.value, row.staffId, row.version);
    ElMessage.success('组织人员已移除');
    if (staff.value.length === 1 && pageNum.value > 1) pageNum.value -= 1;
    await loadStaff();
  } catch (error) {
    errorMessage.value = errorText(error, '组织人员移除失败');
  } finally {
    deletingStaffId.value = null;
  }
}

function handlePageChange(value: number) {
  pageNum.value = value;
  void loadStaff();
}

function handlePageSizeChange(value: number) {
  pageSize.value = value;
  pageNum.value = 1;
  void loadStaff();
}

watch(() => [props.projectId, props.accessToken], () => {
  pageNum.value = 1;
  staff.value = [];
  void loadStaff();
});

onMounted(() => void loadStaff());
</script>

<template>
  <section class="organization-config-page">
    <header class="organization-config-header">
      <div>
        <div class="organization-config-kicker"><User :size="16" /> ORGANIZATION</div>
        <h1>组织配置</h1>
        <p>维护当前项目可参与急诊业务的人员</p>
      </div>
      <div class="organization-config-header-actions">
        <ElButton :icon="Refresh" :loading="isLoading" @click="loadStaff">刷新</ElButton>
        <ElButton v-if="canCreate" type="primary" :icon="Plus" @click="openCreateDialog">添加人员</ElButton>
      </div>
    </header>

    <div class="organization-config-toolbar" aria-label="组织人员查询">
      <ElInput
        v-model="filters.condition"
        clearable
        class="organization-config-search"
        :prefix-icon="Search"
        placeholder="搜索工号、姓名、科室或岗位"
        @keyup.enter="searchStaff"
      />
      <ElButton type="primary" @click="searchStaff">查询</ElButton>
      <ElButton @click="resetFilters">重置</ElButton>
      <span class="organization-config-total">共 {{ total }} 人</span>
    </div>

    <ElAlert
      v-if="errorMessage"
      class="organization-config-alert"
      :type="permissionDenied ? 'warning' : 'error'"
      :closable="false"
      :title="errorMessage"
      show-icon
    />

    <div class="organization-config-table-wrap">
      <ElTable v-loading="isLoading" :data="staff" row-key="staffId" height="100%" empty-text="暂无组织人员">
        <ElTableColumn label="人员" min-width="180" fixed>
          <template #default="scope">
            <div class="organization-person-cell">
              <span class="organization-person-avatar">{{ scope.row.empName.slice(-1) || '?' }}</span>
              <span><strong>{{ scope.row.empName }}</strong><small>{{ scope.row.empId }}</small></span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="departmentName" label="所属科室" min-width="145" show-overflow-tooltip />
        <ElTableColumn prop="position" label="岗位" min-width="120" show-overflow-tooltip />
        <ElTableColumn prop="hierarchy" label="层级" min-width="110" show-overflow-tooltip />
        <ElTableColumn label="角色" min-width="170">
          <template #default="scope">
            <div class="organization-role-list">
              <ElTag v-for="role in scope.row.roleKeys.slice(0, 3)" :key="role" size="small" effect="plain">{{ role }}</ElTag>
              <span v-if="!scope.row.roleKeys.length" class="organization-muted">未配置</span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="jizhenIndate" label="急诊入职日期" min-width="130" />
        <ElTableColumn prop="version" label="版本" width="72" />
        <ElTableColumn label="操作" width="140" fixed="right">
          <template #default="scope">
            <div class="organization-row-actions">
              <ElButton v-if="canUpdate" link type="primary" :icon="Edit" @click="openEditDialog(staffFromRow(scope.row))">编辑</ElButton>
              <ElButton v-if="canDelete" link type="danger" :icon="Delete" :loading="deletingStaffId === scope.row.staffId" @click="removeStaff(staffFromRow(scope.row))">移除</ElButton>
            </div>
          </template>
        </ElTableColumn>
      </ElTable>
    </div>

    <footer class="organization-config-footer">
      <ElPagination
        v-model:current-page="pageNum"
        v-model:page-size="pageSize"
        background
        layout="total, sizes, prev, pager, next"
        :total="total"
        :page-sizes="[20, 50, 100]"
        @current-change="handlePageChange"
        @size-change="handlePageSizeChange"
      />
    </footer>

    <EmisDialog v-model="dialogOpen" :title="dialogTitle" width="min(680px, calc(100vw - 32px))" :close-on-click-modal="false">
      <ElAlert v-if="formError" class="organization-form-error" type="error" :closable="false" :title="formError" show-icon />

      <template v-if="dialog === 'create'">
        <ElForm label-position="top" class="organization-form">
          <ElFormItem label="待分配人员" required>
            <ElSelect
              v-model="selectedCandidateNumbers"
              multiple
              filterable
              clearable
              collapse-tags
              collapse-tags-tooltip
              :loading="isCandidateLoading"
              placeholder="选择当前项目中的人员"
              class="organization-form-wide"
            >
              <ElOption v-for="candidate in candidates" :key="candidate.empId" :label="`${candidate.empName}（${candidate.empId}）`" :value="candidate.empId">
                <span class="candidate-option"><strong>{{ candidate.empName }}</strong><small>{{ candidate.empId }} · {{ candidate.departmentName || '未分配科室' }}</small></span>
              </ElOption>
            </ElSelect>
          </ElFormItem>
        </ElForm>
        <div class="candidate-search-row">
          <ElInput v-model="candidateCondition" clearable placeholder="筛选待分配人员" @keyup.enter="loadCandidates" />
          <ElButton :loading="isCandidateLoading" @click="loadCandidates">筛选</ElButton>
        </div>
      </template>

      <ElForm v-else label-position="top" class="organization-form">
        <ElFormItem label="工号"><ElInput :model-value="selectedStaff?.empId" disabled /></ElFormItem>
        <ElFormItem label="姓名" required><ElInput v-model="staffForm.empName" maxlength="100" /></ElFormItem>
        <ElFormItem label="性别"><ElInput v-model="staffForm.sex" maxlength="16" /></ElFormItem>
        <ElFormItem label="联系电话"><ElInput v-model="staffForm.phone" maxlength="32" /></ElFormItem>
        <ElFormItem label="岗位"><ElInput v-model="staffForm.position" maxlength="100" /></ElFormItem>
        <ElFormItem label="层级"><ElInput v-model="staffForm.hierarchy" maxlength="100" /></ElFormItem>
        <ElFormItem label="学历"><ElInput v-model="staffForm.education" maxlength="100" /></ElFormItem>
        <ElFormItem label="身份证号"><ElInput v-model="staffForm.idcard" maxlength="100" /></ElFormItem>
        <ElFormItem label="参加工作日期"><ElInput v-model="staffForm.jobIndate" placeholder="YYYY-MM-DD" /></ElFormItem>
        <ElFormItem label="急诊入职日期"><ElInput v-model="staffForm.jizhenIndate" placeholder="YYYY-MM-DD" /></ElFormItem>
        <ElFormItem label="工作经历" class="organization-form-wide"><ElInput v-model="staffForm.workHistory" type="textarea" :rows="4" maxlength="10000" show-word-limit /></ElFormItem>
      </ElForm>

      <template #footer>
        <ElButton @click="closeDialog()">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="saveStaff">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.organization-config-page { display: flex; min-height: 100%; flex-direction: column; color: #172b36; background: #f6f9fb; }
.organization-config-header { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 20px 24px 16px; border-bottom: 1px solid #dfe8ed; background: #fff; }
.organization-config-kicker { display: flex; align-items: center; gap: 6px; color: #0c72b8; font-size: 11px; font-weight: 700; letter-spacing: .08em; }
.organization-config-header h1 { margin: 5px 0 0; color: #142e3b; font-size: 20px; letter-spacing: 0; }
.organization-config-header p { margin: 5px 0 0; color: #71818a; font-size: 12px; }
.organization-config-header-actions, .organization-row-actions { display: flex; align-items: center; gap: 6px; }
.organization-config-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 24px; border-bottom: 1px solid #e5ecef; background: #fff; }
.organization-config-search { width: min(360px, 100%); }
.organization-config-total { margin-left: auto; color: #73828a; font-size: 12px; }
.organization-config-alert { margin: 14px 24px 0; }
.organization-config-table-wrap { min-height: 360px; flex: 1 1 auto; padding: 16px 24px 0; }
.organization-config-table-wrap :deep(.el-table) { height: 100%; }
.organization-person-cell { display: flex; align-items: center; gap: 9px; min-width: 0; }
.organization-person-cell > span:last-child { display: grid; min-width: 0; gap: 3px; }
.organization-person-cell strong, .organization-person-cell small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.organization-person-cell strong { color: #203d4b; font-size: 13px; }
.organization-person-cell small { color: #85939a; font-size: 11px; }
.organization-person-avatar { display: grid; width: 32px; height: 32px; flex: 0 0 auto; place-items: center; border-radius: 7px; color: #08749b; background: #e5f5f8; font-size: 13px; font-weight: 700; }
.organization-role-list { display: flex; flex-wrap: wrap; gap: 4px; }
.organization-muted { color: #a2adb2; font-size: 12px; }
.organization-config-footer { display: flex; justify-content: flex-end; padding: 14px 24px 18px; background: #fff; }
.organization-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 18px; }
.organization-form-wide { grid-column: 1 / -1; }
.organization-form :deep(.el-select) { width: 100%; }
.organization-form-error { margin-bottom: 14px; }
.candidate-search-row { display: flex; gap: 8px; margin-top: -2px; }
.candidate-search-row :deep(.el-input) { flex: 1; }
.candidate-option { display: grid; gap: 3px; }
.candidate-option small { color: #87959c; font-size: 11px; }

@media (max-width: 720px) {
  .organization-config-header { align-items: flex-start; flex-direction: column; padding: 16px; }
  .organization-config-header-actions { width: 100%; justify-content: flex-end; }
  .organization-config-toolbar { padding-inline: 16px; }
  .organization-config-search { width: 100%; }
  .organization-config-total { width: 100%; margin-left: 0; }
  .organization-config-alert { margin-inline: 16px; }
  .organization-config-table-wrap { padding-inline: 16px; }
  .organization-config-footer { padding-inline: 16px; overflow-x: auto; }
  .organization-form { grid-template-columns: 1fr; }
  .organization-form-wide { grid-column: auto; }
}
</style>
