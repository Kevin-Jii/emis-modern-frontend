<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTabs, ElTabPane, ElTag} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {
  listCustomerOwnerships, listCustomerServiceRelations, saveCustomerOwnership, saveCustomerServiceRelation,
  type CustomerOwnership, type CustomerOwnershipInput, type CustomerServiceRelation, type CustomerServiceRelationInput
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime} from '../business-date';

type RelationTab = 'OWNERSHIP' | 'SERVICE';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const activeTab = ref<RelationTab>('OWNERSHIP');
const ownerships = ref<CustomerOwnership[]>([]);
const serviceRelations = ref<CustomerServiceRelation[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const status = ref('ACTIVE');
const drawerOpen = ref(false);
const editingOwnership = ref<CustomerOwnership | null>(null);
const editingService = ref<CustomerServiceRelation | null>(null);
const ownershipForm = reactive<CustomerOwnershipInput>({customerId: 0, aestheticStoreId: 0, ownershipType: 'PRIMARY', effectiveAt: '', effectiveUntil: undefined, status: 'ACTIVE'});
const serviceForm = reactive<CustomerServiceRelationInput>({customerId: 0, customerOwnershipId: undefined, ownershipStoreId: undefined, serviceStoreId: 0, businessType: 'STEWARD', businessId: '', externalServedByUserId: undefined, servedAt: '', endedAt: undefined, status: 'ACTIVE'});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();

function defaultDateTime() {
  return `${shanghaiBusinessDate()} 09:00:00`;
}

function pickerDateTime(value?: string) {
  return value ? value.replace('T', ' ').slice(0, 19) : undefined;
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

function openCreate() {
  editingOwnership.value = null;
  editingService.value = null;
  if (activeTab.value === 'OWNERSHIP') Object.assign(ownershipForm, {customerId: 0, aestheticStoreId: 0, ownershipType: 'PRIMARY', effectiveAt: defaultDateTime(), effectiveUntil: undefined, status: 'ACTIVE'});
  else Object.assign(serviceForm, {customerId: 0, customerOwnershipId: undefined, ownershipStoreId: undefined, serviceStoreId: 0, businessType: 'STEWARD', businessId: '', externalServedByUserId: undefined, servedAt: defaultDateTime(), endedAt: undefined, status: 'ACTIVE'});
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
}

async function submitRelation() {
  isSubmitting.value = true;
  try {
    if (activeTab.value === 'OWNERSHIP') {
      if (!ownershipForm.customerId || !ownershipForm.aestheticStoreId || !ownershipForm.effectiveAt || (ownershipForm.status === 'ENDED' && !ownershipForm.effectiveUntil)) throw new Error('请填写客户、归属门店、生效时间；结束归属时必须填写结束时间');
      await saveCustomerOwnership(apiContext.value, {...ownershipForm, effectiveAt: apiDateTime(ownershipForm.effectiveAt)!, effectiveUntil: apiDateTime(ownershipForm.effectiveUntil)}, editingOwnership.value || undefined);
    } else {
      const ownershipPairComplete = Boolean(serviceForm.customerOwnershipId) === Boolean(serviceForm.ownershipStoreId);
      if (!serviceForm.customerId || !serviceForm.serviceStoreId || !serviceForm.businessType || !serviceForm.servedAt || !ownershipPairComplete || (serviceForm.status === 'ENDED' && !serviceForm.endedAt)) throw new Error('请完整填写客户、服务门店、关系类型和时间；归属关系 ID 与归属门店必须同时填写');
      await saveCustomerServiceRelation(apiContext.value, {...serviceForm, servedAt: apiDateTime(serviceForm.servedAt)!, endedAt: apiDateTime(serviceForm.endedAt)}, editingService.value || undefined);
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
onMounted(loadRelations);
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
          <ElTableColumn label="客户" min-width="110"><template #default="scope">客户 #{{ scope.row.customerId }}</template></ElTableColumn><ElTableColumn label="归属门店" min-width="120"><template #default="scope">门店 #{{ scope.row.aestheticStoreId }}</template></ElTableColumn>
          <ElTableColumn prop="ownershipType" label="归属类型" min-width="110" /><ElTableColumn prop="effectiveAt" label="生效时间" min-width="170" /><ElTableColumn prop="effectiveUntil" label="结束时间" min-width="170" />
          <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '有效' : '已结束' }}</ElTag></template></ElTableColumn>
          <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openOwnershipEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
        </ElTable></div>
        <div v-else class="table-scroll"><ElTable :data="serviceRelations" row-key="customerServiceRelationId" stripe>
          <ElTableColumn label="客户" min-width="110"><template #default="scope">客户 #{{ scope.row.customerId }}</template></ElTableColumn><ElTableColumn label="归属 / 服务门店" min-width="180"><template #default="scope">#{{ scope.row.ownershipStoreId || '—' }} / #{{ scope.row.serviceStoreId }}</template></ElTableColumn>
          <ElTableColumn prop="businessType" label="服务关系" min-width="120" /><ElTableColumn label="服务员工" min-width="110"><template #default="scope">#{{ scope.row.externalServedByUserId || '—' }}</template></ElTableColumn><ElTableColumn prop="servedAt" label="开始时间" min-width="170" />
          <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '服务中' : '已结束' }}</ElTag></template></ElTableColumn>
          <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openServiceEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
        </ElTable></div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadRelations" /></footer>
      </section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="activeTab === 'OWNERSHIP' ? (editingOwnership ? '编辑客户归属' : '新增客户归属') : (editingService ? '编辑服务关系' : '新增服务关系')" width="620px">
      <ElForm v-if="activeTab === 'OWNERSHIP'" label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="客户 ID" required><ElInputNumber v-model="ownershipForm.customerId" :disabled="Boolean(editingOwnership)" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="归属门店 ID" required><ElInputNumber v-model="ownershipForm.aestheticStoreId" :disabled="Boolean(editingOwnership)" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="归属类型" required><ElSelect v-model="ownershipForm.ownershipType"><ElOption label="主归属" value="PRIMARY" /><ElOption label="批量转移" value="TRANSFERRED" /><ElOption label="历史导入" value="OPENING" /></ElSelect></ElFormItem><ElFormItem label="状态"><ElSelect v-model="ownershipForm.status"><ElOption label="有效" value="ACTIVE" /><ElOption label="已结束" value="ENDED" /></ElSelect></ElFormItem>
        <ElFormItem label="生效时间" required><ElDatePicker v-model="ownershipForm.effectiveAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="结束时间"><ElDatePicker v-model="ownershipForm.effectiveUntil" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" clearable /></ElFormItem>
      </div></ElForm>
      <ElForm v-else label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="客户 ID" required><ElInputNumber v-model="serviceForm.customerId" :disabled="Boolean(editingService)" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="本次服务门店 ID" required><ElInputNumber v-model="serviceForm.serviceStoreId" :disabled="Boolean(editingService)" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="客户归属关系 ID"><ElInputNumber v-model="serviceForm.customerOwnershipId" :disabled="Boolean(editingService)" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="归属门店快照 ID"><ElInputNumber v-model="serviceForm.ownershipStoreId" :disabled="Boolean(editingService)" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="服务关系" required><ElSelect v-model="serviceForm.businessType"><ElOption label="专属管家" value="STEWARD" /><ElOption label="咨询师" value="CONSULTATION" /><ElOption label="医疗团队" value="MEDICAL" /><ElOption label="护理团队" value="NURSING" /><ElOption label="临时接待" value="VISIT" /></ElSelect></ElFormItem><ElFormItem label="服务员工用户 ID"><ElInputNumber v-model="serviceForm.externalServedByUserId" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="业务标识"><ElInput v-model="serviceForm.businessId" maxlength="100" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="serviceForm.status"><ElOption label="服务中" value="ACTIVE" /><ElOption label="已结束" value="ENDED" /></ElSelect></ElFormItem>
        <ElFormItem label="开始时间" required><ElDatePicker v-model="serviceForm.servedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="结束时间"><ElDatePicker v-model="serviceForm.endedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" clearable /></ElFormItem>
      </div></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitRelation">保存关系</ElButton></template>
    </EmisDrawer>
  </section>
</template>
