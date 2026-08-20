<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {Check, EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {listAllCustomers, type AestheticApiContext, type AestheticAppointment, type AestheticCustomer, type AestheticPermissions} from '../api/aesthetic-api';
import {
  listAllCustomerOwnerships, listAllCustomerServiceRelations, listAllEmployees, listAllResourceOptions, listAllStores, listReceptionAppointmentOptions,
  listVisitReceptions, saveVisitReception, type AestheticEmployee, type AestheticStore, type CustomerServiceRelation,
  type CustomerOwnership, type ResourceOption, type VisitReception, type VisitReceptionInput
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime, shanghaiLocalDateTime} from '../business-date';

type StaffOption = ResourceOption & {externalUserId: number};
type VisitReceptionDraft = Omit<VisitReceptionInput, 'customerId' | 'customerServiceRelationId' | 'serviceStoreId' | 'externalReceptionistUserId'> & {
  customerId?: number;
  customerServiceRelationId?: number;
  serviceStoreId?: number;
  externalReceptionistUserId?: number;
};

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<VisitReception[]>([]);
const customers = ref<AestheticCustomer[]>([]);
const stores = ref<AestheticStore[]>([]);
const staffResources = ref<ResourceOption[]>([]);
const employees = ref<AestheticEmployee[]>([]);
const allServiceRelations = ref<CustomerServiceRelation[]>([]);
const serviceRelationOptions = ref<CustomerServiceRelation[]>([]);
const ownershipOptions = ref<CustomerOwnership[]>([]);
const appointmentOptions = ref<AestheticAppointment[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const status = ref('');
const drawerOpen = ref(false);
const editing = ref<VisitReception | null>(null);
const transitioningId = ref(0);
const selectorRequests = ref(0);
const selectorError = ref('');
let dependencyRequestSequence = 0;
const form = reactive<VisitReceptionDraft>({receptionNo: '', customerId: undefined, customerServiceRelationId: 0, customerOwnershipId: undefined, ownershipStoreId: undefined, serviceStoreId: undefined, appointmentId: undefined, externalReceptionistUserId: undefined, externalDepartmentId: undefined, receptionistEmployeeId: undefined, temporaryStewardEmployeeId: undefined, arrivedAt: '', completedAt: undefined, status: 'WAITING', notes: ''});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const selectorLoading = computed(() => selectorRequests.value > 0);
const statusLabels: Record<string, string> = {WAITING: '待接待', IN_SERVICE: '服务中', COMPLETED: '已完成', CANCELLED: '已取消'};
const nextStatus = {WAITING: 'IN_SERVICE', IN_SERVICE: 'COMPLETED'} as const;
const receptionStatusOptions = computed(() => {
  if (!editing.value) return ['WAITING'];
  if (editing.value.status === 'WAITING') return ['WAITING', 'IN_SERVICE', 'CANCELLED'];
  if (editing.value.status === 'IN_SERVICE') return ['IN_SERVICE', 'COMPLETED', 'CANCELLED'];
  return [editing.value.status];
});
const staffOptions = computed<StaffOption[]>(() => {
  const byUser = new Map<number, StaffOption>();
  for (const resource of staffResources.value) {
    if (resource.type !== 'STAFF' || !resource.externalUserId) continue;
    if (form.serviceStoreId && resource.aestheticStoreId && resource.aestheticStoreId !== form.serviceStoreId) continue;
    const previous = byUser.get(resource.externalUserId);
    if (!previous || (previous.status !== 'ACTIVE' && resource.status === 'ACTIVE')) byUser.set(resource.externalUserId, {...resource, externalUserId: resource.externalUserId});
  }
  return [...byUser.values()].sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
});
const employeeOptions = computed(() => employees.value.filter(item => item.status === 'ACTIVE' && (!form.serviceStoreId || item.aestheticStoreId === form.serviceStoreId)));
const stewardOptions = computed(() => employeeOptions.value.filter(item => item.positionType === 'STEWARD'));
const selectedRelation = computed(() => allServiceRelations.value.find(item => item.customerServiceRelationId === form.customerServiceRelationId) || serviceRelationOptions.value.find(item => item.customerServiceRelationId === form.customerServiceRelationId));
const selectedOwnership = computed(() => ownershipOptions.value.find(item => item.customerOwnershipId === form.customerOwnershipId));

function customerLabel(customerId: number) {
  const customer = customers.value.find(item => item.customerId === customerId);
  return customer ? `${customer.fullName} · ${customer.customerNo}` : `客户 #${customerId}`;
}

function storeLabel(storeId: number) {
  const store = stores.value.find(item => item.aestheticStoreId === storeId);
  return store ? `${store.storeName} · ${store.storeCode}` : `门店 #${storeId}`;
}

function staffLabel(userId?: number) {
  if (!userId) return '未指定';
  const resource = staffResources.value.find(item => item.type === 'STAFF' && item.externalUserId === userId);
  return resource ? `${resource.name} · ${resource.resourceCode}` : `员工 #${userId}`;
}

function employeeLabel(employeeId?: number) {
  if (!employeeId) return '未指定';
  const employee = employees.value.find(item => item.aestheticEmployeeId === employeeId);
  return employee ? `${employee.employeeName} · ${employee.employeeNo}` : `员工 #${employeeId}`;
}

function ownershipStoreLabel(relationId: number, ownershipStoreId?: number) {
  if (ownershipStoreId) return storeLabel(ownershipStoreId);
  const relation = allServiceRelations.value.find(item => item.customerServiceRelationId === relationId);
  return storeLabel(relation?.ownershipStoreId || relation?.serviceStoreId || 0);
}

function relationLabel(relation: CustomerServiceRelation) {
  const typeLabels: Record<string, string> = {STEWARD: '专属管家', CONSULTATION: '咨询师', MEDICAL: '医疗团队', NURSING: '护理团队', VISIT: '临时接待'};
  return `${typeLabels[relation.businessType] || relation.businessType} · ${storeLabel(relation.serviceStoreId)} · ${staffLabel(relation.externalServedByUserId)}`;
}

function appointmentLabel(appointment: AestheticAppointment) {
  return `${appointment.appointmentNo} · ${pickerDateTime(appointment.scheduledStart)} · ${statusLabels[appointment.status] || appointment.status}`;
}

function defaultDateTime() {
  return `${shanghaiBusinessDate()} 09:00:00`;
}

function pickerDateTime(value?: string) {
  return shanghaiLocalDateTime(value) || undefined;
}

function apiDateTime(value?: string) {
  return value ? shanghaiDateTime(value) : undefined;
}

function toInput(row: VisitReception): VisitReceptionInput {
  return {
    receptionNo: row.receptionNo, customerId: row.customerId, customerServiceRelationId: row.customerServiceRelationId,
    customerOwnershipId: row.customerOwnershipId, ownershipStoreId: row.ownershipStoreId,
    serviceStoreId: row.serviceStoreId, appointmentId: row.appointmentId, externalReceptionistUserId: row.externalReceptionistUserId,
    externalDepartmentId: row.externalDepartmentId, receptionistEmployeeId: row.receptionistEmployeeId,
    temporaryStewardEmployeeId: row.temporaryStewardEmployeeId, arrivedAt: row.arrivedAt, completedAt: row.completedAt,
    status: row.status, notes: row.notes
  };
}

async function loadReceptions() {
  begin();
  try {
    const result = await listVisitReceptions(apiContext.value, {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value});
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '到店接待列表加载失败');
  } finally {
    finish();
  }
}

async function loadSelectorOptions() {
  selectorRequests.value += 1;
  selectorError.value = '';
  try {
    const [customerPage, storePage, resourcePage, employeePage, relationPage] = await Promise.all([
      listAllCustomers(apiContext.value),
      listAllStores(apiContext.value),
      listAllResourceOptions(apiContext.value),
      listAllEmployees(apiContext.value),
      listAllCustomerServiceRelations(apiContext.value)
    ]);
    customers.value = customerPage.items;
    stores.value = storePage.items;
    staffResources.value = resourcePage.items;
    employees.value = employeePage.items;
    allServiceRelations.value = relationPage.items;
  } catch (error) {
    customers.value = [];
    stores.value = [];
    staffResources.value = [];
    selectorError.value = error instanceof Error ? error.message : '客户、门店与员工候选加载失败';
  } finally {
    selectorRequests.value -= 1;
  }
}

async function loadCustomerDependencies(customerId: number, includeHistory = false) {
  const requestSequence = ++dependencyRequestSequence;
  serviceRelationOptions.value = [];
  ownershipOptions.value = [];
  appointmentOptions.value = [];
  if (!customerId) return;
  selectorRequests.value += 1;
  selectorError.value = '';
  try {
    const [relationPage, ownershipPage, appointments] = await Promise.all([
      listAllCustomerServiceRelations(apiContext.value, {customerId, status: includeHistory ? undefined : 'ACTIVE'}),
      listAllCustomerOwnerships(apiContext.value, {customerId, status: includeHistory ? undefined : 'ACTIVE'}),
      listReceptionAppointmentOptions(apiContext.value, customerId, includeHistory)
    ]);
    if (requestSequence === dependencyRequestSequence) {
      serviceRelationOptions.value = relationPage.items;
      ownershipOptions.value = ownershipPage.items;
      appointmentOptions.value = appointments;
    }
  } catch (error) {
    if (requestSequence === dependencyRequestSequence) selectorError.value = error instanceof Error ? error.message : '服务关系与预约候选加载失败';
  } finally {
    selectorRequests.value -= 1;
  }
}

function selectCustomer(customerId?: number) {
  form.customerServiceRelationId = undefined;
  form.customerOwnershipId = undefined;
  form.ownershipStoreId = undefined;
  form.serviceStoreId = undefined;
  form.appointmentId = undefined;
    form.externalReceptionistUserId = undefined;
    form.externalDepartmentId = undefined;
    form.receptionistEmployeeId = undefined;
    form.temporaryStewardEmployeeId = undefined;
  void loadCustomerDependencies(customerId || 0);
}

function selectOwnership(ownershipId?: number) {
  const ownership = ownershipOptions.value.find(item => item.customerOwnershipId === ownershipId);
  form.ownershipStoreId = ownership?.aestheticStoreId;
}

function selectServiceRelation(relationId?: number) {
  const relation = serviceRelationOptions.value.find(item => item.customerServiceRelationId === relationId);
  if (!relation) return;
  form.customerId = relation.customerId;
  if (!form.serviceStoreId) form.serviceStoreId = relation.serviceStoreId;
}

function selectServiceStore() {
  form.receptionistEmployeeId = undefined;
  form.temporaryStewardEmployeeId = undefined;
  form.externalReceptionistUserId = undefined;
  form.externalDepartmentId = undefined;
}

function selectReceptionist(employeeId?: number) {
  const employee = employees.value.find(item => item.aestheticEmployeeId === employeeId);
  form.externalReceptionistUserId = employee?.platformUserId;
  const resource = staffOptions.value.find(item => item.externalUserId === employee?.platformUserId);
  form.externalDepartmentId = resource?.departmentId;
}

function openCreate() {
  editing.value = null;
  Object.assign(form, {receptionNo: '', customerId: undefined, customerServiceRelationId: 0, customerOwnershipId: undefined, ownershipStoreId: undefined, serviceStoreId: undefined, appointmentId: undefined, externalReceptionistUserId: undefined, externalDepartmentId: undefined, receptionistEmployeeId: undefined, temporaryStewardEmployeeId: undefined, arrivedAt: defaultDateTime(), completedAt: undefined, status: 'WAITING', notes: ''});
  serviceRelationOptions.value = [];
  appointmentOptions.value = [];
  drawerOpen.value = true;
}

function openEdit(row: unknown) {
  const reception = row as VisitReception;
  editing.value = reception;
  Object.assign(form, {...toInput(reception), arrivedAt: pickerDateTime(reception.arrivedAt), completedAt: pickerDateTime(reception.completedAt)});
  drawerOpen.value = true;
  void loadCustomerDependencies(reception.customerId, true);
}

async function submitReception() {
  const {customerId, customerServiceRelationId, customerOwnershipId, ownershipStoreId, serviceStoreId, receptionistEmployeeId} = form;
  if (!form.receptionNo.trim() || !customerId || !customerOwnershipId || !ownershipStoreId || !serviceStoreId || !receptionistEmployeeId || !form.arrivedAt || (form.status === 'COMPLETED' && !form.completedAt)) {
    ElMessage.warning('请填写接待编号、客户归属、本次服务门店、接待人和到店时间；完成时必须填写完成时间');
    return;
  }
  if (!editing.value) {
    const appointment = form.appointmentId ? appointmentOptions.value.find(item => item.appointmentId === form.appointmentId) : undefined;
    const ownership = ownershipOptions.value.find(item => item.customerOwnershipId === customerOwnershipId);
    if (!ownership || ownership.customerId !== customerId || ownership.aestheticStoreId !== ownershipStoreId || ownership.status !== 'ACTIVE') {
      ElMessage.warning('请选择当前客户有效的归属门店');
      return;
    }
    const localReceptionist = employees.value.find(item => item.aestheticEmployeeId === receptionistEmployeeId && item.status === 'ACTIVE' && item.aestheticStoreId === serviceStoreId);
    if (!localReceptionist) {
      ElMessage.warning('请选择本次服务门店的在岗接待员工');
      return;
    }
    if (form.appointmentId && (!appointment || appointment.customerId !== customerId)) {
      ElMessage.warning('请选择当前客户可到店的预约');
      return;
    }
  }
  isSubmitting.value = true;
  try {
    const input: VisitReceptionInput = {...form, customerId, customerServiceRelationId: customerServiceRelationId || 0, customerOwnershipId, ownershipStoreId, serviceStoreId, externalReceptionistUserId: form.externalReceptionistUserId || 0, receptionistEmployeeId, receptionNo: form.receptionNo.trim(), arrivedAt: apiDateTime(form.arrivedAt)!, completedAt: form.status === 'COMPLETED' ? apiDateTime(form.completedAt) : undefined, notes: form.notes?.trim()};
    await saveVisitReception(apiContext.value, input, editing.value || undefined);
    ElMessage.success(editing.value ? '接待记录已更新' : '到店接待已登记');
    drawerOpen.value = false;
    await loadReceptions();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '接待记录保存失败');
  } finally {
    isSubmitting.value = false;
  }
}

