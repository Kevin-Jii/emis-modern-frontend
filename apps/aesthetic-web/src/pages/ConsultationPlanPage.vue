<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElForm, ElFormItem, ElInput, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag, ElMessage} from 'element-plus';
import {Check, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  completeConsultation,
  listConsultations,
  listEligibleConsultationAppointments,
  saveConsultation,
  type AestheticApiContext,
  type AestheticAppointment,
  type AestheticPermissions,
  type ConsultationInput,
  type ConsultationPlan
} from '../api/aesthetic-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {isSelectedId} from '../form-selection';

type ConsultationDraft = Omit<ConsultationInput, 'customerId' | 'appointmentId' | 'consultantUserId'> & {
  customerId?: number;
  appointmentId?: number;
  consultantUserId?: number;
};

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<ConsultationPlan[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const drawerOpen = ref(false);
const filters = reactive({keyword: '', status: ''});
const form = reactive<ConsultationDraft>({consultationNo: '', customerId: undefined, appointmentId: undefined, consultantUserId: undefined, needsSummary: '', contraindications: '', recommendation: ''});
const appointmentOptions = ref<AestheticAppointment[]>([]);
const appointmentsLoading = ref(false);
const appointmentError = ref('');
const completingId = ref(0);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);
const statusLabels: Record<string, string> = {DRAFT: '草稿', COMPLETED: '已完成'};
const selectedAppointment = computed(() => appointmentOptions.value.find(item => item.appointmentId === form.appointmentId));

function appointmentLabel(appointment: AestheticAppointment) {
  const status = appointment.status === 'ARRIVED' ? '已到店' : '服务中';
  return `${appointment.appointmentNo} · 客户 #${appointment.customerId} · ${status}`;
}

async function loadAppointmentOptions() {
  appointmentsLoading.value = true;
  appointmentError.value = '';
  try {
    appointmentOptions.value = await listEligibleConsultationAppointments(apiContext.value);
  } catch (error) {
    appointmentOptions.value = [];
    appointmentError.value = error instanceof Error ? error.message : '可关联预约加载失败';
  } finally {
    appointmentsLoading.value = false;
  }
}

async function loadConsultations() {
  begin();
  try {
    const result = await listConsultations(apiContext.value, {q: filters.keyword.trim() || undefined, status: filters.status || undefined, page: pageNum.value, pageSize: pageSize.value});
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
    if (result.permissions.create) await loadAppointmentOptions();
    else appointmentOptions.value = [];
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '咨询方案加载失败');
  } finally {
    finish();
  }
}

function openCreate() {
  Object.assign(form, {consultationNo: '', customerId: undefined, appointmentId: undefined, consultantUserId: undefined, needsSummary: '', contraindications: '', recommendation: ''});
  drawerOpen.value = true;
}

function selectAppointment(appointmentId?: number) {
  const appointment = appointmentOptions.value.find(item => item.appointmentId === appointmentId);
  form.customerId = appointment?.customerId;
  const consultantUserId = Number(appointment?.consultantUserId);
  form.consultantUserId = isSelectedId(consultantUserId) ? consultantUserId : undefined;
}

async function submitConsultation() {
  const appointment = selectedAppointment.value;
  const {customerId, appointmentId, consultantUserId} = form;
  if (!form.consultationNo.trim() || !appointment || !isSelectedId(customerId) || !isSelectedId(appointmentId) || !isSelectedId(consultantUserId) || !form.needsSummary.trim()) {
    ElMessage.warning('请选择可关联预约并填写咨询编号和客户诉求');
    return;
  }
  isSubmitting.value = true;
  try {
    const input: ConsultationInput = {...form, customerId, appointmentId, consultantUserId, consultationNo: form.consultationNo.trim(), needsSummary: form.needsSummary.trim()};
    await saveConsultation(apiContext.value, input);
    ElMessage.success('咨询记录已创建');
    drawerOpen.value = false;
    await loadConsultations();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '咨询方案保存失败');
  } finally {
    isSubmitting.value = false;
  }
}

async function markCompleted(value: unknown) {
  const row = value as ConsultationPlan;
  if (row.status !== 'DRAFT') return;
  completingId.value = row.consultationId;
  try {
    await completeConsultation(apiContext.value, row.consultationId, row.version);
    ElMessage.success('咨询已完成');
    await loadConsultations();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '咨询完成失败');
  } finally {
    completingId.value = 0;
  }
}

