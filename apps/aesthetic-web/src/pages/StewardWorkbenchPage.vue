<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {useRouter} from 'vue-router';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElSelect, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {Plus, Refresh, UserFilled} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {listAllCustomers, type AestheticApiContext, type AestheticCustomer} from '../api/aesthetic-api';
import {
  listAllCustomerServiceAssignments, listAllEmployees, listAllStores, listAllVisitReceptions, transferCustomerServiceAssignments,
  type AestheticEmployee, type AestheticStore, type CustomerServiceAssignment, type VisitReception
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime, shanghaiLocalDateTime} from '../business-date';

type AuthUser = {id?: number | string; userId?: number | string; userID?: number | string};
const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser}>();
const router = useRouter();
const businessDate = ref(shanghaiBusinessDate());
const assignments = ref<CustomerServiceAssignment[]>([]);
const receptions = ref<VisitReception[]>([]);
const employees = ref<AestheticEmployee[]>([]);
const stores = ref<AestheticStore[]>([]);
const customers = ref<AestheticCustomer[]>([]);
const transferDrawerOpen = ref(false);
const transferSubmitting = ref(false);
const transferKey = ref('');
const transferForm = reactive({sourceAestheticEmployeeId: undefined as number | undefined, targetAestheticEmployeeId: undefined as number | undefined, effectiveAt: '', reason: ''});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, accessError, begin, fail, finish} = useRequestState();
const currentPlatformUserId = computed(() => Number(props.user?.userId || props.user?.userID || props.user?.id || 0));
const currentEmployee = computed(() => employees.value.find(item => item.platformUserId === currentPlatformUserId.value && item.status === 'ACTIVE'));
const stewardAssignments = computed(() => assignments.value.filter(item => item.serviceRole === 'STEWARD' && item.status === 'ACTIVE' && (!currentEmployee.value || item.aestheticEmployeeId === currentEmployee.value.aestheticEmployeeId)));
const customerIds = computed(() => new Set(stewardAssignments.value.map(item => item.customerId)));
const todayReceptions = computed(() => receptions.value.filter(item => item.arrivedAt.slice(0, 10) === businessDate.value && (!currentEmployee.value || item.receptionistEmployeeId === currentEmployee.value.aestheticEmployeeId || item.temporaryStewardEmployeeId === currentEmployee.value.aestheticEmployeeId || customerIds.value.has(item.customerId))));
const waitingCount = computed(() => todayReceptions.value.filter(item => item.status === 'WAITING').length);
const inServiceCount = computed(() => todayReceptions.value.filter(item => item.status === 'IN_SERVICE').length);
const completedCount = computed(() => todayReceptions.value.filter(item => item.status === 'COMPLETED').length);
const primaryCount = computed(() => stewardAssignments.value.filter(item => item.isPrimary).length);
const activeStewards = computed(() => employees.value.filter(item => item.status === 'ACTIVE' && item.positionType === 'STEWARD'));
const sourceSteward = computed(() => employees.value.find(item => item.aestheticEmployeeId === transferForm.sourceAestheticEmployeeId));
const targetStewards = computed(() => activeStewards.value.filter(item => item.aestheticStoreId === sourceSteward.value?.aestheticStoreId && item.aestheticEmployeeId !== sourceSteward.value?.aestheticEmployeeId));
const statusLabels: Record<VisitReception['status'], string> = {WAITING: '待接待', IN_SERVICE: '服务中', COMPLETED: '已完成', CANCELLED: '已取消'};

function customerLabel(id: number) { const customer = customers.value.find(item => item.customerId === id); return customer ? `${customer.fullName} · ${customer.customerNo}` : `客户 #${id}`; }
function storeLabel(id: number) { return stores.value.find(item => item.aestheticStoreId === id)?.storeName || `门店 #${id}`; }
function employeeLabel(id?: number) { return id ? employees.value.find(item => item.aestheticEmployeeId === id)?.employeeName || `员工 #${id}` : '未指定'; }
function statusType(status: VisitReception['status']) { return status === 'COMPLETED' ? 'success' : status === 'IN_SERVICE' ? 'warning' : status === 'CANCELLED' ? 'info' : 'primary'; }

async function loadWorkbench() {
  begin();
  try {
    const [assignmentPage, receptionPage, employeePage, storePage, customerPage] = await Promise.all([
      listAllCustomerServiceAssignments(apiContext.value, {serviceRole: 'STEWARD', status: 'ACTIVE'}),
      listAllVisitReceptions(apiContext.value, {startDate: businessDate.value, endDate: businessDate.value}),
      listAllEmployees(apiContext.value), listAllStores(apiContext.value), listAllCustomers(apiContext.value)
    ]);
    assignments.value = assignmentPage.items; receptions.value = receptionPage.items; employees.value = employeePage.items; stores.value = storePage.items; customers.value = customerPage.items;
  } catch (error) { assignments.value = []; receptions.value = []; fail(error, '管家工作台加载失败'); }
  finally { finish(); }
}

