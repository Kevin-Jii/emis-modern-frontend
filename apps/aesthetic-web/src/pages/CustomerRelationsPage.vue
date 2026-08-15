<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTabs, ElTabPane, ElTag} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {listAllCustomers, type AestheticApiContext, type AestheticCustomer, type AestheticPermissions} from '../api/aesthetic-api';
import {
  listAllCustomerOwnerships, listAllResourceOptions, listAllStores, listCustomerOwnerships, listCustomerServiceRelations,
  saveCustomerOwnership, saveCustomerServiceRelation, type AestheticStore, type CustomerOwnership,
  type CustomerOwnershipInput, type CustomerServiceRelation, type CustomerServiceRelationInput, type ResourceOption
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime, shanghaiLocalDateTime} from '../business-date';

type RelationTab = 'OWNERSHIP' | 'SERVICE';
type StaffOption = ResourceOption & {externalUserId: number};
type CustomerOwnershipDraft = Omit<CustomerOwnershipInput, 'customerId' | 'aestheticStoreId'> & {
  customerId?: number;
  aestheticStoreId?: number;
};
type CustomerServiceRelationDraft = Omit<CustomerServiceRelationInput, 'customerId' | 'serviceStoreId'> & {
  customerId?: number;
  serviceStoreId?: number;
};

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const activeTab = ref<RelationTab>('OWNERSHIP');
const ownerships = ref<CustomerOwnership[]>([]);
const serviceRelations = ref<CustomerServiceRelation[]>([]);
const customers = ref<AestheticCustomer[]>([]);
const stores = ref<AestheticStore[]>([]);
const staffResources = ref<ResourceOption[]>([]);
const ownershipOptions = ref<CustomerOwnership[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const status = ref('ACTIVE');
const drawerOpen = ref(false);
const editingOwnership = ref<CustomerOwnership | null>(null);
const editingService = ref<CustomerServiceRelation | null>(null);
const selectorRequests = ref(0);
const selectorError = ref('');
let ownershipRequestSequence = 0;
const ownershipForm = reactive<CustomerOwnershipDraft>({customerId: undefined, aestheticStoreId: undefined, ownershipType: 'PRIMARY', effectiveAt: '', effectiveUntil: undefined, status: 'ACTIVE'});
const serviceForm = reactive<CustomerServiceRelationDraft>({customerId: undefined, customerOwnershipId: undefined, ownershipStoreId: undefined, serviceStoreId: undefined, businessType: 'STEWARD', businessId: '', externalServedByUserId: undefined, servedAt: '', endedAt: undefined, status: 'ACTIVE'});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const selectorLoading = computed(() => selectorRequests.value > 0);
const staffOptions = computed<StaffOption[]>(() => {
  const byUser = new Map<number, StaffOption>();
  for (const resource of staffResources.value) {
    if (resource.type !== 'STAFF' || !resource.externalUserId) continue;
    if (serviceForm.serviceStoreId && resource.aestheticStoreId && resource.aestheticStoreId !== serviceForm.serviceStoreId) continue;
    const previous = byUser.get(resource.externalUserId);
    if (!previous || (previous.status !== 'ACTIVE' && resource.status === 'ACTIVE')) byUser.set(resource.externalUserId, {...resource, externalUserId: resource.externalUserId});
  }
  return [...byUser.values()].sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
});

function customerLabel(customerId: number) {
  const customer = customers.value.find(item => item.customerId === customerId);
  return customer ? `${customer.fullName} · ${customer.customerNo}` : `客户 #${customerId}`;
}

function storeLabel(storeId?: number) {
  if (!storeId) return '无归属门店';
  const store = stores.value.find(item => item.aestheticStoreId === storeId);
  return store ? `${store.storeName} · ${store.storeCode}` : `门店 #${storeId}`;
}

function staffLabel(userId?: number) {
  if (!userId) return '未指定';
  const resource = staffResources.value.find(item => item.type === 'STAFF' && item.externalUserId === userId);
  return resource ? `${resource.name} · ${resource.resourceCode}` : `员工 #${userId}`;
}

function ownershipLabel(ownership: CustomerOwnership) {
  const type = ownership.ownershipType === 'PRIMARY' ? '主归属' : ownership.ownershipType === 'TRANSFERRED' ? '转移归属' : '历史归属';
  return `${storeLabel(ownership.aestheticStoreId)} · ${type}`;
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

async function loadRelations() {
  begin();
  try {
    const query = {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value};
    const result = activeTab.value === 'OWNERSHIP' ? await listCustomerOwnerships(apiContext.value, query) : await listCustomerServiceRelations(apiContext.value, query);
    if (activeTab.value === 'OWNERSHIP') ownerships.value = result.items as CustomerOwnership[];
    else serviceRelations.value = result.items as CustomerServiceRelation[];
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    ownerships.value = [];
    serviceRelations.value = [];
    total.value = 0;
    fail(error, '客户归属与服务关系加载失败');
  } finally {
    finish();
  }
}

async function loadSelectorOptions() {
  selectorRequests.value += 1;
  selectorError.value = '';
  try {
    const [customerPage, storePage, resourcePage] = await Promise.all([
      listAllCustomers(apiContext.value),
      listAllStores(apiContext.value),
      listAllResourceOptions(apiContext.value)
    ]);
    customers.value = customerPage.items;
    stores.value = storePage.items;
    staffResources.value = resourcePage.items;
  } catch (error) {
    customers.value = [];
    stores.value = [];
    staffResources.value = [];
    selectorError.value = error instanceof Error ? error.message : '客户、门店与员工候选加载失败';
  } finally {
    selectorRequests.value -= 1;
  }
}

async function loadOwnershipOptions(customerId: number, includeEnded = false) {
  const requestSequence = ++ownershipRequestSequence;
  ownershipOptions.value = [];
  if (!customerId) return;
  selectorRequests.value += 1;
  try {
    const result = await listAllCustomerOwnerships(apiContext.value, {
      customerId,
      status: includeEnded ? undefined : 'ACTIVE'
    });
    if (requestSequence === ownershipRequestSequence) ownershipOptions.value = result.items;
  } catch (error) {
    if (requestSequence === ownershipRequestSequence) selectorError.value = error instanceof Error ? error.message : '客户归属候选加载失败';
  } finally {
    selectorRequests.value -= 1;
  }
}

function selectServiceCustomer(customerId?: number) {
  serviceForm.customerOwnershipId = undefined;
  serviceForm.ownershipStoreId = undefined;
  serviceForm.externalServedByUserId = undefined;
  void loadOwnershipOptions(customerId || 0);
}

function selectOwnership(ownershipId?: number) {
  const ownership = ownershipOptions.value.find(item => item.customerOwnershipId === ownershipId);
  serviceForm.customerOwnershipId = ownership?.customerOwnershipId;
  serviceForm.ownershipStoreId = ownership?.aestheticStoreId;
}

function selectServiceStore() {
  if (!serviceForm.externalServedByUserId) return;
  const selected = staffOptions.value.some(item => item.externalUserId === serviceForm.externalServedByUserId && item.status === 'ACTIVE');
  if (!selected) serviceForm.externalServedByUserId = undefined;
}

function openCreate() {
  editingOwnership.value = null;
  editingService.value = null;
  if (activeTab.value === 'OWNERSHIP') Object.assign(ownershipForm, {customerId: undefined, aestheticStoreId: undefined, ownershipType: 'PRIMARY', effectiveAt: defaultDateTime(), effectiveUntil: undefined, status: 'ACTIVE'});
  else {
    Object.assign(serviceForm, {customerId: undefined, customerOwnershipId: undefined, ownershipStoreId: undefined, serviceStoreId: undefined, businessType: 'STEWARD', businessId: '', externalServedByUserId: undefined, servedAt: defaultDateTime(), endedAt: undefined, status: 'ACTIVE'});
    ownershipOptions.value = [];
  }
  drawerOpen.value = true;
}

function openOwnershipEdit(row: unknown) {
  const item = row as CustomerOwnership;
  editingOwnership.value = item;
  Object.assign(ownershipForm, {...item, effectiveAt: pickerDateTime(item.effectiveAt), effectiveUntil: pickerDateTime(item.effectiveUntil)});
  drawerOpen.value = true;
}

function openServiceEdit(row: unknown) {
  const item = row as CustomerServiceRelation;
  editingService.value = item;
  Object.assign(serviceForm, {...item, servedAt: pickerDateTime(item.servedAt), endedAt: pickerDateTime(item.endedAt)});
  drawerOpen.value = true;
  void loadOwnershipOptions(item.customerId, true);
}

async function submitRelation() {
  isSubmitting.value = true;
  try {
    if (activeTab.value === 'OWNERSHIP') {
      const {customerId, aestheticStoreId} = ownershipForm;
      if (!customerId || !aestheticStoreId || !ownershipForm.effectiveAt || (ownershipForm.status === 'ENDED' && !ownershipForm.effectiveUntil)) throw new Error('请填写客户、归属门店、生效时间；结束归属时必须填写结束时间');
      const input: CustomerOwnershipInput = {...ownershipForm, customerId, aestheticStoreId, effectiveAt: apiDateTime(ownershipForm.effectiveAt)!, effectiveUntil: apiDateTime(ownershipForm.effectiveUntil)};
      await saveCustomerOwnership(apiContext.value, input, editingOwnership.value || undefined);
    } else {
      const {customerId, serviceStoreId} = serviceForm;
      const ownershipPairComplete = Boolean(serviceForm.customerOwnershipId) === Boolean(serviceForm.ownershipStoreId);
      if (!customerId || !serviceStoreId || !serviceForm.businessType || !serviceForm.servedAt || !ownershipPairComplete || (serviceForm.status === 'ENDED' && !serviceForm.endedAt)) throw new Error('请完整填写客户、服务门店、关系类型和时间；客户长期归属与归属门店快照必须一致');
      const input: CustomerServiceRelationInput = {...serviceForm, customerId, serviceStoreId, servedAt: apiDateTime(serviceForm.servedAt)!, endedAt: apiDateTime(serviceForm.endedAt)};
      await saveCustomerServiceRelation(apiContext.value, input, editingService.value || undefined);
    }
    ElMessage.success(activeTab.value === 'OWNERSHIP' ? '客户归属已保存' : '客户服务关系已保存');
    drawerOpen.value = false;
    await loadRelations();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '客户关系保存失败');
  } finally {
    isSubmitting.value = false;
  }
}

function search() {
  pageNum.value = 1;
  void loadRelations();
}

watch(activeTab, () => {
  status.value = 'ACTIVE';
  keyword.value = '';
  pageNum.value = 1;
  void loadRelations();
});
onMounted(() => {
  void loadRelations();
  void loadSelectorOptions();
});
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="客户归属与服务关系" description="长期归属和本次服务分别建模，支持跨门店消费、专属管家及临时接待。" :meta="`${total} 条关系`">
      <template #actions><ElButton :icon="Refresh" circle title="刷新客户关系" @click="loadRelations" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">{{ activeTab === 'OWNERSHIP' ? '新增归属' : '新增服务关系' }}</ElButton></template>
    </PageHeader>
    <ElTabs v-model="activeTab" class="resource-tabs"><ElTabPane label="客户归属" name="OWNERSHIP" /><ElTabPane label="服务管家与团队" name="SERVICE" /></ElTabs>
    <section class="filter-bar"><ElInput v-model="keyword" clearable placeholder="客户、门店或业务标识" :prefix-icon="Search" @keyup.enter="search" /><ElSelect v-model="status" clearable placeholder="关系状态"><ElOption label="有效" value="ACTIVE" /><ElOption label="已结束" value="ENDED" /></ElSelect><div class="filter-actions"><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="total === 0" empty-title="暂无客户关系" empty-description="新增归属或服务关系后会显示在这里。" @retry="loadRelations">
      <section class="workspace-section table-section">
        <div v-if="activeTab === 'OWNERSHIP'" class="table-scroll"><ElTable :data="ownerships" row-key="customerOwnershipId" stripe>
          <ElTableColumn label="客户" min-width="150"><template #default="scope">{{ customerLabel(scope.row.customerId) }}</template></ElTableColumn><ElTableColumn label="归属门店" min-width="150"><template #default="scope">{{ storeLabel(scope.row.aestheticStoreId) }}</template></ElTableColumn>
          <ElTableColumn prop="ownershipType" label="归属类型" min-width="110" /><ElTableColumn label="生效时间" min-width="170"><template #default="scope">{{ pickerDateTime(scope.row.effectiveAt) }}</template></ElTableColumn><ElTableColumn label="结束时间" min-width="170"><template #default="scope">{{ pickerDateTime(scope.row.effectiveUntil) || '—' }}</template></ElTableColumn>
          <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '有效' : '已结束' }}</ElTag></template></ElTableColumn>
          <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openOwnershipEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
        </ElTable></div>
        <div v-else class="table-scroll"><ElTable :data="serviceRelations" row-key="customerServiceRelationId" stripe>
          <ElTableColumn label="客户" min-width="150"><template #default="scope">{{ customerLabel(scope.row.customerId) }}</template></ElTableColumn><ElTableColumn label="归属 / 服务门店" min-width="220"><template #default="scope">{{ storeLabel(scope.row.ownershipStoreId) }} / {{ storeLabel(scope.row.serviceStoreId) }}</template></ElTableColumn>
          <ElTableColumn prop="businessType" label="服务关系" min-width="120" /><ElTableColumn label="服务员工" min-width="150"><template #default="scope">{{ staffLabel(scope.row.externalServedByUserId) }}</template></ElTableColumn><ElTableColumn label="开始时间" min-width="170"><template #default="scope">{{ pickerDateTime(scope.row.servedAt) }}</template></ElTableColumn>
          <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '服务中' : '已结束' }}</ElTag></template></ElTableColumn>
          <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openServiceEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
        </ElTable></div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadRelations" /></footer>
      </section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="activeTab === 'OWNERSHIP' ? (editingOwnership ? '编辑客户归属' : '新增客户归属') : (editingService ? '编辑服务关系' : '新增服务关系')" width="620px">
      <ElForm v-if="activeTab === 'OWNERSHIP'" label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="客户" required><ElSelect v-model="ownershipForm.customerId" filterable :loading="selectorLoading" :disabled="Boolean(editingOwnership)" placeholder="选择客户"><ElOption v-for="customer in customers" :key="customer.customerId" :label="`${customer.fullName} · ${customer.customerNo} · ${customer.mobile || '未登记手机'}`" :value="customer.customerId" :disabled="customer.status !== 'ACTIVE'" /></ElSelect></ElFormItem><ElFormItem label="归属门店" required><ElSelect v-model="ownershipForm.aestheticStoreId" filterable :loading="selectorLoading" :disabled="Boolean(editingOwnership)" placeholder="选择门店"><ElOption v-for="store in stores" :key="store.aestheticStoreId" :label="`${store.storeName} · ${store.storeCode}`" :value="store.aestheticStoreId" :disabled="store.status !== 'ACTIVE'" /></ElSelect></ElFormItem>
        <ElFormItem label="归属类型" required><ElSelect v-model="ownershipForm.ownershipType"><ElOption label="主归属" value="PRIMARY" /><ElOption label="批量转移" value="TRANSFERRED" /><ElOption label="历史导入" value="OPENING" /></ElSelect></ElFormItem><ElFormItem label="状态"><ElSelect v-model="ownershipForm.status"><ElOption label="有效" value="ACTIVE" /><ElOption label="已结束" value="ENDED" /></ElSelect></ElFormItem>
        <ElFormItem label="生效时间" required><ElDatePicker v-model="ownershipForm.effectiveAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="结束时间"><ElDatePicker v-model="ownershipForm.effectiveUntil" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" clearable /></ElFormItem>
      </div><p v-if="selectorError" class="form-hint">候选数据加载失败：{{ selectorError }}</p></ElForm>
      <ElForm v-else label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="客户" required><ElSelect v-model="serviceForm.customerId" filterable :loading="selectorLoading" :disabled="Boolean(editingService)" placeholder="选择客户" @change="selectServiceCustomer"><ElOption v-for="customer in customers" :key="customer.customerId" :label="`${customer.fullName} · ${customer.customerNo} · ${customer.mobile || '未登记手机'}`" :value="customer.customerId" :disabled="customer.status !== 'ACTIVE'" /></ElSelect></ElFormItem><ElFormItem label="本次服务门店" required><ElSelect v-model="serviceForm.serviceStoreId" filterable :loading="selectorLoading" :disabled="Boolean(editingService)" placeholder="选择服务门店" @change="selectServiceStore"><ElOption v-for="store in stores" :key="store.aestheticStoreId" :label="`${store.storeName} · ${store.storeCode}`" :value="store.aestheticStoreId" :disabled="store.status !== 'ACTIVE'" /></ElSelect></ElFormItem>
        <ElFormItem label="客户长期归属" class="form-span"><ElSelect v-model="serviceForm.customerOwnershipId" clearable filterable :loading="selectorLoading" :disabled="Boolean(editingService) || !serviceForm.customerId" placeholder="可选；选择后自动固化归属门店" @change="selectOwnership"><ElOption v-for="ownership in ownershipOptions" :key="ownership.customerOwnershipId" :label="ownershipLabel(ownership)" :value="ownership.customerOwnershipId" :disabled="ownership.status !== 'ACTIVE' && !editingService" /></ElSelect></ElFormItem>
        <ElFormItem label="服务关系" required><ElSelect v-model="serviceForm.businessType"><ElOption label="专属管家" value="STEWARD" /><ElOption label="咨询师" value="CONSULTATION" /><ElOption label="医疗团队" value="MEDICAL" /><ElOption label="护理团队" value="NURSING" /><ElOption label="临时接待" value="VISIT" /></ElSelect></ElFormItem><ElFormItem label="服务员工"><ElSelect v-model="serviceForm.externalServedByUserId" clearable filterable :loading="selectorLoading" :disabled="!serviceForm.serviceStoreId" placeholder="选择该门店员工"><ElOption v-for="staff in staffOptions" :key="staff.externalUserId" :label="`${staff.name} · ${staff.resourceCode}`" :value="staff.externalUserId" :disabled="staff.status !== 'ACTIVE'" /></ElSelect></ElFormItem>
        <ElFormItem label="业务标识"><ElInput v-model="serviceForm.businessId" maxlength="100" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="serviceForm.status"><ElOption label="服务中" value="ACTIVE" /><ElOption label="已结束" value="ENDED" /></ElSelect></ElFormItem>
        <ElFormItem label="开始时间" required><ElDatePicker v-model="serviceForm.servedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="结束时间"><ElDatePicker v-model="serviceForm.endedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" clearable /></ElFormItem>
      </div><p v-if="selectorError" class="form-hint">候选数据加载失败：{{ selectorError }}</p><p v-else-if="serviceForm.customerId && !ownershipOptions.length" class="form-hint">该客户暂无可关联的长期归属，本次服务关系仍可直接绑定服务门店。</p></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitRelation">保存关系</ElButton></template>
    </EmisDrawer>
  </section>
</template>
