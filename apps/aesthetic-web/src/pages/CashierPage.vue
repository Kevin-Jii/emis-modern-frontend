<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElAlert, ElButton, ElForm, ElFormItem, ElInput, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag, ElMessage} from 'element-plus';
import {Refresh, Search, Wallet} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {formatMoney, listCashierOrders, moneyFromMinorUnits, moneyMinorUnits, normalizeMoneyInput, settleCashierOrder, type AestheticApiContext, type AestheticPermissions, type CashierOrder} from '../api/aesthetic-api';
import {clinicalActionError, listPayments, refundPayment, type Payment} from '../api/clinical-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<CashierOrder[]>([]);
const payments = ref<Payment[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const cashierPermissions = ref<AestheticPermissions | null>(null);
const cashierAccessError = ref('');
const activeOrder = ref<CashierOrder | null>(null);
const action = ref<'settle' | 'refund'>('settle');
const drawerOpen = ref(false);
const filters = reactive({keyword: '', status: 'CONFIRMED'});
const payment = reactive({paymentId: 0, amount: '0.00', paymentMethod: 'CASH', referenceNo: '', reason: ''});
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);
const refundablePayments = computed(() => payments.value.filter((item) => (
  item.orderId === activeOrder.value?.orderId && item.status === 'CONFIRMED' && moneyMinorUnits(item.amount) > moneyMinorUnits(item.refunded)
)));

async function loadOrders() {
  begin();
  try {
    const result = await listCashierOrders(apiContext.value, {
      q: filters.keyword.trim() || undefined,
      status: filters.status || undefined,
      page: pageNum.value,
      pageSize: pageSize.value
    });
    rows.value = result.items;
    total.value = result.total;
    cashierAccessError.value = '';
    try {
      const paymentResult = await listPayments(apiContext.value, {page: 1, pageSize: 100});
      payments.value = paymentResult.items;
      cashierPermissions.value = paymentResult.permissions;
    } catch (error) {
      payments.value = [];
      cashierPermissions.value = null;
      cashierAccessError.value = clinicalActionError(error, '支付流水加载失败').message;
    }
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '收银订单加载失败');
  } finally {
    finish();
  }
}

function openPayment(row: unknown, mode: 'settle' | 'refund') {
  const order = row as CashierOrder;
  activeOrder.value = order;
  action.value = mode;
  const refundable = payments.value.find((item) => item.orderId === order.orderId && item.status === 'CONFIRMED' && moneyMinorUnits(item.amount) > moneyMinorUnits(item.refunded));
  Object.assign(payment, {
    paymentId: mode === 'refund' ? refundable?.paymentId || 0 : 0,
    amount: mode === 'settle'
      ? moneyFromMinorUnits(Math.max(0, moneyMinorUnits(order.total) - moneyMinorUnits(order.paid)))
      : moneyFromMinorUnits(Math.max(0, moneyMinorUnits(refundable?.amount) - moneyMinorUnits(refundable?.refunded))),
    paymentMethod: refundable?.method || order.paymentMethod || 'CASH',
    referenceNo: '',
    reason: ''
  });
  drawerOpen.value = true;
}

function selectRefundPayment(paymentId: number) {
  const selected = refundablePayments.value.find((item) => item.paymentId === Number(paymentId));
  payment.amount = moneyFromMinorUnits(Math.max(0, moneyMinorUnits(selected?.amount) - moneyMinorUnits(selected?.refunded)));
  payment.paymentMethod = selected?.method || 'CASH';
}

