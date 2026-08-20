<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {
  listAllDepartments, listAllOrganizations, listAllStores, listEmployees, saveEmployee,
  type AestheticDepartment, type AestheticEmployee, type AestheticEmployeeInput, type AestheticOrganization, type AestheticStore
} from '../api/operations-api';
import {searchProjectDirectoryUsers, type ProjectDirectoryUser} from '../api/platform-directory-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

type EmployeeDraft = Omit<AestheticEmployeeInput, 'organizationId' | 'aestheticStoreId' | 'aestheticDepartmentId' | 'platformUserId'> & {organizationId?: number; aestheticStoreId?: number; aestheticDepartmentId?: number; platformUserId?: number};
const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<AestheticEmployee[]>([]);
const organizations = ref<AestheticOrganization[]>([]);
const stores = ref<AestheticStore[]>([]);
const departments = ref<AestheticDepartment[]>([]);
const platformUsers = ref<ProjectDirectoryUser[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const keyword = ref('');
const status = ref('ACTIVE');
const permissions = ref<AestheticPermissions | null>(null);
const drawerOpen = ref(false);
const editing = ref<AestheticEmployee | null>(null);
const usersLoading = ref(false);
const selectorError = ref('');
const form = reactive<EmployeeDraft>({organizationId: undefined, aestheticStoreId: undefined, aestheticDepartmentId: undefined, platformUserId: undefined, employeeNo: '', employeeName: '', positionType: 'STEWARD', status: 'ACTIVE'});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const positionLabels: Record<AestheticEmployee['positionType'], string> = {STEWARD: '管家', CONSULTANT: '咨询师', DOCTOR: '医生', NURSE: '护士', THERAPIST: '治疗师', ASSISTANT: '医助', MANAGER: '管理人员', OPERATIONS: '运营人员'};
const activeOrganizations = computed(() => organizations.value.filter(item => item.status === 'ACTIVE'));
const availableStores = computed(() => stores.value.filter(item => item.status === 'ACTIVE' && item.organizationId === form.organizationId));
const availableDepartments = computed(() => departments.value.filter(item => item.status === 'ACTIVE' && item.aestheticStoreId === form.aestheticStoreId));

function organizationName(id: number) { return organizations.value.find(item => item.organizationId === id)?.organizationName || `机构 #${id}`; }
function storeName(id: number) { return stores.value.find(item => item.aestheticStoreId === id)?.storeName || `门店 #${id}`; }
function departmentName(id: number) { return departments.value.find(item => item.aestheticDepartmentId === id)?.departmentName || `部门 #${id}`; }

async function searchUsers(query = '') {
  usersLoading.value = true;
  try { platformUsers.value = await searchProjectDirectoryUsers(apiContext.value, query); }
  catch (error) { selectorError.value = error instanceof Error ? error.message : '平台人员加载失败'; }
  finally { usersLoading.value = false; }
}

async function loadRows() {
  begin();
  selectorError.value = '';
  try {
    const [result, organizationPage, storePage, departmentPage] = await Promise.all([
      listEmployees(apiContext.value, {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value}),
      listAllOrganizations(apiContext.value), listAllStores(apiContext.value), listAllDepartments(apiContext.value)
    ]);
    rows.value = result.items; total.value = result.total; permissions.value = result.permissions;
    organizations.value = organizationPage.items; stores.value = storePage.items; departments.value = departmentPage.items;
  } catch (error) { rows.value = []; fail(error, '员工列表加载失败'); }
  finally { finish(); }
}

function selectOrganization() { form.aestheticStoreId = undefined; form.aestheticDepartmentId = undefined; }
function selectStore() { form.aestheticDepartmentId = undefined; }
function selectPlatformUser(userId?: number) {
  const user = platformUsers.value.find(item => item.userId === userId);
  if (!user) return;
  form.employeeNo = user.employeeNo || form.employeeNo;
  form.employeeName = user.realName || user.userName || form.employeeName;
}
function openCreate() { editing.value = null; Object.assign(form, {organizationId: undefined, aestheticStoreId: undefined, aestheticDepartmentId: undefined, platformUserId: undefined, employeeNo: '', employeeName: '', positionType: 'STEWARD', status: 'ACTIVE'}); drawerOpen.value = true; void searchUsers(); }
function openEdit(value: unknown) { const row = value as AestheticEmployee; editing.value = row; Object.assign(form, row); drawerOpen.value = true; void searchUsers(row.employeeName); }

async function submit() {
  const {organizationId, aestheticStoreId, aestheticDepartmentId, platformUserId} = form;
  if (!organizationId || !aestheticStoreId || !aestheticDepartmentId || !platformUserId || !form.employeeNo.trim() || !form.employeeName.trim()) { ElMessage.warning('请完整选择组织、门店、部门、平台人员并填写员工编号和姓名'); return; }
  isSubmitting.value = true;
  try {
    const input: AestheticEmployeeInput = {...form, organizationId, aestheticStoreId, aestheticDepartmentId, platformUserId, employeeNo: form.employeeNo.trim(), employeeName: form.employeeName.trim()};
    await saveEmployee(apiContext.value, input, editing.value || undefined);
    ElMessage.success(editing.value ? '员工资料已更新' : '员工已创建'); drawerOpen.value = false; await loadRows();
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '员工保存失败'); }
  finally { isSubmitting.value = false; }
}

