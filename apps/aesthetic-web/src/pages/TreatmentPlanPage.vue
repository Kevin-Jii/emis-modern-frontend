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
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {Check, Plus, Refresh, Search, ShoppingCart} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  clinicalActionError,
  createOrder,
  createTreatmentPlan,
  listOrders,
  listTreatmentPlans,
  transitionTreatmentPlan,
  type OrderInput,
  type TreatmentPlan,
  type TreatmentPlanInput,
  type TreatmentPlanItemInput
} from '../api/clinical-api';
import {
  listCatalogItems,
  listConsultations,
  normalizeMoneyInput,
  type AestheticApiContext,
  type AestheticPermissions,
  type CatalogItem,
  type ConsultationPlan
} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string; user?: Record<string, unknown> | null}>();
const apiContext = computed<AestheticApiContext>(() => props);
const rows = ref<TreatmentPlan[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const orderPermissions = ref<AestheticPermissions | null>(null);
const completedConsultations = ref<ConsultationPlan[]>([]);
const catalogOptions = ref<CatalogItem[]>([]);
const packageOptions = ref<CatalogItem[]>([]);
const prerequisitesLoading = ref(false);
const prerequisitesError = ref('');
const filters = reactive({keyword: '', status: ''});
const planDrawerOpen = ref(false);
const orderDrawerOpen = ref(false);
const activePlan = ref<TreatmentPlan | null>(null);
const actionError = ref('');
const actionConflict = ref(false);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();

type ItemDraft = Omit<TreatmentPlanItemInput, 'catalogItemId' | 'packageId' | 'unitPrice'> & {
  catalogItemId?: number;
  packageId?: number;
  unitPrice: string;
};
type OrderItemDraft = ItemDraft & {treatmentPlanItemId: number};
type TreatmentPlanDraft = Omit<TreatmentPlanInput, 'consultationId' | 'appointmentId' | 'customerId' | 'items'> & {
  consultationId?: number;
  appointmentId?: number;
  customerId?: number;
};
const newItem = (): ItemDraft => ({catalogItemId: undefined, packageId: undefined, description: '', quantity: 1, unitPrice: '0.00'});
const planForm = reactive<TreatmentPlanDraft>({
  consultationId: undefined,
  appointmentId: undefined,
  customerId: undefined,
  planNo: '',
  title: '',
  summary: '',
  ownerUserId: 0
});
const planItems = ref<ItemDraft[]>([newItem()]);
const orderForm = reactive({orderNo: ''});
const orderItems = ref<OrderItemDraft[]>([]);

const PLAN_STATUS: Record<string, {label: string; type: 'primary' | 'success' | 'warning' | 'info' | 'danger'}> = {
  DRAFT: {label: '草稿', type: 'info'},
  PROPOSED: {label: '已提交', type: 'warning'},
  ACCEPTED: {label: '客户已接受', type: 'primary'},
  APPROVED: {label: '已批准', type: 'success'},
  REJECTED: {label: '已拒绝', type: 'danger'},
  CANCELLED: {label: '已取消', type: 'info'}
};

function statusMeta(status: string) {
  return PLAN_STATUS[status] || {label: status, type: 'info' as const};
}

function currentUserId() {
  return Number(props.user?.userId || props.user?.id || 0);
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

async function loadPlans() {
  begin();
  clearActionError();
  try {
    const result = await listTreatmentPlans(apiContext.value, {
      q: filters.keyword.trim() || undefined,
      status: filters.status || undefined,
      page: pageNum.value,
      pageSize: pageSize.value
    });
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
    try {
      const orderResult = await listOrders(apiContext.value, {page: 1, pageSize: 1});
      orderPermissions.value = orderResult.permissions;
    } catch {
      orderPermissions.value = null;
    }
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '治疗方案加载失败');
  } finally {
    finish();
  }
}

async function loadAllConsultations() {
  const items: ConsultationPlan[] = [];
  let page = 1;
  do {
    const result = await listConsultations(apiContext.value, {status: 'COMPLETED', page, pageSize: 100});
    items.push(...result.items);
    if (items.length >= result.total || !result.items.length) break;
    page += 1;
  } while (page <= 50);
  return items;
}

async function loadAllCatalog(resourceType: 'TREATMENT_ITEM' | 'PACKAGE') {
  const items: CatalogItem[] = [];
  let page = 1;
  do {
    const result = await listCatalogItems(apiContext.value, {resourceType, page, pageSize: 100});
    items.push(...result.items.filter((item) => item.status === 'ACTIVE'));
    if ((page * result.pageSize) >= result.total || !result.items.length) break;
    page += 1;
  } while (page <= 50);
  return items;
}

async function loadPlanPrerequisites() {
  prerequisitesLoading.value = true;
  prerequisitesError.value = '';
  try {
    const [consultations, catalogs, packages] = await Promise.all([
      loadAllConsultations(),
      loadAllCatalog('TREATMENT_ITEM'),
      loadAllCatalog('PACKAGE')
    ]);
    completedConsultations.value = consultations;
    catalogOptions.value = catalogs;
    packageOptions.value = packages;
  } catch (error) {
    completedConsultations.value = [];
    catalogOptions.value = [];
    packageOptions.value = [];
    prerequisitesError.value = clinicalActionError(error, '方案前置数据加载失败').message;
  } finally {
    prerequisitesLoading.value = false;
  }
}

async function openCreatePlan() {
  Object.assign(planForm, {
    consultationId: undefined,
    appointmentId: undefined,
    customerId: undefined,
    planNo: '',
    title: '',
    summary: '',
    ownerUserId: currentUserId()
  });
  planItems.value = [newItem()];
  clearActionError();
  planDrawerOpen.value = true;
  await loadPlanPrerequisites();
}

function selectConsultation(consultationId?: number) {
  const consultation = completedConsultations.value.find((item) => item.consultationId === Number(consultationId));
  Object.assign(planForm, {
    consultationId: consultation?.consultationId,
    appointmentId: consultation?.appointmentId,
    customerId: consultation?.customerId,
    ownerUserId: currentUserId() || consultation?.consultantUserId || 0
  });
}

function selectCatalogItem(item: ItemDraft, catalogItemId?: number) {
  const catalog = catalogOptions.value.find((option) => option.resourceId === Number(catalogItemId));
  item.catalogItemId = catalog?.resourceId;
  item.description = catalog?.name || '';
  item.unitPrice = catalog?.price || '0.00';
}

function removeItem(items: ItemDraft[], index: number) {
  if (items.length === 1) {
    ElMessage.warning('至少保留一个项目明细');
    return;
  }
  items.splice(index, 1);
}

function normalizedItems(items: ItemDraft[]) {
  return items.map((item) => ({
    catalogItemId: Number(item.catalogItemId),
    packageId: Number(item.packageId || 0),
    description: item.description.trim(),
    quantity: Number(item.quantity),
    unitPrice: normalizeMoneyInput(item.unitPrice)
  }));
}

async function submitPlan() {
  const items = normalizedItems(planItems.value);
  const {customerId, consultationId, appointmentId} = planForm;
  if (!customerId || !consultationId || !appointmentId || !planForm.planNo.trim() || !planForm.title.trim() || !planForm.ownerUserId) {
    ElMessage.warning('请填写客户、咨询记录、预约、方案编号、方案标题和负责人');
    return;
  }
  if (items.some((item) => item.catalogItemId <= 0 || item.quantity <= 0 || !item.unitPrice)) {
    ElMessage.warning('请完整填写每个项目的目录 ID、数量和两位小数价格');
    return;
  }
  clearActionError();
  isSubmitting.value = true;
  try {
    const input: TreatmentPlanInput = {
      ...planForm,
      customerId,
      consultationId,
      appointmentId,
      planNo: planForm.planNo.trim(),
      title: planForm.title.trim(),
      summary: planForm.summary.trim(),
      items: items as TreatmentPlanItemInput[]
    };
    await createTreatmentPlan(apiContext.value, input);
    ElMessage.success('治疗方案已创建');
    planDrawerOpen.value = false;
    await loadPlans();
  } catch (error) {
    setActionError(error, '治疗方案创建失败');
  } finally {
    isSubmitting.value = false;
  }
}

async function transition(value: unknown, status: string) {
  const row = value as TreatmentPlan;
  clearActionError();
  isSubmitting.value = true;
  try {
    await transitionTreatmentPlan(apiContext.value, row.treatmentPlanId, row.version, status);
    ElMessage.success(status === 'APPROVED' ? '治疗方案已批准' : '方案状态已更新');
    await loadPlans();
  } catch (error) {
    setActionError(error, '治疗方案状态更新失败');
  } finally {
    isSubmitting.value = false;
  }
}

function openOrder(value: unknown) {
  const row = value as TreatmentPlan;
  activePlan.value = row;
  orderForm.orderNo = '';
  orderItems.value = (row.items || []).map((item) => ({
    treatmentPlanItemId: item.treatmentPlanItemId,
    catalogItemId: item.catalogItemId,
    packageId: item.packageId,
    description: item.description,
    quantity: item.quantity,
    unitPrice: item.unitPrice
  }));
  if (!orderItems.value.length) {
    ElMessage.error('批准方案缺少可用明细，请刷新后重试');
    return;
  }
  clearActionError();
  orderDrawerOpen.value = true;
}

async function submitOrder() {
  const plan = activePlan.value;
  const items = normalizedItems(orderItems.value);
  if (!plan || !orderForm.orderNo.trim()) {
    ElMessage.warning('请填写订单编号');
    return;
  }
  if (items.some((item) => (item.catalogItemId <= 0 && item.packageId <= 0) || (item.catalogItemId > 0 && item.packageId > 0) || item.quantity <= 0 || !item.unitPrice)) {
    ElMessage.warning('订单明细必须在目录项目或套餐中二选一，并填写有效数量和价格');
    return;
  }
  clearActionError();
  isSubmitting.value = true;
  try {
    const input: OrderInput = {
      customerId: plan.customerId,
      treatmentPlanId: plan.treatmentPlanId,
      orderNo: orderForm.orderNo.trim(),
      items: items.map((item, index) => ({
        treatmentPlanItemId: orderItems.value[index]?.treatmentPlanItemId,
        catalogItemId: item.catalogItemId,
        packageId: item.packageId,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice!
      }))
    };
    await createOrder(apiContext.value, input);
    ElMessage.success('订单已从批准方案生成');
    orderDrawerOpen.value = false;
  } catch (error) {
    setActionError(error, '订单生成失败');
  } finally {
    isSubmitting.value = false;
  }
}

onMounted(loadPlans);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="治疗方案" description="按提交、客户接受和医疗审批顺序推进方案；批准后生成价格快照订单。" :meta="`${total} 份方案`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新治疗方案" @click="loadPlans" />
        <ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreatePlan">新建方案</ElButton>
      </template>
    </PageHeader>

    <ElAlert v-if="actionError && !planDrawerOpen && !orderDrawerOpen" :title="actionConflict ? '业务状态冲突' : '操作失败'" :description="actionError" type="error" show-icon :closable="false" class="clinical-alert" />

    <section class="filter-bar">
      <ElInput v-model="filters.keyword" clearable placeholder="方案编号、标题或客户" :prefix-icon="Search" @keyup.enter="loadPlans" />
      <ElSelect v-model="filters.status" clearable placeholder="方案状态">
        <ElOption v-for="(meta, status) in PLAN_STATUS" :key="status" :label="meta.label" :value="status" />
      </ElSelect>
      <div class="filter-actions"><ElButton type="primary" @click="loadPlans">查询</ElButton></div>
    </section>

    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无治疗方案" empty-description="完成咨询后创建含成交价格快照的治疗方案。" @retry="loadPlans">
      <section class="workspace-section table-section">
        <div class="table-scroll">
          <ElTable :data="rows" row-key="treatmentPlanId" stripe>
            <ElTableColumn prop="planNo" label="方案编号" min-width="140" />
            <ElTableColumn prop="title" label="方案标题" min-width="200" show-overflow-tooltip />
            <ElTableColumn label="客户" min-width="100"><template #default="scope">客户 #{{ scope.row.customerId }}</template></ElTableColumn>
            <ElTableColumn label="状态" width="118"><template #default="scope"><ElTag effect="plain" :type="statusMeta(scope.row.status).type">{{ statusMeta(scope.row.status).label }}</ElTag></template></ElTableColumn>
            <ElTableColumn prop="version" label="版本" width="76" align="center" />
            <ElTableColumn label="业务操作" min-width="260" fixed="right">
              <template #default="scope">
                <ElButton v-if="permissions?.approve && scope.row.status === 'DRAFT'" link type="primary" @click="transition(scope.row, 'PROPOSED')">提交方案</ElButton>
                <ElButton v-if="permissions?.approve && scope.row.status === 'PROPOSED'" link type="primary" @click="transition(scope.row, 'ACCEPTED')">登记客户接受</ElButton>
                <ElButton v-if="permissions?.approve && scope.row.status === 'PROPOSED'" link type="danger" @click="transition(scope.row, 'REJECTED')">登记拒绝</ElButton>
                <ElButton v-if="permissions?.approve && scope.row.status === 'ACCEPTED'" link type="primary" :icon="Check" @click="transition(scope.row, 'APPROVED')">审批通过</ElButton>
                <ElButton v-if="permissions?.approve && ['DRAFT', 'PROPOSED', 'ACCEPTED'].includes(scope.row.status)" link type="danger" @click="transition(scope.row, 'CANCELLED')">取消</ElButton>
                <ElButton v-if="orderPermissions?.create && scope.row.status === 'APPROVED'" link type="primary" :icon="ShoppingCart" @click="openOrder(scope.row)">生成订单</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadPlans" /></footer>
      </section>
    </RequestState>

    <EmisDrawer v-model="planDrawerOpen" title="新建治疗方案" width="760px">
      <ElAlert v-if="actionError" :title="actionConflict ? '方案数据已变化' : '方案保存失败'" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <ElAlert v-if="prerequisitesError" title="前置数据不可用" :description="prerequisitesError" type="error" show-icon :closable="false" class="drawer-alert" />
      <ElForm label-position="top" class="drawer-form">
        <div class="form-grid">
          <ElFormItem label="方案编号" required><ElInput v-model="planForm.planNo" maxlength="64" /></ElFormItem>
          <ElFormItem label="方案标题" required><ElInput v-model="planForm.title" maxlength="120" /></ElFormItem>
          <ElFormItem label="已完成咨询" required class="form-span"><ElSelect v-model="planForm.consultationId" filterable :loading="prerequisitesLoading" placeholder="选择已完成且已关联预约的咨询记录" @change="selectConsultation"><ElOption v-for="consultation in completedConsultations" :key="consultation.consultationId" :label="`${consultation.consultationNo} / 客户 #${consultation.customerId} / 预约 #${consultation.appointmentId}`" :value="consultation.consultationId" :disabled="!consultation.appointmentId" /></ElSelect></ElFormItem>
          <ElFormItem label="客户" required><ElInput :model-value="planForm.customerId ? `客户 #${planForm.customerId}` : ''" disabled /></ElFormItem>
          <ElFormItem label="预约" required><ElInput :model-value="planForm.appointmentId ? `预约 #${planForm.appointmentId}` : ''" disabled /></ElFormItem>
          <ElFormItem label="负责人用户 ID" required><ElInputNumber v-model="planForm.ownerUserId" :min="1" disabled /></ElFormItem>
          <ElFormItem label="方案摘要" class="form-span"><ElInput v-model="planForm.summary" type="textarea" :rows="3" maxlength="1000" show-word-limit /></ElFormItem>
        </div>
      </ElForm>
      <section class="line-editor" aria-labelledby="plan-items-title">
        <header><div><h3 id="plan-items-title">方案明细</h3><p>目录项目必填；套餐 ID 仅在该项目属于套餐时填写。</p></div><ElButton :icon="Plus" @click="planItems.push(newItem())">添加明细</ElButton></header>
        <div v-for="(item, index) in planItems" :key="index" class="line-editor__row">
          <ElSelect v-model="item.catalogItemId" filterable placeholder="治疗项目" @change="selectCatalogItem(item, item.catalogItemId)"><ElOption v-for="catalog in catalogOptions" :key="catalog.resourceId" :label="`${catalog.name} / ${catalog.code}`" :value="catalog.resourceId" /></ElSelect>
          <ElSelect v-model="item.packageId" clearable filterable placeholder="关联套餐"><ElOption v-for="pack in packageOptions" :key="pack.resourceId" :label="`${pack.name} / ${pack.code}`" :value="pack.resourceId" /></ElSelect>
          <ElInput v-model="item.description" placeholder="项目说明" maxlength="240" />
          <ElInputNumber v-model="item.quantity" :min="1" :max="999" />
          <ElInput v-model="item.unitPrice" inputmode="decimal" placeholder="0.00" />
          <ElButton type="danger" plain @click="removeItem(planItems, index)">移除</ElButton>
        </div>
      </section>
      <template #footer><ElButton @click="planDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" :disabled="prerequisitesLoading || !!prerequisitesError" @click="submitPlan">保存方案</ElButton></template>
    </EmisDrawer>

    <EmisDrawer v-model="orderDrawerOpen" title="从方案生成订单" width="760px">
      <ElAlert v-if="actionError" :title="actionConflict ? '方案或订单状态已变化' : '订单生成失败'" :description="actionError" type="error" show-icon :closable="false" class="drawer-alert" />
      <section v-if="activePlan" class="clinical-summary"><div><span>方案</span><strong>{{ activePlan.planNo }} · {{ activePlan.title }}</strong></div><div><span>客户</span><strong>客户 #{{ activePlan.customerId }}</strong></div><div><span>方案版本</span><strong>v{{ activePlan.version }}</strong></div></section>
      <ElForm label-position="top"><ElFormItem label="订单编号" required><ElInput v-model="orderForm.orderNo" maxlength="64" /></ElFormItem></ElForm>
      <section class="line-editor" aria-labelledby="order-items-title">
        <header><div><h3 id="order-items-title">订单价格快照</h3><p>明细来自已批准方案，可调整成交说明、数量和价格，业务关联保持不变。</p></div></header>
        <div v-for="(item, index) in orderItems" :key="index" class="line-editor__row">
          <ElInputNumber v-model="item.catalogItemId" :min="0" placeholder="目录 ID" disabled />
          <ElInputNumber v-model="item.packageId" :min="0" placeholder="套餐 ID" disabled />
          <ElInput v-model="item.description" placeholder="成交说明" maxlength="240" />
          <ElInputNumber v-model="item.quantity" :min="1" :max="999" />
          <ElInput v-model="item.unitPrice" inputmode="decimal" placeholder="0.00" />
          <span class="line-reference">方案明细 #{{ item.treatmentPlanItemId }}</span>
        </div>
      </section>
      <template #footer><ElButton @click="orderDrawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitOrder">生成订单</ElButton></template>
    </EmisDrawer>
  </section>
</template>

<style scoped>
.clinical-alert { margin-bottom: 12px; }
.drawer-alert { margin-bottom: 16px; }
.line-editor { margin-top: 4px; border-top: 1px solid #dce3e5; }
.line-editor header { display: flex; min-height: 52px; align-items: center; justify-content: space-between; gap: 12px; }
.line-editor h3 { margin: 0; color: #2b3f45; font-size: 13px; }
.line-editor p { margin: 3px 0 0; color: #65777d; font-size: 11px; }
.line-editor__row { display: grid; grid-template-columns: 128px 128px minmax(160px, 1fr) 100px 112px auto; gap: 8px; padding: 9px 0; border-top: 1px solid #edf0f1; }
.line-editor__row .el-input-number { width: 100%; }
.line-reference { align-self: center; color: #65777d; font-size: 11px; white-space: nowrap; }
.clinical-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-bottom: 16px; border: 1px solid #dce3e5; }
.clinical-summary div { display: grid; gap: 4px; padding: 10px 12px; border-right: 1px solid #e5eaec; }
.clinical-summary div:last-child { border-right: 0; }
.clinical-summary span { color: #65777d; font-size: 10px; }
.clinical-summary strong { overflow-wrap: anywhere; color: #263b40; font-size: 12px; }
@media (max-width: 800px) {
  .line-editor__row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .line-editor__row > :nth-child(3) { grid-column: 1 / -1; }
  .clinical-summary { grid-template-columns: minmax(0, 1fr); }
  .clinical-summary div { border-right: 0; border-bottom: 1px solid #e5eaec; }
}
</style>