async function submitPayment() {
  const amount = normalizeMoneyInput(payment.amount);
  if (!activeOrder.value || !amount || moneyMinorUnits(amount) <= 0) {
    ElMessage.warning('请输入有效金额');
    return;
  }
  if (action.value === 'refund' && !payment.reason.trim()) {
    ElMessage.warning('退款必须填写原因');
    return;
  }
  isSubmitting.value = true;
  try {
    const body = {amount, method: payment.paymentMethod, referenceNo: payment.referenceNo.trim(), note: ''};
    if (action.value === 'settle') {
      await settleCashierOrder(apiContext.value, activeOrder.value.orderId, body);
    } else {
      if (!payment.paymentId) {
        throw new Error('请选择可退款的支付流水');
      }
      await refundPayment(apiContext.value, payment.paymentId, {amount, reason: payment.reason.trim()});
    }
    ElMessage.success(action.value === 'settle' ? '收款已确认' : '退款已提交');
    drawerOpen.value = false;
    await loadOrders();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '资金操作失败');
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadOrders);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="收银台" description="核对订单应收、实收和可退金额，资金动作由后端审计。" :meta="`${total} 笔订单`">
      <template #actions><ElButton :icon="Refresh" circle title="刷新订单" @click="loadOrders" /></template>
    </PageHeader>
    <ElAlert v-if="cashierAccessError" title="收银权限受限" :description="cashierAccessError" type="warning" show-icon :closable="false" class="clinical-alert" />
    <section class="filter-bar"><ElInput v-model="filters.keyword" clearable placeholder="客户或订单编号" :prefix-icon="Search" @keyup.enter="loadOrders" /><ElSelect v-model="filters.status" clearable placeholder="订单状态"><ElOption label="草稿" value="DRAFT" /><ElOption label="待支付" value="CONFIRMED" /><ElOption label="部分支付" value="PARTIALLY_PAID" /><ElOption label="已支付" value="PAID" /><ElOption label="已取消" value="CANCELLED" /></ElSelect><div class="filter-actions"><ElButton type="primary" @click="loadOrders">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无待处理订单" empty-description="咨询方案转为收费订单后会进入收银台。" @retry="loadOrders">
      <section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="orderId" stripe>
        <ElTableColumn prop="orderNo" label="订单编号" min-width="140" />
        <ElTableColumn label="客户" min-width="110"><template #default="scope">{{ scope.row.customerName || `客户 #${scope.row.customerId}` }}</template></ElTableColumn>
        <ElTableColumn label="应收" min-width="100" align="right"><template #default="scope">{{ formatMoney(scope.row.total) }}</template></ElTableColumn>
        <ElTableColumn label="已收" min-width="100" align="right"><template #default="scope">{{ formatMoney(scope.row.paid) }}</template></ElTableColumn>
        <ElTableColumn label="已退" min-width="100" align="right"><template #default="scope">{{ formatMoney(scope.row.refunded) }}</template></ElTableColumn>
        <ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'PAID' ? 'success' : scope.row.status === 'PENDING' ? 'warning' : 'info'">{{ scope.row.status }}</ElTag></template></ElTableColumn>
        <ElTableColumn v-if="cashierPermissions?.create || cashierPermissions?.approve" label="操作" min-width="130" fixed="right"><template #default="scope"><ElButton v-if="cashierPermissions?.create && !['PAID', 'CANCELLED'].includes(scope.row.status)" link type="primary" @click="openPayment(scope.row, 'settle')">收款</ElButton><ElButton v-if="cashierPermissions?.approve && payments.some((item) => item.orderId === scope.row.orderId && item.status === 'CONFIRMED' && moneyMinorUnits(item.amount) > moneyMinorUnits(item.refunded))" link type="danger" @click="openPayment(scope.row, 'refund')">退款</ElButton></template></ElTableColumn>
      </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadOrders" /></footer></section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="action === 'settle' ? '确认收款' : '发起退款'" width="480px">
      <section v-if="activeOrder" class="order-summary"><span>{{ activeOrder.orderNo }}</span><strong>{{ activeOrder.customerName || `客户 #${activeOrder.customerId}` }}</strong><em>应收 {{ formatMoney(activeOrder.total) }} · 已收 {{ formatMoney(activeOrder.paid) }}</em></section>
      <ElForm label-position="top" class="drawer-form">
        <ElFormItem v-if="action === 'refund'" label="原支付流水" required><ElSelect v-model="payment.paymentId" placeholder="选择支付单" @change="selectRefundPayment"><ElOption v-for="item in refundablePayments" :key="item.paymentId" :label="`${item.paymentNo} / 可退 ${formatMoney(moneyFromMinorUnits(moneyMinorUnits(item.amount) - moneyMinorUnits(item.refunded)))}`" :value="item.paymentId" /></ElSelect></ElFormItem>
        <ElFormItem :label="action === 'settle' ? '本次收款金额' : '本次退款金额'" required><ElInput v-model="payment.amount" inputmode="decimal" placeholder="0.00" /></ElFormItem>
        <ElFormItem v-if="action === 'settle'" label="支付方式"><ElSelect v-model="payment.paymentMethod"><ElOption label="现金" value="CASH" /><ElOption label="银行卡" value="BANK_CARD" /><ElOption label="银行转账" value="TRANSFER" /></ElSelect></ElFormItem>
        <ElFormItem v-if="action === 'settle'" label="交易参考号"><ElInput v-model="payment.referenceNo" maxlength="100" /></ElFormItem>
        <ElFormItem v-if="action === 'refund'" label="退款原因" required><ElInput v-model="payment.reason" type="textarea" :rows="3" maxlength="500" show-word-limit /></ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton :type="action === 'settle' ? 'primary' : 'danger'" :icon="Wallet" :loading="isSubmitting" @click="submitPayment">{{ action === 'settle' ? '确认收款' : '确认退款' }}</ElButton></template>
    </EmisDrawer>
  </section>
</template>

<style scoped>
.clinical-alert { margin-bottom: 12px; }
</style>
