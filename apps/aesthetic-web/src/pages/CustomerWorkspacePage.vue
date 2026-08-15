<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {
  ElButton, ElDatePicker, ElDescriptions, ElDescriptionsItem, ElForm, ElFormItem, ElInput, ElMessage,
  ElOption, ElPagination, ElSelect, ElTabPane, ElTabs, ElTable, ElTableColumn, ElTag, ElTimeline, ElTimelineItem
} from 'element-plus';
import {EditPen, Plus, Refresh, Search, View} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  createCustomer,
  listCustomers,
  type AestheticApiContext,
  type AestheticCustomer,
  type AestheticPermissions,
  type CustomerInput
} from '../api/aesthetic-api';
import {
  getCustomer360,
  updateCustomerDetail,
  type Customer360,
  type CustomerDetail,
  type CustomerDetailInput
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiLocalDateTime} from '../business-date';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<AestheticCustomer[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const createDrawerOpen = ref(false);
const detailDrawerOpen = ref(false);
const detailLoading = ref(false);
const detailEditing = ref(false);
const customer360 = ref<Customer360 | null>(null);
const activeDetailTab = ref('overview');
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const filters = reactive({keyword: '', source: '', status: 'ACTIVE'});
const createForm = reactive<CustomerInput>({customerNo: '', fullName: '', mobile: '', gender: '', birthDate: '', source: '', allergyNotes: '', status: 'ACTIVE'});
const editForm = reactive<CustomerDetailInput>({customerNo: '', mpiPatientId: '', fullName: '', preferredName: '', mobile: '', wechatId: '', gender: '', birthDate: '', source: '', allergyNotes: '', status: 'ACTIVE', version: 1});
const apiContext = computed<AestheticApiContext>(() => props);

function statusLabel(status: string) {
  return ({ACTIVE: '有效', INACTIVE: '停用', ARCHIVED: '归档', ENDED: '已结束', EXHAUSTED: '已用完', EXPIRED: '已过期', WAITING: '待接待', IN_SERVICE: '服务中', COMPLETED: '已完成', CANCELLED: '已取消'} as Record<string, string>)[status] || status;
}

function formatDateTime(value?: string) {
  return shanghaiLocalDateTime(value).slice(0, 16) || '—';
}

function birthDateValue(value?: string) {
  return value ? value.slice(0, 10) : '';
}

function assignEditForm(customer: CustomerDetail) {
  Object.assign(editForm, {
    customerNo: customer.customerNo,
    mpiPatientId: customer.mpiPatientId || '',
    fullName: customer.fullName,
    preferredName: customer.preferredName || '',
    mobile: customer.mobile || '',
    wechatId: customer.wechatId || '',
    gender: customer.gender || '',
    birthDate: birthDateValue(customer.birthDate),
    source: customer.source || '',
    allergyNotes: customer.allergyNotes || '',
    status: customer.status,
    version: customer.version
  });
}

async function loadCustomers() {
  begin();
  try {
    const result = await listCustomers(apiContext.value, {
      q: filters.keyword.trim() || undefined,
      source: filters.source || undefined,
      status: filters.status || undefined,
      page: pageNum.value,
      pageSize: pageSize.value
    });
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '客户档案加载失败');
  } finally {
    finish();
  }
}

function searchCustomers() {
  pageNum.value = 1;
  void loadCustomers();
}

function resetFilters() {
  Object.assign(filters, {keyword: '', source: '', status: 'ACTIVE'});
  pageNum.value = 1;
  void loadCustomers();
}

function openCreate() {
  Object.assign(createForm, {customerNo: '', fullName: '', mobile: '', gender: '', birthDate: '', source: '', allergyNotes: '', status: 'ACTIVE'});
  createDrawerOpen.value = true;
}

async function openCustomer(row: unknown, editing = false) {
  const customer = row as AestheticCustomer;
  detailDrawerOpen.value = true;
  detailLoading.value = true;
  detailEditing.value = editing;
  activeDetailTab.value = editing ? 'profile' : 'overview';
  customer360.value = null;
  try {
    customer360.value = await getCustomer360(apiContext.value, customer.customerId);
    assignEditForm(customer360.value.customer);
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '客户详情加载失败');
    detailDrawerOpen.value = false;
  } finally {
    detailLoading.value = false;
  }
}

