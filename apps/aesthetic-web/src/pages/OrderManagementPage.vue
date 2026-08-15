<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElPagination,
  ElPopconfirm,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {CreditCard, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  clinicalActionError,
  confirmOfflinePayment,
  createOrder,
  listOrders,
  listPayments,
  refundPayment,
  transitionOrder,
  type AestheticOrder,
  type OrderInput,
  type Payment
} from '../api/clinical-api';
import {
  AestheticApiError,
  createIdempotencyKey,
  formatMoney,
  moneyFromMinorUnits,
  moneyMinorUnits,
  normalizeMoneyInput,
  type AestheticApiContext,
  type AestheticPermissions
} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const apiContext = computed<AestheticApiContext>(() => props);
const rows = ref<AestheticOrder[]>([]);
const payments = ref<Payment[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const cashierPermissions = ref<AestheticPermissions | null>(null);
const cashierAccessError = ref('');
const filters = reactive({keyword: '', status: ''});
const createDrawerOpen = ref(false);
const moneyDrawerOpen = ref(false);
const moneyAction = ref<'payment' | 'refund'>('payment');
const activeOrder = ref<AestheticOrder | null>(null);
const activePayment = ref<Payment | null>(null);
const actionError = ref('');
const actionConflict = ref(false);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();

type OrderItemDraft = {
  kind: 'CATALOG' | 'PACKAGE';
  resourceId: number;
  treatmentPlanItemId: number;
  description: string;
  quantity: number;
  unitPrice: string;
};

const newItem = (): OrderItemDraft => ({kind: 'CATALOG', resourceId: 0, treatmentPlanItemId: 0, description: '', quantity: 1, unitPrice: '0.00'});
const orderForm = reactive({customerId: 0, treatmentPlanId: 0, orderNo: ''});
const orderItems = ref<OrderItemDraft[]>([newItem()]);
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
      const paymentResult = await listPayments(apiContext.value, {page: 1, pageSize: 100});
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

function openCreate() {
  Object.assign(orderForm, {customerId: 0, treatmentPlanId: 0, orderNo: ''});
  orderItems.value = [newItem()];
  clearActionError();
  createDrawerOpen.value = true;
}

function removeItem(index: number) {
  if (orderItems.value.length === 1) {
    ElMessage.warning('至少保留一个订单明细');
    return;
  }
  orderItems.value.splice(index, 1);
}

async function submitOrder() {
  if (!orderForm.customerId || !orderForm.orderNo.trim()) {
    ElMessage.warning('请填写客户 ID 和订单编号');
    return;
  }
  const items = orderItems.value.map((item) => ({...item, unitPrice: normalizeMoneyInput(item.unitPrice)}));
  if (items.some((item) => item.resourceId <= 0 || item.quantity <= 0 || !item.unitPrice)) {
    ElMessage.warning('请完整填写明细资源、数量和两位小数价格');
    return;
  }
  clearActionError();
  isSubmitting.value = true;
  try {
    const input: OrderInput = {
      customerId: orderForm.customerId,
      treatmentPlanId: orderForm.treatmentPlanId,
      orderNo: orderForm.orderNo.trim(),
      items: items.map((item) => ({
        treatmentPlanItemId: item.treatmentPlanItemId || undefined,
        catalogItemId: item.kind === 'CATALOG' ? item.resourceId : 0,
        packageId: item.kind === 'PACKAGE' ? item.resourceId : 0,
        description: item.description.trim(),
        quantity: item.quantity,
        unitPrice: item.unitPrice!
      }))
    };
    await createOrder(apiContext.value, input);
    ElMessage.success('订单已创建，确认后才能收款');
    createDrawerOpen.value = false;
    await loadOrders();
  } catch (error) {
    setActionError(error, '订单创建失败');
  } finally {
    isSubmitting.value = false;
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
        <ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新建订单</ElButton>
      </template>
    </PageHeader>

    <ElAlert v-if="actionError && !createDrawerOpen && !moneyDrawerOpen" :title="actionConflict ? '订单状态冲突' : '操作失败'" :description="actionError" type="error" show-icon :closable="false" class="clinical-alert" />
    <ElAlert v-if="cashierAccessError" title="收银权限受限" :description="cashierAccessError" type="warning" show-icon :closable="false" class="clinical-alert" />

    <section class="filter-bar">
      <ElInput v-model="filters.keyword" clearable placeholder="订单编号或客户" :prefix-icon="Search" @keyup.enter="loadOrders" />
      <ElSelect v-model="filters.status" clearable placeholder="订单状态"><ElOption v-for="(meta, status) in ORDER_STATUS" :key="status" :label="meta.label" :value="status" /></ElSelect>
      <div class="filter-actions"><ElButton type="primary" @click="loadOrders">查询</ElButton></div>
    </section>

    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无订单" empty-description="批准方案可以生成订单，也可在此建立独立订单。" @retry="loadOrders">
      <section class="workspace-section table-section">
        <div class="table-scroll"><ElTable :data="rows" row-key="orderId" stripe>
          <ElTableColumn prop="orderNo" label="订单编号" min-width="140" />
          <ElTableColumn label="客户" min-width="105"><template #default="scope">客户 #{{ scope.row.customerId }}</template></ElTableColumn>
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
        <ElTableColumn label="支付方式" width="110"><template #default="scope">{{ scope.row.method }}</template></ElTableColumn>
        <ElTableColumn prop="status" label="状态" width="100" />
        <ElTableColumn label="操作" width="100"><template #default="scope"><ElButton v-if="cashierPermissions?.create && scope.row.status === 'CONFIRMED'" link type="primary" @click="openRefund(scope.row)">退款</ElButton></template></ElTableColumn>
      </ElTable></div>
      <div v-else class="inline-empty">暂无支付流水</div>
    </section>

    <EmisDrawer v-model="createDrawerOpen" title="新建订单" width="780px">
      <ElAlert v-if="actionError" :title="actionConflict ? '关联方案状态已变化' : '订单创建失败'" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="订单编号" required><ElInput v-model="orderForm.orderNo" maxlength="64" /></ElFormItem>
        <ElFormItem label="客户 ID" required><ElInputNumber v-model="orderForm.customerId" :min="1" /></ElFormItem>
        <ElFormItem label="批准方案 ID"><ElInputNumber v-model="orderForm.treatmentPlanId" :min="0" /></ElFormItem>
      </div></ElForm>
      <section class="line-editor">
        <header><div><h3>订单明细</h3><p>保存成交时价格快照；目录项目和套餐通过类型明确区分。</p></div><ElButton :icon="Plus" @click="orderItems.push(newItem())">添加明细</ElButton></header>
        <div v-for="(item, index) in orderItems" :key="index" class="line-editor__row">
          <ElSelect v-model="item.kind"><ElOption label="目录项目" value="CATALOG" /><ElOption label="套餐" value="PACKAGE" /></ElSelect>
          <ElInputNumber v-model="item.resourceId" :min="0" :placeholder="item.kind === 'CATALOG' ? '目录 ID' : '套餐 ID'" />
          <ElInputNumber v-model="item.treatmentPlanItemId" :min="0" placeholder="方案明细 ID" />
          <ElInput v-model="item.description" placeholder="成交说明" maxlength="240" />
          <ElInputNumber v-model="item.quantity" :min="1" :max="999" />
          <ElInput v-model="item.unitPrice" inputmode="decimal" placeholder="0.00" />
          <ElButton type="danger" plain @click="removeItem(index)">移除</ElButton>
        </div>
      </section>
      <template #footer><ElButton @click="createDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitOrder">保存订单</ElButton></template>
    </EmisDrawer>

    <EmisDrawer v-model="moneyDrawerOpen" :title="moneyAction === 'payment' ? '确认线下收款' : '登记退款'" width="560px">
      <ElAlert v-if="actionError" :title="actionConflict ? '资金状态冲突' : '资金操作失败'" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <section class="money-summary"><span>{{ moneyAction === 'payment' ? '订单' : '支付流水' }}</span><strong>{{ moneyAction === 'payment' ? activeOrder?.orderNo : activePayment?.paymentNo }}</strong><em>幂等凭证 {{ moneyForm.idempotencyKey }}</em></section>
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem v-if="moneyAction === 'refund'" label="支付 ID" required><ElInputNumber v-model="moneyForm.paymentId" :min="1" /></ElFormItem>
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
.line-editor { margin-top: 4px; border-top: 1px solid #dce3e5; }
.line-editor header { display: flex; min-height: 52px; align-items: center; justify-content: space-between; gap: 12px; }
.line-editor h3 { margin: 0; color: #2b3f45; font-size: 13px; }
.line-editor p { margin: 3px 0 0; color: #65777d; font-size: 11px; }
.line-editor__row { display: grid; grid-template-columns: 116px 122px 132px minmax(140px, 1fr) 92px 106px auto; gap: 8px; padding: 9px 0; border-top: 1px solid #edf0f1; }
.line-editor__row .el-input-number { width: 100%; }
.money-summary { display: grid; gap: 4px; margin-bottom: 16px; padding: 11px 13px; border: 1px solid #dce3e5; background: #f7f9f9; }
.money-summary span, .money-summary em { color: #65777d; font-size: 10px; font-style: normal; overflow-wrap: anywhere; }
.money-summary strong { color: #263b40; font-size: 14px; }
@media (max-width: 820px) {
  .line-editor__row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .line-editor__row > :nth-child(4) { grid-column: 1 / -1; }
}
</style>
