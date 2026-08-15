<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {Check, EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {listVisitReceptions, saveVisitReception, type VisitReception, type VisitReceptionInput} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime} from '../business-date';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<VisitReception[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const status = ref('');
const drawerOpen = ref(false);
const editing = ref<VisitReception | null>(null);
const transitioningId = ref(0);
const form = reactive<VisitReceptionInput>({receptionNo: '', customerId: 0, customerServiceRelationId: 0, serviceStoreId: 0, appointmentId: undefined, externalReceptionistUserId: 0, externalDepartmentId: undefined, arrivedAt: '', completedAt: undefined, status: 'WAITING', notes: ''});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const statusLabels: Record<string, string> = {WAITING: '待接待', IN_SERVICE: '服务中', COMPLETED: '已完成', CANCELLED: '已取消'};
const nextStatus = {WAITING: 'IN_SERVICE', IN_SERVICE: 'COMPLETED'} as const;

function defaultDateTime() {
  return `${shanghaiBusinessDate()} 09:00:00`;
}

function pickerDateTime(value?: string) {
  return value ? value.replace('T', ' ').slice(0, 19) : undefined;
}

function apiDateTime(value?: string) {
  return value ? shanghaiDateTime(value) : undefined;
}

function toInput(row: VisitReception): VisitReceptionInput {
  return {
    receptionNo: row.receptionNo, customerId: row.customerId, customerServiceRelationId: row.customerServiceRelationId,
    serviceStoreId: row.serviceStoreId, appointmentId: row.appointmentId, externalReceptionistUserId: row.externalReceptionistUserId,
    externalDepartmentId: row.externalDepartmentId, arrivedAt: row.arrivedAt, completedAt: row.completedAt,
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

function openCreate() {
  editing.value = null;
  Object.assign(form, {receptionNo: '', customerId: 0, customerServiceRelationId: 0, serviceStoreId: 0, appointmentId: undefined, externalReceptionistUserId: 0, externalDepartmentId: undefined, arrivedAt: defaultDateTime(), completedAt: undefined, status: 'WAITING', notes: ''});
  drawerOpen.value = true;
}

function openEdit(row: unknown) {
  const reception = row as VisitReception;
  editing.value = reception;
  Object.assign(form, {...toInput(reception), arrivedAt: pickerDateTime(reception.arrivedAt), completedAt: pickerDateTime(reception.completedAt)});
  drawerOpen.value = true;
}

async function submitReception() {
  if (!form.receptionNo.trim() || !form.customerId || !form.customerServiceRelationId || !form.serviceStoreId || !form.externalReceptionistUserId || !form.arrivedAt || (form.status === 'COMPLETED' && !form.completedAt)) {
    ElMessage.warning('请填写接待编号、客户、服务关系、门店、接待人和到店时间；完成时必须填写完成时间');
    return;
  }
  isSubmitting.value = true;
  try {
    await saveVisitReception(apiContext.value, {...form, receptionNo: form.receptionNo.trim(), arrivedAt: apiDateTime(form.arrivedAt)!, completedAt: form.status === 'COMPLETED' ? apiDateTime(form.completedAt) : undefined, notes: form.notes?.trim()}, editing.value || undefined);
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

onMounted(loadReceptions);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="到店接待" description="记录本次服务门店和临时接待人，按待接待、服务中、已完成推进现场工作。" :meta="`${total} 条接待`">
      <template #actions><ElButton :icon="Refresh" circle title="刷新接待" @click="loadReceptions" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">登记到店</ElButton></template>
    </PageHeader>
    <section class="filter-bar"><ElInput v-model="keyword" clearable placeholder="接待编号或客户 ID" :prefix-icon="Search" @keyup.enter="search" /><ElSelect v-model="status" clearable placeholder="接待状态"><ElOption v-for="(label, value) in statusLabels" :key="value" :label="label" :value="value" /></ElSelect><div class="filter-actions"><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无到店接待" empty-description="客户签到后登记本次服务门店和接待管家。" @retry="loadReceptions">
      <section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="visitReceptionId" stripe>
        <ElTableColumn prop="receptionNo" label="接待编号" min-width="140" /><ElTableColumn label="客户" min-width="105"><template #default="scope">客户 #{{ scope.row.customerId }}</template></ElTableColumn>
        <ElTableColumn label="服务门店" min-width="105"><template #default="scope">门店 #{{ scope.row.serviceStoreId }}</template></ElTableColumn><ElTableColumn label="接待管家" min-width="120"><template #default="scope">员工 #{{ scope.row.externalReceptionistUserId }}</template></ElTableColumn>
        <ElTableColumn prop="arrivedAt" label="到店时间" min-width="170" /><ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'COMPLETED' ? 'success' : scope.row.status === 'CANCELLED' ? 'info' : 'warning'">{{ statusLabels[scope.row.status] || scope.row.status }}</ElTag></template></ElTableColumn>
        <ElTableColumn v-if="permissions?.update" label="操作" min-width="180" fixed="right"><template #default="scope"><ElButton link :icon="EditPen" @click="openEdit(scope.row)">编辑</ElButton><ElButton v-if="nextReceptionStatus(scope.row)" link type="primary" :icon="Check" :loading="transitioningId === scope.row.visitReceptionId" @click="advanceReception(scope.row)">{{ statusLabels[nextReceptionStatus(scope.row)!] }}</ElButton></template></ElTableColumn>
      </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadReceptions" /></footer></section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="editing ? '编辑接待记录' : '登记客户到店'" width="620px">
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="接待编号" required><ElInput v-model="form.receptionNo" :disabled="Boolean(editing)" maxlength="64" /></ElFormItem><ElFormItem label="客户 ID" required><ElInputNumber v-model="form.customerId" :disabled="Boolean(editing)" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="客户服务关系 ID" required><ElInputNumber v-model="form.customerServiceRelationId" :disabled="Boolean(editing)" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="本次服务门店 ID" required><ElInputNumber v-model="form.serviceStoreId" :disabled="Boolean(editing)" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="预约 ID"><ElInputNumber v-model="form.appointmentId" :disabled="Boolean(editing)" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="接待员工用户 ID" required><ElInputNumber v-model="form.externalReceptionistUserId" :disabled="Boolean(editing)" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="接待部门 ID"><ElInputNumber v-model="form.externalDepartmentId" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="form.status"><ElOption v-for="(label, value) in statusLabels" :key="value" :label="label" :value="value" /></ElSelect></ElFormItem>
        <ElFormItem label="到店时间" required><ElDatePicker v-model="form.arrivedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem v-if="form.status === 'COMPLETED'" label="完成时间" required><ElDatePicker v-model="form.completedAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem>
        <ElFormItem label="接待备注" class="form-span"><ElInput v-model="form.notes" type="textarea" :rows="3" maxlength="1000" show-word-limit /></ElFormItem>
      </div></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitReception">保存接待</ElButton></template>
    </EmisDrawer>
  </section>
</template>