function handleRowDoubleClick(row: unknown) {
  void openCustomer(row);
}

async function submitCustomer() {
  if (!createForm.customerNo.trim() || !createForm.fullName.trim() || !createForm.mobile.trim()) {
    ElMessage.warning('请填写客户编号、姓名和手机号码');
    return;
  }
  isSubmitting.value = true;
  try {
    await createCustomer(apiContext.value, {
      ...createForm,
      customerNo: createForm.customerNo.trim(),
      fullName: createForm.fullName.trim(),
      mobile: createForm.mobile.trim(),
      birthDate: createForm.birthDate ? `${createForm.birthDate}T00:00:00+08:00` : undefined
    });
    ElMessage.success('客户档案已创建');
    createDrawerOpen.value = false;
    await loadCustomers();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '客户档案创建失败');
  } finally {
    isSubmitting.value = false;
  }
}

async function submitCustomerUpdate() {
  const detail = customer360.value?.customer;
  if (!detail || !editForm.customerNo.trim() || !editForm.fullName.trim()) {
    ElMessage.warning('客户编号和姓名不能为空');
    return;
  }
  isSubmitting.value = true;
  try {
    const updated = await updateCustomerDetail(apiContext.value, detail.customerId, {
      ...editForm,
      customerNo: editForm.customerNo.trim(),
      fullName: editForm.fullName.trim(),
      mobile: editForm.mobile?.trim(),
      birthDate: editForm.birthDate ? `${editForm.birthDate}T00:00:00+08:00` : undefined
    });
    customer360.value = {...customer360.value!, customer: updated};
    assignEditForm(updated);
    detailEditing.value = false;
    activeDetailTab.value = 'overview';
    ElMessage.success('客户档案已更新');
    await loadCustomers();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '客户档案更新失败');
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadCustomers);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="客户工作台" description="检索客户档案，核对归属门店、服务关系和到店轨迹。" :meta="`${total} 位客户`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新客户列表" @click="loadCustomers" />
        <ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新建客户</ElButton>
      </template>
    </PageHeader>

    <section class="filter-bar" aria-label="客户筛选">
      <ElInput v-model="filters.keyword" clearable placeholder="姓名、手机号或客户编号" :prefix-icon="Search" @keyup.enter="searchCustomers" />
      <ElSelect v-model="filters.source" clearable placeholder="客户来源">
        <ElOption label="自然到店" value="WALK_IN" /><ElOption label="线上咨询" value="ONLINE" /><ElOption label="转介绍" value="REFERRAL" />
      </ElSelect>
      <ElSelect v-model="filters.status" clearable placeholder="客户状态">
        <ElOption label="有效" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /><ElOption label="归档" value="ARCHIVED" />
      </ElSelect>
      <div class="filter-actions"><ElButton type="primary" @click="searchCustomers">查询</ElButton><ElButton @click="resetFilters">重置</ElButton></div>
    </section>

    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length"
      empty-title="暂无客户档案" empty-description="新客户建档后会显示在此工作台。" @retry="loadCustomers">
      <template #empty-action><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新建客户</ElButton></template>
      <section class="workspace-section table-section">
        <div class="table-scroll"><ElTable :data="rows" row-key="customerId" stripe @row-dblclick="handleRowDoubleClick">
          <ElTableColumn prop="customerNo" label="客户编号" min-width="128" />
          <ElTableColumn label="客户" min-width="150"><template #default="scope"><strong>{{ scope.row.fullName }}</strong><small class="cell-secondary">{{ scope.row.gender || '性别未填' }}</small></template></ElTableColumn>
          <ElTableColumn prop="mobile" label="手机号码" min-width="132" />
          <ElTableColumn prop="source" label="来源" min-width="108" />
          <ElTableColumn label="状态" width="88"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ statusLabel(scope.row.status) }}</ElTag></template></ElTableColumn>
          <ElTableColumn label="操作" width="132" fixed="right"><template #default="scope">
            <ElButton link type="primary" :icon="View" @click="openCustomer(scope.row)">详情</ElButton>
            <ElButton v-if="permissions?.update" link :icon="EditPen" @click="openCustomer(scope.row, true)">编辑</ElButton>
          </template></ElTableColumn>
        </ElTable></div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" :page-sizes="[20, 50, 100]" layout="total, sizes, prev, pager, next" @change="loadCustomers" /></footer>
      </section>
    </RequestState>

    <EmisDrawer v-model="createDrawerOpen" title="新建客户档案" width="520px">
      <ElForm label-position="top" class="drawer-form" @submit.prevent="submitCustomer"><div class="form-grid">
        <ElFormItem label="客户编号" required><ElInput v-model="createForm.customerNo" maxlength="64" /></ElFormItem>
        <ElFormItem label="客户姓名" required><ElInput v-model="createForm.fullName" maxlength="100" /></ElFormItem>
        <ElFormItem label="手机号码" required><ElInput v-model="createForm.mobile" maxlength="50" /></ElFormItem>
        <ElFormItem label="性别"><ElSelect v-model="createForm.gender" clearable><ElOption label="女" value="FEMALE" /><ElOption label="男" value="MALE" /><ElOption label="其他" value="OTHER" /></ElSelect></ElFormItem>
        <ElFormItem label="出生日期"><ElDatePicker v-model="createForm.birthDate" type="date" value-format="YYYY-MM-DD" /></ElFormItem>
        <ElFormItem label="客户来源"><ElSelect v-model="createForm.source" clearable><ElOption label="自然到店" value="WALK_IN" /><ElOption label="线上咨询" value="ONLINE" /><ElOption label="转介绍" value="REFERRAL" /></ElSelect></ElFormItem>
        <ElFormItem label="过敏与风险备注" class="form-span"><ElInput v-model="createForm.allergyNotes" type="textarea" :rows="3" maxlength="500" show-word-limit /></ElFormItem>
      </div></ElForm>
      <template #footer><ElButton @click="createDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitCustomer">保存客户</ElButton></template>
    </EmisDrawer>

    <EmisDrawer v-model="detailDrawerOpen" :title="customer360?.customer.fullName || '客户详情'" width="760px">
      <RequestState :loading="detailLoading">
        <template v-if="customer360">
          <div class="customer-detail-toolbar">
            <div><strong>{{ customer360.customer.fullName }}</strong><span>{{ customer360.customer.customerNo }} · {{ customer360.customer.mobile || '未登记手机' }}</span></div>
            <ElButton v-if="permissions?.update && !detailEditing" :icon="EditPen" @click="detailEditing = true; activeDetailTab = 'profile'">编辑档案</ElButton>
          </div>
          <ElTabs v-model="activeDetailTab" class="detail-tabs">
            <ElTabPane label="客户360" name="overview">
              <ElDescriptions :column="2" border size="small" class="detail-descriptions">
                <ElDescriptionsItem label="客户编号">{{ customer360.customer.customerNo }}</ElDescriptionsItem>
                <ElDescriptionsItem label="状态"><ElTag effect="plain" :type="customer360.customer.status === 'ACTIVE' ? 'success' : 'info'">{{ statusLabel(customer360.customer.status) }}</ElTag></ElDescriptionsItem>
                <ElDescriptionsItem label="手机号">{{ customer360.customer.mobile || '—' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="微信号">{{ customer360.customer.wechatId || '—' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="出生日期">{{ birthDateValue(customer360.customer.birthDate) || '—' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="客户来源">{{ customer360.customer.source || '—' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="MPI 标识">{{ customer360.customer.mpiPatientId || '—' }}</ElDescriptionsItem>
                <ElDescriptionsItem label="最近更新">{{ formatDateTime(customer360.customer.updatedAt) }}</ElDescriptionsItem>
                <ElDescriptionsItem label="过敏与风险" :span="2">{{ customer360.customer.allergyNotes || '未登记' }}</ElDescriptionsItem>
              </ElDescriptions>
              <section class="detail-section">
                <header><h3>套餐权益</h3><span>{{ customer360.customerPackages.length }} 项</span></header>
                <div v-if="customer360.customerPackages.length" class="table-scroll">
                  <ElTable :data="customer360.customerPackages" row-key="customerPackageId" size="small">
                    <ElTableColumn label="套餐" min-width="170">
                      <template #default="scope"><strong>{{ scope.row.packageName || `套餐 #${scope.row.packageId}` }}</strong><small class="cell-secondary">{{ scope.row.packageCode || `ID ${scope.row.packageId}` }}</small></template>
                    </ElTableColumn>
                    <ElTableColumn prop="purchasedQuantity" label="购买数量" width="92" />
                    <ElTableColumn prop="remainingQuantity" label="剩余数量" width="92" />
                    <ElTableColumn label="有效期" min-width="168"><template #default="scope">{{ scope.row.validFrom || '—' }} 至 {{ scope.row.validUntil || '长期' }}</template></ElTableColumn>
                    <ElTableColumn label="状态" width="88"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ statusLabel(scope.row.status) }}</ElTag></template></ElTableColumn>
                  </ElTable>
                </div>
                <div v-else class="inline-empty">暂无套餐权益</div>
              </section>
              <section class="detail-section">
                <header><h3>服务轨迹</h3><span>{{ customer360.timeline.length }} 条事实</span></header>
                <ElTimeline v-if="customer360.timeline.length" class="customer-timeline">
                  <ElTimelineItem v-for="item in customer360.timeline" :key="item.id" :timestamp="formatDateTime(item.occurredAt)" placement="top">
                    <div class="timeline-entry"><strong>{{ item.title }}</strong><span>{{ item.detail }}</span><ElTag size="small" effect="plain">{{ statusLabel(item.status) }}</ElTag></div>
                  </ElTimelineItem>
                </ElTimeline>
                <div v-else class="inline-empty">暂无服务轨迹</div>
              </section>
            </ElTabPane>
            <ElTabPane label="档案编辑" name="profile">
              <ElForm label-position="top" class="drawer-form"><div class="form-grid">
                <ElFormItem label="客户编号" required><ElInput v-model="editForm.customerNo" :disabled="!detailEditing" maxlength="64" /></ElFormItem>
                <ElFormItem label="客户姓名" required><ElInput v-model="editForm.fullName" :disabled="!detailEditing" maxlength="100" /></ElFormItem>
                <ElFormItem label="常用称呼"><ElInput v-model="editForm.preferredName" :disabled="!detailEditing" maxlength="100" /></ElFormItem>
                <ElFormItem label="手机号码"><ElInput v-model="editForm.mobile" :disabled="!detailEditing" maxlength="50" /></ElFormItem>
                <ElFormItem label="微信号"><ElInput v-model="editForm.wechatId" :disabled="!detailEditing" maxlength="100" /></ElFormItem>
                <ElFormItem label="MPI 标识"><ElInput v-model="editForm.mpiPatientId" :disabled="!detailEditing" maxlength="100" /></ElFormItem>
                <ElFormItem label="性别"><ElSelect v-model="editForm.gender" :disabled="!detailEditing" clearable><ElOption label="女" value="FEMALE" /><ElOption label="男" value="MALE" /><ElOption label="其他" value="OTHER" /></ElSelect></ElFormItem>
                <ElFormItem label="出生日期"><ElDatePicker v-model="editForm.birthDate" :disabled="!detailEditing" type="date" value-format="YYYY-MM-DD" /></ElFormItem>
                <ElFormItem label="客户来源"><ElSelect v-model="editForm.source" :disabled="!detailEditing" clearable><ElOption label="自然到店" value="WALK_IN" /><ElOption label="线上咨询" value="ONLINE" /><ElOption label="转介绍" value="REFERRAL" /></ElSelect></ElFormItem>
                <ElFormItem label="状态"><ElSelect v-model="editForm.status" :disabled="!detailEditing"><ElOption label="有效" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /><ElOption label="归档" value="ARCHIVED" /></ElSelect></ElFormItem>
                <ElFormItem label="过敏与风险备注" class="form-span"><ElInput v-model="editForm.allergyNotes" :disabled="!detailEditing" type="textarea" :rows="4" maxlength="2000" show-word-limit /></ElFormItem>
              </div></ElForm>
            </ElTabPane>
          </ElTabs>
        </template>
      </RequestState>
      <template #footer>
        <ElButton @click="detailDrawerOpen = false">关闭</ElButton>
        <ElButton v-if="detailEditing" @click="detailEditing = false; assignEditForm(customer360!.customer)">取消编辑</ElButton>
        <ElButton v-if="detailEditing" type="primary" :loading="isSubmitting" @click="submitCustomerUpdate">保存修改</ElButton>
      </template>
    </EmisDrawer>
  </section>
</template>
