<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {
  listAllDepartments, listAllOrganizations, listAllStores, listDepartments, saveDepartment,
  type AestheticDepartment, type AestheticDepartmentInput, type AestheticOrganization, type AestheticStore
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

type DepartmentDraft = Omit<AestheticDepartmentInput, 'organizationId' | 'aestheticStoreId'> & {organizationId?: number; aestheticStoreId?: number};
const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<AestheticDepartment[]>([]);
const organizations = ref<AestheticOrganization[]>([]);
const stores = ref<AestheticStore[]>([]);
const departmentOptions = ref<AestheticDepartment[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const keyword = ref('');
const status = ref('ACTIVE');
const permissions = ref<AestheticPermissions | null>(null);
const drawerOpen = ref(false);
const editing = ref<AestheticDepartment | null>(null);
const form = reactive<DepartmentDraft>({organizationId: undefined, aestheticStoreId: undefined, parentDepartmentId: undefined, departmentName: '', departmentType: 'CUSTOMER_SERVICE', platformDepartmentId: undefined, status: 'ACTIVE'});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const typeLabels: Record<AestheticDepartment['departmentType'], string> = {CUSTOMER_SERVICE: '客户服务部', CONSULTATION: '咨询部', MEDICAL: '医疗部', NURSING: '护理部', OPERATIONS: '运营部', OTHER: '其他'};
const activeOrganizations = computed(() => organizations.value.filter(item => item.status === 'ACTIVE'));
const availableStores = computed(() => stores.value.filter(item => item.status === 'ACTIVE' && item.organizationId === form.organizationId));
const availableParents = computed(() => departmentOptions.value.filter(item => item.status === 'ACTIVE' && item.aestheticStoreId === form.aestheticStoreId && item.aestheticDepartmentId !== editing.value?.aestheticDepartmentId));

function organizationName(id: number) { return organizations.value.find(item => item.organizationId === id)?.organizationName || `机构 #${id}`; }
function storeName(id: number) { return stores.value.find(item => item.aestheticStoreId === id)?.storeName || `门店 #${id}`; }
function departmentName(id?: number) { return id ? departmentOptions.value.find(item => item.aestheticDepartmentId === id)?.departmentName || `部门 #${id}` : '一级部门'; }

async function loadRows() {
  begin();
  try {
    const [result, organizationPage, storePage, departmentPage] = await Promise.all([
      listDepartments(apiContext.value, {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value}),
      listAllOrganizations(apiContext.value), listAllStores(apiContext.value), listAllDepartments(apiContext.value)
    ]);
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
    organizations.value = organizationPage.items;
    stores.value = storePage.items;
    departmentOptions.value = departmentPage.items;
  } catch (error) {
    rows.value = [];
    fail(error, '部门列表加载失败');
  } finally { finish(); }
}

function selectOrganization() { form.aestheticStoreId = undefined; form.parentDepartmentId = undefined; }
function selectStore() { form.parentDepartmentId = undefined; }
function openCreate() { editing.value = null; Object.assign(form, {organizationId: undefined, aestheticStoreId: undefined, parentDepartmentId: undefined, departmentName: '', departmentType: 'CUSTOMER_SERVICE', platformDepartmentId: undefined, status: 'ACTIVE'}); drawerOpen.value = true; }
function openEdit(value: unknown) { const row = value as AestheticDepartment; editing.value = row; Object.assign(form, {organizationId: row.organizationId, aestheticStoreId: row.aestheticStoreId, parentDepartmentId: row.parentDepartmentId || undefined, departmentName: row.departmentName, departmentType: row.departmentType, platformDepartmentId: row.platformDepartmentId || undefined, status: row.status}); drawerOpen.value = true; }

async function submit() {
  if (!form.organizationId || !form.aestheticStoreId || !form.departmentName.trim()) { ElMessage.warning('请选择机构、门店并填写部门名称'); return; }
  isSubmitting.value = true;
  try {
    const input: AestheticDepartmentInput = {...form, organizationId: form.organizationId, aestheticStoreId: form.aestheticStoreId, departmentName: form.departmentName.trim(), parentDepartmentId: form.parentDepartmentId || undefined, platformDepartmentId: form.platformDepartmentId || undefined};
    await saveDepartment(apiContext.value, input, editing.value || undefined);
    ElMessage.success(editing.value ? '部门资料已更新' : '部门已创建');
    drawerOpen.value = false;
    await loadRows();
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '部门保存失败'); }
  finally { isSubmitting.value = false; }
}

function search() { pageNum.value = 1; void loadRows(); }
onMounted(loadRows);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="部门管理" description="按机构与门店维护咨询、医疗、护理、客服和运营部门，支持父子部门与平台部门映射。" :meta="`${total} 个部门`"><template #actions><ElButton :icon="Refresh" circle title="刷新部门" @click="loadRows" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新增部门</ElButton></template></PageHeader>
    <section class="filter-bar compact-filter"><ElInput v-model="keyword" clearable placeholder="部门编码或名称" :prefix-icon="Search" @keyup.enter="search" /><div class="filter-actions"><ElSelect v-model="status" clearable placeholder="部门状态" @change="search"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无部门" empty-description="先维护机构和门店，再建立门店部门。" @retry="loadRows"><section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="aestheticDepartmentId" stripe>
      <ElTableColumn label="机构 / 门店" min-width="220"><template #default="scope"><strong class="table-primary">{{ storeName(scope.row.aestheticStoreId) }}</strong><small class="cell-secondary">{{ organizationName(scope.row.organizationId) }}</small></template></ElTableColumn><ElTableColumn prop="departmentCode" label="部门编码" min-width="130" /><ElTableColumn prop="departmentName" label="部门名称" min-width="150" />
      <ElTableColumn label="类型 / 上级" min-width="170"><template #default="scope">{{ typeLabels[scope.row.departmentType as AestheticDepartment['departmentType']] }}<small class="cell-secondary">{{ departmentName(scope.row.parentDepartmentId) }}</small></template></ElTableColumn><ElTableColumn label="平台部门" min-width="110"><template #default="scope">{{ scope.row.platformDepartmentId ? `#${scope.row.platformDepartmentId}` : '未映射' }}</template></ElTableColumn><ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '启用' : '停用' }}</ElTag></template></ElTableColumn>
      <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
    </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadRows" /></footer></section></RequestState>
    <EmisDrawer v-model="drawerOpen" :title="editing ? '编辑部门' : '新增部门'" width="620px"><ElForm label-position="top" class="drawer-form"><div class="form-grid">
      <ElFormItem label="机构" required><ElSelect v-model="form.organizationId" filterable :disabled="Boolean(editing)" @change="selectOrganization"><ElOption v-for="item in activeOrganizations" :key="item.organizationId" :label="`${item.organizationName} · ${item.organizationCode}`" :value="item.organizationId" /></ElSelect></ElFormItem><ElFormItem label="门店" required><ElSelect v-model="form.aestheticStoreId" filterable :disabled="Boolean(editing) || !form.organizationId" @change="selectStore"><ElOption v-for="item in availableStores" :key="item.aestheticStoreId" :label="`${item.storeName} · ${item.storeCode}`" :value="item.aestheticStoreId" /></ElSelect></ElFormItem>
      <ElFormItem label="部门名称" required><ElInput v-model="form.departmentName" maxlength="100" /></ElFormItem><ElFormItem label="部门类型" required><ElSelect v-model="form.departmentType"><ElOption v-for="(label, value) in typeLabels" :key="value" :label="label" :value="value" /></ElSelect></ElFormItem>
      <ElFormItem label="上级部门"><ElSelect v-model="form.parentDepartmentId" clearable filterable><ElOption v-for="item in availableParents" :key="item.aestheticDepartmentId" :label="`${item.departmentName} · ${item.departmentCode}`" :value="item.aestheticDepartmentId" /></ElSelect></ElFormItem><ElFormItem label="平台部门 ID"><ElInputNumber v-model="form.platformDepartmentId" :min="1" :controls="false" placeholder="可选" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="form.status"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect></ElFormItem>
    </div></ElForm><template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submit">保存部门</ElButton></template></EmisDrawer>
  </section>
</template>
