<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElPagination, ElSelect, ElSwitch, ElTable, ElTableColumn, ElTabs, ElTabPane, ElTag} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {listAllCustomers, type AestheticApiContext, type AestheticCustomer, type AestheticPermissions} from '../api/aesthetic-api';
import {
  listAllCustomerOwnerships, listAllEmployees, listAllStores, listCustomerOwnerships, listCustomerServiceAssignments,
  saveCustomerOwnership, saveCustomerServiceAssignment, transferCustomerOwnership, type AestheticEmployee, type AestheticStore,
  type CustomerOwnership, type CustomerOwnershipInput, type CustomerServiceAssignment, type CustomerServiceAssignmentInput
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime, shanghaiLocalDateTime} from '../business-date';

type RelationTab = 'OWNERSHIP' | 'ASSIGNMENT';
type OwnershipDraft = Omit<CustomerOwnershipInput, 'customerId' | 'aestheticStoreId'> & {customerId?: number; aestheticStoreId?: number};
type AssignmentDraft = Omit<CustomerServiceAssignmentInput, 'customerId' | 'customerOwnershipId' | 'ownershipStoreId' | 'aestheticEmployeeId'> & {customerId?: number; customerOwnershipId?: number; ownershipStoreId?: number; aestheticEmployeeId?: number};
const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const activeTab = ref<RelationTab>('OWNERSHIP');
const ownerships = ref<CustomerOwnership[]>([]);
const assignments = ref<CustomerServiceAssignment[]>([]);
const customers = ref<AestheticCustomer[]>([]);
const stores = ref<AestheticStore[]>([]);
const employees = ref<AestheticEmployee[]>([]);
const ownershipOptions = ref<CustomerOwnership[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const keyword = ref('');
const status = ref('ACTIVE');
const permissions = ref<AestheticPermissions | null>(null);
const drawerOpen = ref(false);
const transferDrawerOpen = ref(false);
const editingOwnership = ref<CustomerOwnership | null>(null);
const editingAssignment = ref<CustomerServiceAssignment | null>(null);
const transferringOwnership = ref<CustomerOwnership | null>(null);
const selectorLoading = ref(false);
const selectorError = ref('');
const ownershipForm = reactive<OwnershipDraft>({customerId: undefined, aestheticStoreId: undefined, ownershipType: 'PRIMARY', effectiveAt: '', effectiveUntil: undefined, status: 'ACTIVE'});
const assignmentForm = reactive<AssignmentDraft>({customerId: undefined, customerOwnershipId: undefined, ownershipStoreId: undefined, aestheticEmployeeId: undefined, serviceRole: 'STEWARD', isPrimary: true, effectiveAt: '', effectiveUntil: undefined, status: 'ACTIVE'});
const transferForm = reactive({targetAestheticStoreId: undefined as number | undefined, effectiveAt: '', reason: ''});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const roleLabels: Record<CustomerServiceAssignment['serviceRole'], string> = {STEWARD: '专属管家', CONSULTANT: '咨询师', DOCTOR: '医生', NURSE: '护士', THERAPIST: '治疗师'};
const compatibleEmployees = computed(() => employees.value.filter(item => item.status === 'ACTIVE' && item.aestheticStoreId === assignmentForm.ownershipStoreId && item.positionType === assignmentForm.serviceRole));

function customerLabel(id: number) { const item = customers.value.find(customer => customer.customerId === id); return item ? `${item.fullName} · ${item.customerNo}` : `客户 #${id}`; }
function storeLabel(id?: number) { return id ? stores.value.find(item => item.aestheticStoreId === id)?.storeName || `门店 #${id}` : '无归属门店'; }
function employeeLabel(id: number) { const item = employees.value.find(employee => employee.aestheticEmployeeId === id); return item ? `${item.employeeName} · ${item.employeeNo}` : `员工 #${id}`; }
function ownershipLabel(item: CustomerOwnership) { return `${storeLabel(item.aestheticStoreId)} · ${item.ownershipType === 'PRIMARY' ? '主归属' : item.ownershipType === 'TRANSFERRED' ? '转移归属' : '历史归属'}`; }
function pickerDateTime(value?: string) { return shanghaiLocalDateTime(value) || undefined; }
function apiDateTime(value?: string) { return value ? shanghaiDateTime(value) : undefined; }
function defaultDateTime() { return `${shanghaiBusinessDate()} 09:00:00`; }

async function loadRows() {
  begin();
  try {
    const query = {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value};
    const result = activeTab.value === 'OWNERSHIP' ? await listCustomerOwnerships(apiContext.value, query) : await listCustomerServiceAssignments(apiContext.value, query);
    if (activeTab.value === 'OWNERSHIP') ownerships.value = result.items as CustomerOwnership[];
    else assignments.value = result.items as CustomerServiceAssignment[];
    total.value = result.total; permissions.value = result.permissions;
  } catch (error) { ownerships.value = []; assignments.value = []; total.value = 0; fail(error, '客户关系加载失败'); }
  finally { finish(); }
}

async function loadSelectors() {
  selectorLoading.value = true; selectorError.value = '';
  try {
    const [customerPage, storePage, employeePage] = await Promise.all([listAllCustomers(apiContext.value), listAllStores(apiContext.value), listAllEmployees(apiContext.value)]);
    customers.value = customerPage.items; stores.value = storePage.items; employees.value = employeePage.items;
  } catch (error) { selectorError.value = error instanceof Error ? error.message : '客户、门店或员工候选加载失败'; }
  finally { selectorLoading.value = false; }
}

async function selectAssignmentCustomer(customerId?: number, selectedOwnershipId?: number) {
  assignmentForm.customerOwnershipId = selectedOwnershipId;
  assignmentForm.ownershipStoreId = undefined;
  assignmentForm.aestheticEmployeeId = undefined;
  ownershipOptions.value = [];
  if (!customerId) return;
  selectorLoading.value = true;
  try {
    const page = await listAllCustomerOwnerships(apiContext.value, {customerId});
    ownershipOptions.value = page.items;
    if (selectedOwnershipId) selectAssignmentOwnership(selectedOwnershipId);
  } catch (error) { selectorError.value = error instanceof Error ? error.message : '客户归属加载失败'; }
  finally { selectorLoading.value = false; }
}

function selectAssignmentOwnership(id?: number) {
  const ownership = ownershipOptions.value.find(item => item.customerOwnershipId === id);
  assignmentForm.ownershipStoreId = ownership?.aestheticStoreId;
  assignmentForm.aestheticEmployeeId = undefined;
}
function selectRole() { assignmentForm.aestheticEmployeeId = undefined; }
function openCreate() {
  editingOwnership.value = null; editingAssignment.value = null;
  if (activeTab.value === 'OWNERSHIP') Object.assign(ownershipForm, {customerId: undefined, aestheticStoreId: undefined, ownershipType: 'PRIMARY', effectiveAt: defaultDateTime(), effectiveUntil: undefined, status: 'ACTIVE'});
  else { Object.assign(assignmentForm, {customerId: undefined, customerOwnershipId: undefined, ownershipStoreId: undefined, aestheticEmployeeId: undefined, serviceRole: 'STEWARD', isPrimary: true, effectiveAt: defaultDateTime(), effectiveUntil: undefined, status: 'ACTIVE'}); ownershipOptions.value = []; }
  drawerOpen.value = true;
}
function openOwnershipEdit(value: unknown) { const row = value as CustomerOwnership; editingOwnership.value = row; Object.assign(ownershipForm, {...row, effectiveAt: pickerDateTime(row.effectiveAt), effectiveUntil: pickerDateTime(row.effectiveUntil)}); drawerOpen.value = true; }
function openAssignmentEdit(value: unknown) { const row = value as CustomerServiceAssignment; editingAssignment.value = row; Object.assign(assignmentForm, {...row, effectiveAt: pickerDateTime(row.effectiveAt), effectiveUntil: pickerDateTime(row.effectiveUntil)}); drawerOpen.value = true; void selectAssignmentCustomer(row.customerId, row.customerOwnershipId); }
function openOwnershipTransfer(value: unknown) { const row = value as CustomerOwnership; transferringOwnership.value = row; Object.assign(transferForm, {targetAestheticStoreId: undefined, effectiveAt: defaultDateTime(), reason: ''}); transferDrawerOpen.value = true; }

async function submitOwnershipTransfer() {
  if (!transferringOwnership.value || !transferForm.targetAestheticStoreId || transferForm.targetAestheticStoreId === transferringOwnership.value.aestheticStoreId || !transferForm.effectiveAt || !transferForm.reason.trim()) { ElMessage.warning('请选择不同的目标门店，并填写生效时间和转移原因'); return; }
  isSubmitting.value = true;
  try {
    await transferCustomerOwnership(apiContext.value, transferringOwnership.value, {targetAestheticStoreId: transferForm.targetAestheticStoreId, effectiveAt: apiDateTime(transferForm.effectiveAt)!, reason: transferForm.reason.trim()});
    ElMessage.success('客户归属已原子转移'); transferDrawerOpen.value = false; await loadRows();
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '客户归属转移失败'); }
  finally { isSubmitting.value = false; }
}