function search() { pageNum.value = 1; void loadRows(); }
onMounted(loadRows);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="员工管理" description="将平台用户投影为医美员工，并明确所属机构、门店、部门和岗位。" :meta="`${total} 名员工`"><template #actions><ElButton :icon="Refresh" circle title="刷新员工" @click="loadRows" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新增员工</ElButton></template></PageHeader>
    <section class="filter-bar compact-filter"><ElInput v-model="keyword" clearable placeholder="员工编号、姓名或岗位" :prefix-icon="Search" @keyup.enter="search" /><div class="filter-actions"><ElSelect v-model="status" clearable placeholder="员工状态" @change="search"><ElOption label="在职" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /><ElOption label="已离职" value="LEFT" /></ElSelect><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无员工" empty-description="员工建立后才能配置专属管家、服务团队和人员排班。" @retry="loadRows"><section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="aestheticEmployeeId" stripe>
      <ElTableColumn label="员工" min-width="190"><template #default="scope"><strong class="table-primary">{{ scope.row.employeeName }}</strong><small class="cell-secondary">{{ scope.row.employeeNo }} · 平台用户 #{{ scope.row.platformUserId }}</small></template></ElTableColumn><ElTableColumn label="机构 / 门店" min-width="210"><template #default="scope">{{ storeName(scope.row.aestheticStoreId) }}<small class="cell-secondary">{{ organizationName(scope.row.organizationId) }}</small></template></ElTableColumn><ElTableColumn label="部门" min-width="130"><template #default="scope">{{ departmentName(scope.row.aestheticDepartmentId) }}</template></ElTableColumn><ElTableColumn label="岗位" min-width="110"><template #default="scope">{{ positionLabels[scope.row.positionType as AestheticEmployee['positionType']] }}</template></ElTableColumn>
      <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : scope.row.status === 'LEFT' ? 'warning' : 'info'">{{ scope.row.status === 'ACTIVE' ? '在职' : scope.row.status === 'LEFT' ? '已离职' : '停用' }}</ElTag></template></ElTableColumn><ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
    </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadRows" /></footer></section></RequestState>
    <EmisDrawer v-model="drawerOpen" :title="editing ? '编辑员工' : '新增员工'" width="660px"><ElForm label-position="top" class="drawer-form"><div class="form-grid">
      <ElFormItem label="机构" required><ElSelect v-model="form.organizationId" filterable :disabled="Boolean(editing)" @change="selectOrganization"><ElOption v-for="item in activeOrganizations" :key="item.organizationId" :label="item.organizationName" :value="item.organizationId" /></ElSelect></ElFormItem><ElFormItem label="门店" required><ElSelect v-model="form.aestheticStoreId" filterable :disabled="Boolean(editing) || !form.organizationId" @change="selectStore"><ElOption v-for="item in availableStores" :key="item.aestheticStoreId" :label="item.storeName" :value="item.aestheticStoreId" /></ElSelect></ElFormItem>
      <ElFormItem label="部门" required><ElSelect v-model="form.aestheticDepartmentId" filterable :disabled="Boolean(editing) || !form.aestheticStoreId"><ElOption v-for="item in availableDepartments" :key="item.aestheticDepartmentId" :label="`${item.departmentName} · ${item.departmentCode}`" :value="item.aestheticDepartmentId" /></ElSelect></ElFormItem><ElFormItem label="岗位" required><ElSelect v-model="form.positionType"><ElOption v-for="(label, value) in positionLabels" :key="value" :label="label" :value="value" /></ElSelect></ElFormItem>
      <ElFormItem label="平台用户" required class="form-span"><ElSelect v-model="form.platformUserId" filterable remote reserve-keyword :remote-method="searchUsers" :loading="usersLoading" :disabled="Boolean(editing)" placeholder="输入姓名或工号搜索平台用户" @change="selectPlatformUser"><ElOption v-for="item in platformUsers" :key="item.userId" :label="`${item.realName || item.userName} · ${item.employeeNo} · ${item.departmentName || '未分配部门'}`" :value="item.userId" /></ElSelect></ElFormItem>
      <ElFormItem label="员工编号" required><ElInput v-model="form.employeeNo" maxlength="64" /></ElFormItem><ElFormItem label="员工姓名" required><ElInput v-model="form.employeeName" maxlength="100" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="form.status"><ElOption label="在职" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /><ElOption label="已离职" value="LEFT" /></ElSelect></ElFormItem>
    </div><p v-if="selectorError" class="form-hint">{{ selectorError }}</p></ElForm><template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submit">保存员工</ElButton></template></EmisDrawer>
  </section>
</template>