onMounted(loadConsultations);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="咨询与方案" description="记录客户诉求、禁忌信息和治疗建议；完成咨询后可建立治疗方案。" :meta="`${total} 条咨询`">
      <template #actions><ElButton :icon="Refresh" circle title="刷新咨询" @click="loadConsultations" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新建咨询</ElButton></template>
    </PageHeader>
    <section class="filter-bar"><ElInput v-model="filters.keyword" clearable placeholder="咨询编号或客户诉求" :prefix-icon="Search" @keyup.enter="loadConsultations" /><ElSelect v-model="filters.status" clearable placeholder="咨询状态"><ElOption label="草稿" value="DRAFT" /><ElOption label="已完成" value="COMPLETED" /></ElSelect><div class="filter-actions"><ElButton type="primary" @click="loadConsultations">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无咨询记录" empty-description="完成首次咨询后在此建立可追踪的治疗建议。" @retry="loadConsultations">
      <section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="consultationId" stripe>
        <ElTableColumn prop="consultationNo" label="咨询编号" min-width="130" />
        <ElTableColumn label="客户" min-width="110"><template #default="scope">客户 #{{ scope.row.customerId }}</template></ElTableColumn>
        <ElTableColumn prop="needsSummary" label="核心诉求" min-width="220" show-overflow-tooltip />
        <ElTableColumn prop="recommendation" label="治疗建议" min-width="220" show-overflow-tooltip />
        <ElTableColumn label="咨询师" min-width="100"><template #default="scope">员工 #{{ scope.row.consultantUserId }}</template></ElTableColumn>
        <ElTableColumn label="状态" width="96"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'COMPLETED' ? 'success' : 'warning'">{{ statusLabels[scope.row.status] || scope.row.status }}</ElTag></template></ElTableColumn>
        <ElTableColumn v-if="permissions?.update" label="操作" width="116" fixed="right"><template #default="scope"><ElButton v-if="scope.row.status === 'DRAFT'" link type="primary" :icon="Check" :loading="completingId === scope.row.consultationId" @click="markCompleted(scope.row)">完成咨询</ElButton></template></ElTableColumn>
      </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadConsultations" /></footer></section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" title="新建咨询记录" width="620px">
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="咨询编号" required><ElInput v-model="form.consultationNo" maxlength="64" /></ElFormItem>
        <ElFormItem label="关联预约" required><ElSelect v-model="form.appointmentId" filterable :loading="appointmentsLoading" no-data-text="暂无可关联预约" @change="selectAppointment"><ElOption v-for="appointment in appointmentOptions" :key="appointment.appointmentId" :label="appointmentLabel(appointment)" :value="appointment.appointmentId" /></ElSelect></ElFormItem>
        <ElFormItem label="客户"><ElInput :model-value="selectedAppointment ? (selectedAppointment.customerName || `客户 #${selectedAppointment.customerId}`) : ''" disabled /></ElFormItem>
        <ElFormItem label="咨询师"><ElInput :model-value="selectedAppointment ? `员工 #${selectedAppointment.consultantUserId}` : ''" disabled /></ElFormItem>
        <ElFormItem label="部门"><ElInput :model-value="selectedAppointment ? (selectedAppointment.departmentName || `部门 #${selectedAppointment.departmentId}`) : ''" disabled /></ElFormItem>
        <ElFormItem label="客户诉求" required class="form-span"><ElInput v-model="form.needsSummary" type="textarea" :rows="3" maxlength="1000" show-word-limit /></ElFormItem>
        <ElFormItem label="禁忌与风险" class="form-span"><ElInput v-model="form.contraindications" type="textarea" :rows="3" maxlength="1000" show-word-limit /></ElFormItem>
        <ElFormItem label="治疗建议" class="form-span"><ElInput v-model="form.recommendation" type="textarea" :rows="4" maxlength="2000" show-word-limit /></ElFormItem>
      </div><p v-if="appointmentError" class="form-hint">{{ appointmentError }}</p><p v-else-if="!appointmentsLoading && !appointmentOptions.length" class="form-hint">当前没有已到店或服务中且尚未建立咨询的预约。</p></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" :disabled="!appointmentOptions.length" @click="submitConsultation">保存咨询</ElButton></template>
    </EmisDrawer>
  </section>
</template>