async function submit() {
  isSubmitting.value = true;
  try {
    if (activeTab.value === 'OWNERSHIP') {
      const {customerId, aestheticStoreId} = ownershipForm;
      if (!customerId || !aestheticStoreId || !ownershipForm.effectiveAt || (ownershipForm.status === 'ENDED' && !ownershipForm.effectiveUntil)) throw new Error('请完整填写客户、归属门店和生效时间；结束归属时必须填写结束时间');
      await saveCustomerOwnership(apiContext.value, {...ownershipForm, customerId, aestheticStoreId, effectiveAt: apiDateTime(ownershipForm.effectiveAt)!, effectiveUntil: apiDateTime(ownershipForm.effectiveUntil)}, editingOwnership.value || undefined);
    } else {
      const {customerId, customerOwnershipId, ownershipStoreId, aestheticEmployeeId} = assignmentForm;
      if (!customerId || !customerOwnershipId || !ownershipStoreId || !aestheticEmployeeId || !assignmentForm.effectiveAt || (assignmentForm.status === 'ENDED' && !assignmentForm.effectiveUntil)) throw new Error('请完整填写客户归属、服务岗位、员工和生效时间；结束服务时必须填写结束时间');
      await saveCustomerServiceAssignment(apiContext.value, {...assignmentForm, customerId, customerOwnershipId, ownershipStoreId, aestheticEmployeeId, effectiveAt: apiDateTime(assignmentForm.effectiveAt)!, effectiveUntil: apiDateTime(assignmentForm.effectiveUntil)}, editingAssignment.value || undefined);
    }
    ElMessage.success(activeTab.value === 'OWNERSHIP' ? '客户归属已保存' : '客户服务团队已保存'); drawerOpen.value = false; await loadRows();
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '客户关系保存失败'); }
  finally { isSubmitting.value = false; }
}

