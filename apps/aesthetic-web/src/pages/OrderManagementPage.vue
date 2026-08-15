<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElPagination,
  ElPopconfirm,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {ArrowRight, CreditCard, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {useRouter} from 'vue-router';
import {
  clinicalActionError,
  confirmOfflinePayment,
  listAllPayments,
  listOrders,
  refundPayment,
  transitionOrder,
  type AestheticOrder,
  type Payment
} from '../api/clinical-api';
import {
  AestheticApiError,
  createIdempotencyKey,
  formatMoney,
  moneyFromMinorUnits,
  moneyMinorUnits,
  normalizeMoneyInput,
  listAllCustomers,
  type AestheticApiContext,
  type AestheticCustomer,
  type AestheticPermissions
} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const router = useRouter();
const apiContext = computed<AestheticApiContext>(() => props);
const rows = ref<AestheticOrder[]>([]);
const customers = ref<AestheticCustomer[]>([]);
const payments = ref<Payment[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const cashierPermissions = ref<AestheticPermissions | null>(null);
const cashierAccessError = ref('');
const filters = reactive({keyword: '', status: ''});
const moneyDrawerOpen = ref(false);
const moneyAction = ref<'payment' | 'refund'>('payment');
const activeOrder = ref<AestheticOrder | null>(null);
const activePayment = ref<Payment | null>(null);
const actionError = ref('');
const actionConflict = ref(false);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();

const moneyForm = reactive({paymentId: 0, amount: '0.00', method: 'CASH', referenceNo: '', note: '', reason: '', idempotencyKey: ''});

const ORDER_STATUS: Record<string, {label: string; type: 'primary' | 'success' | 'warning' | 'info' | 'danger'}> = {
  DRAFT: {label: '草稿', type: 'info'},
  CONFIRMED: {label: '待支付', type: 'warning'},
  PARTIALLY_PAID: {label: '部分支付', type: 'warning'},
  PAID: {label: '已支付', type: 'success'},
  REFUNDED: {label: '已退款', type: 'info'},
  CANCELLED: {label: '已取消', type: 'danger'}
};

function statusMeta(status: string) {
  return ORDER_STATUS[status] || {label: status, type: 'info' as const};
}

function customerName(customerId: number) {
  return customers.value.find(customer => customer.customerId === customerId)?.fullName || `客户 #${customerId}`;
}

function clearActionError() {
  actionError.value = '';
  actionConflict.value = false;
}

function setActionError(error: unknown, fallback: string) {
  const result = clinicalActionError(error, fallback);
  actionError.value = result.forbidden ? `权限不足：${result.message}` : result.message;
  actionConflict.value = result.conflict;
}

async function loadOrders() {
  begin();
  clearActionError();
  cashierAccessError.value = '';
  try {
    const result = await listOrders(apiContext.value, {
      q: filters.keyword.trim() || undefined,
      status: filters.status || undefined,
      page: pageNum.value,
      pageSize: pageSize.value
    });
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
    try {
      customers.value = (await listAllCustomers(apiContext.value, {status: 'ACTIVE'})).items;
    } catch {
      customers.value = [];
    }
    try {
      const paymentResult = await listAllPayments(apiContext.value);
      payments.value = paymentResult.items;
      cashierPermissions.value = paymentResult.permissions;
    } catch (error) {
      payments.value = [];
      cashierPermissions.value = null;
      cashierAccessError.value = error instanceof AestheticApiError && error.status === 403
        ? '当前账号可以查看订单，但没有收银与退款权限。'
        : clinicalActionError(error, '支付流水加载失败').message;
    }
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '订单加载失败');
  } finally {
    finish();
  }
}

async function changeOrderStatus(value: unknown, status: 'CONFIRMED' | 'CANCELLED') {
  const row = value as AestheticOrder;
  clearActionError();
  isSubmitting.value = true;
  try {
    await transitionOrder(apiContext.value, row.orderId, row.version, status);
    ElMessage.success(status === 'CONFIRMED' ? '订单已确认' : '订单已取消');
    await loadOrders();
  } catch (error) {
    setActionError(error, '订单状态更新失败');
  } finally {
    isSubmitting.value = false;
  }
}

function openPayment(value: unknown) {
  const row = value as AestheticOrder;
  activeOrder.value = row;
  activePayment.value = null;
  moneyAction.value = 'payment';
  Object.assign(moneyForm, {
    paymentId: 0,
    amount: moneyFromMinorUnits(Math.max(0, moneyMinorUnits(row.total) - moneyMinorUnits(row.paid))),
    method: 'CASH',
    referenceNo: '',
    note: '',
    reason: '',
    idempotencyKey: createIdempotencyKey(`payment-${row.orderId}`)
  });
  clearActionError();
  moneyDrawerOpen.value = true;
}

function openRefund(value: unknown) {
  const payment = value as Payment;
  activePayment.value = payment;
  activeOrder.value = rows.value.find((row) => row.orderId === payment.orderId) || null;
  moneyAction.value = 'refund';
  Object.assign(moneyForm, {
    paymentId: payment.paymentId,
    amount: moneyFromMinorUnits(Math.max(0, moneyMinorUnits(payment.amount) - moneyMinorUnits(payment.refunded))),
    method: payment.method,
    referenceNo: '',
    note: '',
    reason: '',
    idempotencyKey: createIdempotencyKey(`refund-${payment.paymentId}`)
  });
  clearActionError();
  moneyDrawerOpen.value = true;
}

async function submitMoneyAction() {
  const amount = normalizeMoneyInput(moneyForm.amount);
  if (!amount || moneyMinorUnits(amount) <= 0) {
    ElMessage.warning('请输入有效的两位小数金额');
    return;
  }
  if (moneyAction.value === 'payment' && !activeOrder.value) return;
  if (moneyAction.value === 'refund' && (!moneyForm.paymentId || !moneyForm.reason.trim())) {
    ElMessage.warning('退款必须指定支付流水并填写原因');
    return;
  }
  clearActionError();
  isSubmitting.value = true;
  try {
    if (moneyAction.value === 'payment') {
      await confirmOfflinePayment(apiContext.value, activeOrder.value!.orderId, {
        amount,
        method: moneyForm.method,
        referenceNo: moneyForm.referenceNo.trim(),
        note: moneyForm.note.trim()
      }, moneyForm.idempotencyKey);
      ElMessage.success('线下收款已确认');
    } else {
      await refundPayment(apiContext.value, moneyForm.paymentId, {amount, reason: moneyForm.reason.trim()}, moneyForm.idempotencyKey);
      ElMessage.success('退款已记账');
    }
    moneyDrawerOpen.value = false;
    await loadOrders();
  } catch (error) {
    setActionError(error, moneyAction.value === 'payment' ? '收款失败' : '退款失败');
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadOrders);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="订单管理" description="订单确认、线下收款和退款均使用独立状态与追加写流水，保留并发版本和幂等凭证。" :meta="`${total} 笔订单`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新订单" @click="loadOrders" />
        <ElButton v-if="permissions?.create" type="primary" :icon="ArrowRight" @click="router.push('/aesthetic/treatment-plans')">从批准方案生成</ElButton>
      </template>
    </PageHeader>

    <ElAlert v-if="actionError && !moneyDrawerOpen" :title="actionConflict ? '订单状态冲突' : '操作失败'" :description="actionError" type="error" show-icon :closable="false" class="clinical-alert" />
    <ElAlert v-if="cashierAccessError" title="收银权限受限" :description="cashierAccessError" type="warning" show-icon :closable="false" class="clinical-alert" />

    <section class="filter-bar">
      <ElInput v-model="filters.keyword" clearable placeholder="订单编号或客户" :prefix-icon="Search" @keyup.enter="loadOrders" />
      <ElSelect v-model="filters.status" clearable placeholder="订单状态"><ElOption v-for="(meta, status) in ORDER_STATUS" :key="status" :label="meta.label" :value="status" /></ElSelect>
      <div class="filter-actions"><ElButton type="primary" @click="loadOrders">查询</ElButton></div>
    </section>

    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无订单" empty-description="请先完成咨询并批准治疗方案，再从方案生成价格快照订单。" @retry="loadOrders">
      <section class="workspace-section table-section">
        <div class="table-scroll"><ElTable :data="rows" row-key="orderId" stripe>
          <ElTableColumn prop="orderNo" label="订单编号" min-width="140" />
          <ElTableColumn label="客户" min-width="125"><template #default="scope">{{ customerName(scope.row.customerId) }}</template></ElTableColumn>
          <ElTableColumn label="应收" width="108" align="right"><template #default="scope">{{ formatMoney(scope.row.total) }}</template></ElTableColumn>
          <ElTableColumn label="已收" width="108" align="right"><template #default="scope">{{ formatMoney(scope.row.paid) }}</template></ElTableColumn>
          <ElTableColumn label="已退" width="108" align="right"><template #default="scope">{{ formatMoney(scope.row.refunded) }}</template></ElTableColumn>
          <ElTableColumn label="状态" width="110"><template #default="scope"><ElTag effect="plain" :type="statusMeta(scope.row.status).type">{{ statusMeta(scope.row.status).label }}</ElTag></template></ElTableColumn>
          <ElTableColumn prop="version" label="版本" width="70" align="center" />
          <ElTableColumn label="操作" min-width="210" fixed="right"><template #default="scope">
            <ElButton v-if="permissions?.update && scope.row.status === 'DRAFT'" link type="primary" @click="changeOrderStatus(scope.row, 'CONFIRMED')">确认</ElButton>
            <ElPopconfirm v-if="permissions?.update && ['DRAFT', 'CONFIRMED'].includes(scope.row.status)" title="确认取消该订单？" @confirm="changeOrderStatus(scope.row, 'CANCELLED')"><template #reference><ElButton link type="danger">取消</ElButton></template></ElPopconfirm>
            <ElButton v-if="cashierPermissions?.create && ['CONFIRMED', 'PARTIALLY_PAID'].includes(scope.row.status)" link type="primary" :icon="CreditCard" @click="openPayment(scope.row)">收款</ElButton>
          </template></ElTableColumn>
        </ElTable></div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadOrders" /></footer>
      </section>
    </RequestState>

    <section v-if="cashierPermissions?.query" class="workspace-section payment-section">
      <div class="section-heading"><h2>近期支付流水</h2><span>{{ payments.length }} 笔，用于按支付 ID 原路退款</span></div>
      <div v-if="payments.length" class="table-scroll"><ElTable :data="payments" row-key="paymentId" stripe>
        <ElTableColumn prop="paymentNo" label="支付单号" min-width="150" />
        <ElTableColumn prop="orderId" label="订单 ID" width="100" />
        <ElTableColumn label="支付金额" width="110" align="right"><template #default="scope">{{ formatMoney(scope.row.amount) }}</template></ElTableColumn>
        <ElTableColumn label="已退款" width="110" align="right"><template #default="scope">{{ formatMoney(scope.row.refunded) }}</template></ElTableColumn>
        <ElTableColumn label="支付方式" width="110"><template #default="scope">{{ scope.row.method }}</template></ElTableColumn>
        <ElTableColumn prop="status" label="状态" width="100" />
        <ElTableColumn label="操作" width="100"><template #default="scope"><ElButton v-if="cashierPermissions?.approve && scope.row.status === 'CONFIRMED' && moneyMinorUnits(scope.row.amount) > moneyMinorUnits(scope.row.refunded)" link type="primary" @click="openRefund(scope.row)">退款</ElButton></template></ElTableColumn>
      </ElTable></div>
      <div v-else class="inline-empty">暂无支付流水</div>
    </section>

    <EmisDrawer v-model="moneyDrawerOpen" :title="moneyAction === 'payment' ? '确认线下收款' : '登记退款'" width="560px">
      <ElAlert v-if="actionError" :title="actionConflict ? '资金状态冲突' : '资金操作失败'" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <section class="money-summary"><span>{{ moneyAction === 'payment' ? '订单' : '支付流水' }}</span><strong>{{ moneyAction === 'payment' ? activeOrder?.orderNo : activePayment?.paymentNo }}</strong><em>幂等凭证 {{ moneyForm.idempotencyKey }}</em></section>
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem v-if="moneyAction === 'refund'" label="原支付流水" required><ElInput :model-value="activePayment?.paymentNo || ''" disabled /></ElFormItem>
        <ElFormItem label="金额" required><ElInput v-model="moneyForm.amount" inputmode="decimal" /></ElFormItem>
        <ElFormItem v-if="moneyAction === 'payment'" label="支付方式" required><ElSelect v-model="moneyForm.method"><ElOption label="现金" value="CASH" /><ElOption label="银行卡" value="BANK_CARD" /><ElOption label="银行转账" value="TRANSFER" /></ElSelect></ElFormItem>
        <ElFormItem v-if="moneyAction === 'payment'" label="外部参考号"><ElInput v-model="moneyForm.referenceNo" maxlength="120" /></ElFormItem>
        <ElFormItem v-if="moneyAction === 'payment'" label="收款备注" class="form-span"><ElInput v-model="moneyForm.note" type="textarea" :rows="3" maxlength="500" /></ElFormItem>
        <ElFormItem v-else label="退款原因" required class="form-span"><ElInput v-model="moneyForm.reason" type="textarea" :rows="3" maxlength="500" /></ElFormItem>
      </div></ElForm>
      <template #footer><ElButton @click="moneyDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitMoneyAction">{{ moneyAction === 'payment' ? '确认收款' : '确认退款' }}</ElButton></template>
    </EmisDrawer>
  </section>
</template>

<style scoped>
.clinical-alert { margin-bottom: 12px; }
.drawer-alert { margin-bottom: 16px; }
.payment-section { margin-top: 12px; overflow: hidden; }
.money-summary { display: grid; gap: 4px; margin-bottom: 16px; padding: 11px 13px; border: 1px solid #dce3e5; background: #f7f9f9; }
.money-summary span, .money-summary em { color: #65777d; font-size: 10px; font-style: normal; overflow-wrap: anywhere; }
.money-summary strong { color: #263b40; font-size: 14px; }
</style>