function nextReceptionStatus(row: unknown) {
  const reception = row as VisitReception;
  return nextStatus[reception.status as keyof typeof nextStatus];
}

async function advanceReception(value: unknown) {
  const row = value as VisitReception;
  const target = nextStatus[row.status as keyof typeof nextStatus];
  if (!target) return;
  transitioningId.value = row.visitReceptionId;
  try {
    await saveVisitReception(apiContext.value, {...toInput(row), status: target, completedAt: target === 'COMPLETED' ? new Date().toISOString() : undefined}, row);
    ElMessage.success(`接待状态已更新为${statusLabels[target]}`);
    await loadReceptions();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '接待状态更新失败');
  } finally {
    transitioningId.value = 0;
  }
}

function search() {
  pageNum.value = 1;
  void loadReceptions();
}

onMounted(() => {
  void loadReceptions();
  void loadSelectorOptions();
});
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="到店接待" description="客户归属门店与本次服务门店分开记录，支持跨门店服务和本次临时接待管家。" :meta="`${total} 条接待`">
      <template #actions><ElButton :icon="Refresh" circle title="刷新接待" @click="loadReceptions" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">登记到店</ElButton></template>
    </PageHeader>
    <section class="filter-bar"><ElInput v-model="keyword" clearable placeholder="接待编号或客户 ID" :prefix-icon="Search" @keyup.enter="search" /><ElSelect v-model="status" clearable placeholder="接待状态"><ElOption v-for="(label, value) in statusLabels" :key="value" :label="label" :value="value" /></ElSelect><div class="filter-actions"><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无到店接待" empty-description="客户签到后登记本次服务门店和接待管家。" @retry="loadReceptions">
      <section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="visitReceptionId" stripe>
        <ElTableColumn prop="receptionNo" label="接待编号" min-width="140" /><ElTableColumn label="客户" min-width="150"><template #default="scope">{{ customerLabel(scope.row.customerId) }}</template></ElTableColumn>
        <ElTableColumn label="归属 / 本次门店" min-width="220"><template #default="scope">{{ ownershipStoreLabel(scope.row.customerServiceRelationId, scope.row.ownershipStoreId) }}<small class="cell-secondary">本次：{{ storeLabel(scope.row.serviceStoreId) }}</small></template></ElTableColumn><ElTableColumn label="接待 / 临时管家" min-width="200"><template #default="scope">{{ employeeLabel(scope.row.receptionistEmployeeId) }}<small class="cell-secondary">临时管家：{{ employeeLabel(scope.row.temporaryStewardEmployeeId) }}</small></template></ElTableColumn>
        <ElTableColumn label="到店时间" min-width="170"><template #default="scope">{{ pickerDateTime(scope.row.arrivedAt) }}</template></ElTableColumn><ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'COMPLETED' ? 'success' : scope.row.status === 'CANCELLED' ? 'info' : 'warning'">{{ statusLabels[scope.row.status] || scope.row.status }}</ElTag></template></ElTableColumn>
        <ElTableColumn v-if="permissions?.update" label="操作" min-width="180" fixed="right"><template #default="scope"><ElButton link :icon="EditPen" @click="openEdit(scope.row)">编辑</ElButton><ElButton v-if="nextReceptionStatus(scope.row)" link type="primary" :icon="Check" :loading="transitioningId === scope.row.visitReceptionId" @click="advanceReception(scope.row)">{{ statusLabels[nextReceptionStatus(scope.row)!] }}</ElButton></template></ElTableColumn>
      </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadReceptions" /></footer></section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="editing ? '编辑接待记录' : '登记客户到店'" width="620px">
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="接待编号" required><ElInput v-model="form.receptionNo" :disabled="Boolean(editing)" maxlength="64" /></ElFormItem><ElFormItem label="客户" required><ElSelect v-model="form.customerId" filterable :loading="selectorLoading" :disabled="Boolean(editing)" placeholder="选择到店客户" @change="selectCustomer"><ElOption v-for="customer in customers" :key="customer.customerId" :label="`${customer.fullName} · ${customer.customerNo} · ${customer.mobile || '未登记手机'}`" :value="customer.customerId" :disabled="customer.status !== 'ACTIVE'" /></ElSelect></ElFormItem>
        <ElFormItem label="客户归属" required class="form-span"><ElSelect v-model="form.customerOwnershipId" filterable :loading="selectorLoading" :disabled="Boolean(editing) || !form.customerId" placeholder="选择当前有效的长期归属" @change="selectOwnership"><ElOption v-for="ownership in ownershipOptions" :key="ownership.customerOwnershipId" :label="`${storeLabel(ownership.aestheticStoreId)} · ${ownership.ownershipType}`" :value="ownership.customerOwnershipId" :disabled="ownership.status !== 'ACTIVE' && !editing" /></ElSelect></ElFormItem>
        <ElFormItem label="客户归属门店"><ElInput :model-value="selectedOwnership ? storeLabel(selectedOwnership.aestheticStoreId) : (form.ownershipStoreId ? storeLabel(form.ownershipStoreId) : '选择客户归属后显示')" disabled /></ElFormItem><ElFormItem label="本次服务门店" required><ElSelect v-model="form.serviceStoreId" filterable :disabled="Boolean(editing)" placeholder="可与归属门店不同" @change="selectServiceStore"><ElOption v-for="store in stores" :key="store.aestheticStoreId" :label="`${store.storeName} · ${store.storeCode}`" :value="store.aestheticStoreId" :disabled="store.status !== 'ACTIVE'" /></ElSelect></ElFormItem>
        <ElFormItem label="关联预约"><ElSelect v-model="form.appointmentId" clearable filterable :loading="selectorLoading" :disabled="Boolean(editing) || !form.customerId" placeholder="可选；选择已确认或已到店预约"><ElOption v-for="appointment in appointmentOptions" :key="appointment.appointmentId" :label="appointmentLabel(appointment)" :value="appointment.appointmentId" /></ElSelect></ElFormItem><ElFormItem label="接待员工" required><ElSelect v-model="form.receptionistEmployeeId" filterable :loading="selectorLoading" :disabled="Boolean(editing) || !form.serviceStoreId" placeholder="选择本次门店在职员工" @change="selectReceptionist"><ElOption v-for="employee in employeeOptions" :key="employee.aestheticEmployeeId" :label="`${employee.employeeName} · ${employee.employeeNo}`" :value="employee.aestheticEmployeeId" /></ElSelect></ElFormItem>
        <ElFormItem label="临时接待管家"><ElSelect v-model="form.temporaryStewardEmployeeId" clearable filterable :loading="selectorLoading" :disabled="!form.serviceStoreId" placeholder="专属管家不在岗时可临时指定"><ElOption v-for="employee in stewardOptions" :key="employee.aestheticEmployeeId" :label="`${employee.employeeName} · ${employee.employeeNo}`" :value="employee.aestheticEmployeeId" /></ElSelect></ElFormItem><ElFormItem label="接待部门"><ElInput :model-value="form.externalDepartmentId ? `平台部门 #${form.externalDepartmentId}` : '由接待员工映射'" disabled /></ElFormItem>
        <ElFormItem label="状态"><ElSelect v-model="form.status"><ElOption v-for="value in receptionStatusOptions" :key="value" :label="statusLabels[value]" :value="value" /></ElSelect></ElFormItem>
        <ElFormItem label="到店时间" required><ElDatePicker v-model="form.arrivedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem v-if="form.status === 'COMPLETED'" label="完成时间" required><ElDatePicker v-model="form.completedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem>
        <ElFormItem label="接待备注" class="form-span"><ElInput v-model="form.notes" type="textarea" :rows="3" maxlength="1000" show-word-limit /></ElFormItem>
      </div><p v-if="selectorError" class="form-hint">候选数据加载失败：{{ selectorError }}</p><p v-else-if="form.customerId && !selectorLoading && !ownershipOptions.length" class="form-hint">该客户暂无有效归属，请先在“客户归属与服务团队”中建立长期归属。</p></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitReception">保存接待</ElButton></template>
    </EmisDrawer>
  </section>
</template>