function openReception() { void router.push('/aesthetic/receptions'); }
function openAssignments() { void router.push('/aesthetic/customer-relations'); }
function openBulkTransfer() { Object.assign(transferForm, {sourceAestheticEmployeeId: currentEmployee.value?.positionType === 'STEWARD' ? currentEmployee.value.aestheticEmployeeId : undefined, targetAestheticEmployeeId: undefined, effectiveAt: `${businessDate.value} 09:00:00`, reason: ''}); transferKey.value = crypto.randomUUID(); transferDrawerOpen.value = true; }
function selectSourceSteward() { transferForm.targetAestheticEmployeeId = undefined; transferKey.value = crypto.randomUUID(); }
async function submitBulkTransfer() {
  const {sourceAestheticEmployeeId, targetAestheticEmployeeId} = transferForm;
  if (!sourceAestheticEmployeeId || !targetAestheticEmployeeId || !transferForm.effectiveAt || !transferForm.reason.trim()) { ElMessage.warning('请选择原管家和同店目标管家，并填写生效时间与原因'); return; }
  transferSubmitting.value = true;
  try {
    const result = await transferCustomerServiceAssignments(apiContext.value, {sourceAestheticEmployeeId, targetAestheticEmployeeId, effectiveAt: shanghaiDateTime(transferForm.effectiveAt), reason: transferForm.reason.trim()}, transferKey.value);
    ElMessage.success(`已转移 ${result.transferredCount} 位专属客户`); transferDrawerOpen.value = false; await loadWorkbench();
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '专属客户批量转移失败'); }
  finally { transferSubmitting.value = false; }
}
onMounted(loadWorkbench);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="服务管家工作台" :description="currentEmployee ? `${currentEmployee.employeeName}的客户接待与服务队列` : '查看门店管家的客户归属与今日到店队列'" :meta="businessDate">
      <template #actions><ElDatePicker v-model="businessDate" type="date" value-format="YYYY-MM-DD" aria-label="工作日期" @change="loadWorkbench" /><ElButton :icon="Refresh" circle title="刷新工作台" @click="loadWorkbench" /><ElButton @click="openBulkTransfer">批量移交客户</ElButton><ElButton type="primary" :icon="Plus" @click="openReception">登记到店</ElButton></template>
    </PageHeader>
    <section class="metric-strip steward-metrics" aria-label="管家任务汇总"><article><span>专属客户</span><strong>{{ primaryCount }}</strong><em>长期主服务关系</em></article><article><span>今日到店</span><strong>{{ todayReceptions.length }}</strong><em>{{ storeLabel(currentEmployee?.aestheticStoreId || 0) }}</em></article><article><span>待接待</span><strong>{{ waitingCount }}</strong><em>需要尽快安排</em></article><article><span>服务中</span><strong>{{ inServiceCount }}</strong><em>正在店内流转</em></article><article><span>已完成</span><strong>{{ completedCount }}</strong><em>今日完成接待</em></article></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!todayReceptions.length" empty-title="今日暂无到店任务" empty-description="新的到店登记会自动进入当前管家队列。" @retry="loadWorkbench">
      <section class="workspace-section table-section"><header class="section-heading"><h2>今日接待队列</h2><ElButton link type="primary" :icon="UserFilled" @click="openAssignments">维护专属客户</ElButton></header><div class="table-scroll"><ElTable :data="todayReceptions" row-key="visitReceptionId" stripe>
        <ElTableColumn label="到店时间" width="150"><template #default="scope">{{ shanghaiLocalDateTime(scope.row.arrivedAt) }}</template></ElTableColumn><ElTableColumn label="客户" min-width="180"><template #default="scope">{{ customerLabel(scope.row.customerId) }}</template></ElTableColumn><ElTableColumn label="本次服务门店" min-width="150"><template #default="scope">{{ storeLabel(scope.row.serviceStoreId) }}</template></ElTableColumn><ElTableColumn label="接待 / 临时管家" min-width="190"><template #default="scope">{{ employeeLabel(scope.row.receptionistEmployeeId) }}<small class="cell-secondary">临时管家：{{ employeeLabel(scope.row.temporaryStewardEmployeeId) }}</small></template></ElTableColumn><ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain" :type="statusType(scope.row.status)">{{ statusLabels[scope.row.status as VisitReception['status']] }}</ElTag></template></ElTableColumn><ElTableColumn label="操作" width="100" fixed="right"><template #default><ElButton link type="primary" @click="openReception">处理接待</ElButton></template></ElTableColumn>
      </ElTable></div></section>
    </RequestState>
    <EmisDrawer v-model="transferDrawerOpen" title="批量移交专属客户" width="560px"><ElForm label-position="top" class="drawer-form"><div class="form-grid"><ElFormItem label="原专属管家" required><ElSelect v-model="transferForm.sourceAestheticEmployeeId" filterable @change="selectSourceSteward"><ElOption v-for="item in activeStewards" :key="item.aestheticEmployeeId" :label="`${item.employeeName} · ${item.employeeNo} · ${storeLabel(item.aestheticStoreId)}`" :value="item.aestheticEmployeeId" /></ElSelect></ElFormItem><ElFormItem label="目标管家" required><ElSelect v-model="transferForm.targetAestheticEmployeeId" filterable :disabled="!transferForm.sourceAestheticEmployeeId"><ElOption v-for="item in targetStewards" :key="item.aestheticEmployeeId" :label="`${item.employeeName} · ${item.employeeNo}`" :value="item.aestheticEmployeeId" /></ElSelect></ElFormItem><ElFormItem label="生效时间" required><ElDatePicker v-model="transferForm.effectiveAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="转移原因" required class="form-span"><ElInput v-model="transferForm.reason" type="textarea" :rows="3" maxlength="500" show-word-limit /></ElFormItem></div><p class="form-hint">仅转移原管家的有效主服务关系；目标管家必须与原管家属于同一门店。</p></ElForm><template #footer><ElButton @click="transferDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="transferSubmitting" @click="submitBulkTransfer">确认批量移交</ElButton></template></EmisDrawer>
  </section>
</template>