function search() { pageNum.value = 1; void loadRows(); }
watch(activeTab, () => { keyword.value = ''; status.value = 'ACTIVE'; pageNum.value = 1; void loadRows(); });
onMounted(() => { void loadRows(); void loadSelectors(); });
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="客户归属与服务团队" description="客户长期归属门店独立维护；专属管家、咨询师、医生和护理团队按有效期建立服务关系。" :meta="`${total} 条关系`"><template #actions><ElButton :icon="Refresh" circle title="刷新客户关系" @click="loadRows" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">{{ activeTab === 'OWNERSHIP' ? '新增归属' : '新增服务成员' }}</ElButton></template></PageHeader>
    <ElTabs v-model="activeTab" class="resource-tabs"><ElTabPane label="客户归属" name="OWNERSHIP" /><ElTabPane label="专属管家与服务团队" name="ASSIGNMENT" /></ElTabs>
    <section class="filter-bar"><ElInput v-model="keyword" clearable placeholder="客户、门店、员工或业务角色" :prefix-icon="Search" @keyup.enter="search" /><ElSelect v-model="status" clearable placeholder="关系状态"><ElOption label="有效" value="ACTIVE" /><ElOption label="已结束" value="ENDED" /></ElSelect><div class="filter-actions"><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="total === 0" empty-title="暂无客户关系" empty-description="先建立客户归属，再配置专属管家和服务团队。" @retry="loadRows"><section class="workspace-section table-section">
      <div v-if="activeTab === 'OWNERSHIP'" class="table-scroll"><ElTable :data="ownerships" row-key="customerOwnershipId" stripe><ElTableColumn label="客户" min-width="170"><template #default="scope">{{ customerLabel(scope.row.customerId) }}</template></ElTableColumn><ElTableColumn label="归属门店" min-width="160"><template #default="scope">{{ storeLabel(scope.row.aestheticStoreId) }}</template></ElTableColumn><ElTableColumn prop="ownershipType" label="归属类型" min-width="110" /><ElTableColumn label="有效期" min-width="260"><template #default="scope">{{ pickerDateTime(scope.row.effectiveAt) }}<small class="cell-secondary">至 {{ pickerDateTime(scope.row.effectiveUntil) || '长期有效' }}</small></template></ElTableColumn><ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '有效' : '已结束' }}</ElTag></template></ElTableColumn><ElTableColumn v-if="permissions?.update" label="操作" width="150" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openOwnershipEdit(scope.row)">编辑</ElButton><ElButton v-if="scope.row.status === 'ACTIVE' && scope.row.ownershipType === 'PRIMARY'" link type="warning" @click="openOwnershipTransfer(scope.row)">转移门店</ElButton></template></ElTableColumn></ElTable></div>
      <div v-else class="table-scroll"><ElTable :data="assignments" row-key="customerServiceAssignmentId" stripe><ElTableColumn label="客户" min-width="170"><template #default="scope">{{ customerLabel(scope.row.customerId) }}</template></ElTableColumn><ElTableColumn label="归属门店" min-width="150"><template #default="scope">{{ storeLabel(scope.row.ownershipStoreId) }}</template></ElTableColumn><ElTableColumn label="服务岗位" min-width="130"><template #default="scope">{{ roleLabels[scope.row.serviceRole as CustomerServiceAssignment['serviceRole']] }}<small v-if="scope.row.isPrimary" class="cell-secondary">主要负责人</small></template></ElTableColumn><ElTableColumn label="服务员工" min-width="170"><template #default="scope">{{ employeeLabel(scope.row.aestheticEmployeeId) }}</template></ElTableColumn><ElTableColumn label="有效期" min-width="245"><template #default="scope">{{ pickerDateTime(scope.row.effectiveAt) }}<small class="cell-secondary">至 {{ pickerDateTime(scope.row.effectiveUntil) || '长期有效' }}</small></template></ElTableColumn><ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '服务中' : '已结束' }}</ElTag></template></ElTableColumn><ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openAssignmentEdit(scope.row)">编辑</ElButton></template></ElTableColumn></ElTable></div>
      <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadRows" /></footer>
    </section></RequestState>
    <EmisDrawer v-model="drawerOpen" :title="activeTab === 'OWNERSHIP' ? (editingOwnership ? '编辑客户归属' : '新增客户归属') : (editingAssignment ? '编辑服务成员' : '新增服务成员')" width="650px">
      <ElForm v-if="activeTab === 'OWNERSHIP'" label-position="top" class="drawer-form"><div class="form-grid"><ElFormItem label="客户" required><ElSelect v-model="ownershipForm.customerId" filterable :loading="selectorLoading" :disabled="Boolean(editingOwnership)"><ElOption v-for="item in customers" :key="item.customerId" :label="`${item.fullName} · ${item.customerNo} · ${item.mobile || '未登记手机'}`" :value="item.customerId" /></ElSelect></ElFormItem><ElFormItem label="归属门店" required><ElSelect v-model="ownershipForm.aestheticStoreId" filterable :loading="selectorLoading" :disabled="Boolean(editingOwnership)"><ElOption v-for="item in stores" :key="item.aestheticStoreId" :label="`${item.storeName} · ${item.storeCode}`" :value="item.aestheticStoreId" :disabled="item.status !== 'ACTIVE'" /></ElSelect></ElFormItem><ElFormItem label="归属类型"><ElSelect v-model="ownershipForm.ownershipType"><ElOption label="主归属" value="PRIMARY" /><ElOption label="批量转移" value="TRANSFERRED" /><ElOption label="历史导入" value="OPENING" /></ElSelect></ElFormItem><ElFormItem label="状态"><ElSelect v-model="ownershipForm.status"><ElOption label="有效" value="ACTIVE" /><ElOption label="已结束" value="ENDED" /></ElSelect></ElFormItem><ElFormItem label="生效时间" required><ElDatePicker v-model="ownershipForm.effectiveAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="结束时间"><ElDatePicker v-model="ownershipForm.effectiveUntil" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" clearable /></ElFormItem></div></ElForm>
      <ElForm v-else label-position="top" class="drawer-form"><div class="form-grid"><ElFormItem label="客户" required><ElSelect v-model="assignmentForm.customerId" filterable :loading="selectorLoading" :disabled="Boolean(editingAssignment)" @change="selectAssignmentCustomer"><ElOption v-for="item in customers" :key="item.customerId" :label="`${item.fullName} · ${item.customerNo}`" :value="item.customerId" /></ElSelect></ElFormItem><ElFormItem label="客户归属" required><ElSelect v-model="assignmentForm.customerOwnershipId" filterable :disabled="Boolean(editingAssignment) || !assignmentForm.customerId" @change="selectAssignmentOwnership"><ElOption v-for="item in ownershipOptions" :key="item.customerOwnershipId" :label="ownershipLabel(item)" :value="item.customerOwnershipId" :disabled="item.status !== 'ACTIVE' && !editingAssignment" /></ElSelect></ElFormItem><ElFormItem label="服务岗位" required><ElSelect v-model="assignmentForm.serviceRole" @change="selectRole"><ElOption v-for="(label, value) in roleLabels" :key="value" :label="label" :value="value" /></ElSelect></ElFormItem><ElFormItem label="服务员工" required><ElSelect v-model="assignmentForm.aestheticEmployeeId" filterable :disabled="!assignmentForm.ownershipStoreId"><ElOption v-for="item in compatibleEmployees" :key="item.aestheticEmployeeId" :label="`${item.employeeName} · ${item.employeeNo}`" :value="item.aestheticEmployeeId" /></ElSelect></ElFormItem><ElFormItem label="主要负责人"><ElSwitch v-model="assignmentForm.isPrimary" active-text="主服务关系" inactive-text="协作成员" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="assignmentForm.status"><ElOption label="服务中" value="ACTIVE" /><ElOption label="已结束" value="ENDED" /></ElSelect></ElFormItem><ElFormItem label="生效时间" required><ElDatePicker v-model="assignmentForm.effectiveAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="结束时间"><ElDatePicker v-model="assignmentForm.effectiveUntil" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" clearable /></ElFormItem></div><p v-if="assignmentForm.customerId && !ownershipOptions.length" class="form-hint">该客户暂无长期归属，请先在“客户归属”中建立归属关系。</p></ElForm>
      <p v-if="selectorError" class="form-hint">{{ selectorError }}</p><template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submit">保存关系</ElButton></template>
    </EmisDrawer>
    <EmisDrawer v-model="transferDrawerOpen" title="转移客户归属门店" width="520px"><section v-if="transferringOwnership" class="transfer-summary"><strong>{{ customerLabel(transferringOwnership.customerId) }}</strong><span>当前归属：{{ storeLabel(transferringOwnership.aestheticStoreId) }}</span></section><ElForm label-position="top" class="drawer-form"><div class="form-grid"><ElFormItem label="目标门店" required class="form-span"><ElSelect v-model="transferForm.targetAestheticStoreId" filterable><ElOption v-for="item in stores" :key="item.aestheticStoreId" :label="`${item.storeName} · ${item.storeCode}`" :value="item.aestheticStoreId" :disabled="item.status !== 'ACTIVE' || item.aestheticStoreId === transferringOwnership?.aestheticStoreId" /></ElSelect></ElFormItem><ElFormItem label="生效时间" required><ElDatePicker v-model="transferForm.effectiveAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="转移原因" required class="form-span"><ElInput v-model="transferForm.reason" type="textarea" :rows="3" maxlength="500" show-word-limit /></ElFormItem></div></ElForm><template #footer><ElButton @click="transferDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitOwnershipTransfer">确认转移</ElButton></template></EmisDrawer>
  </section>
</template>
