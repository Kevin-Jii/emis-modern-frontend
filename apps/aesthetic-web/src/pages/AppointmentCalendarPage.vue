<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ElButton, ElCalendar, ElDatePicker, ElForm, ElFormItem, ElInput, ElMessage,
  ElOption, ElSelect, ElTag
} from 'element-plus';
import {Check, Plus, Refresh} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  createAppointment,
  listAllAppointments,
  listAllCustomers,
  type AestheticApiContext,
  type AestheticAppointment,
  type AestheticCustomer,
  type AestheticPermissions,
  type AppointmentInput
} from '../api/aesthetic-api';
import {
  listAllResourceOptions,
  listAllWorkSchedules,
  scheduleCovers,
  transitionAppointment,
  type ResourceOption,
  type WorkSchedule
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime, shanghaiLocalDateTime, shanghaiMonthRange} from '../business-date';

type AppointmentRow = AestheticAppointment & {version?: number};
type ResourceType = ResourceOption['type'];

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const calendarDate = ref(new Date());
const selectedDate = ref(shanghaiBusinessDate());
const appointmentStatus = ref('');
const rows = ref<AppointmentRow[]>([]);
const customers = ref<AestheticCustomer[]>([]);
const resources = ref<ResourceOption[]>([]);
const schedules = ref<WorkSchedule[]>([]);
const permissions = ref<AestheticPermissions | null>(null);
const drawerOpen = ref(false);
const resourcesLoading = ref(false);
const customersLoading = ref(false);
const transitioningId = ref(0);
const selectedResources = reactive<Record<ResourceType, number | undefined>>({STAFF: undefined, ROOM: undefined, EQUIPMENT: undefined});
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const form = reactive<AppointmentInput>({
  appointmentNo: '', customerId: 0, appointmentType: 'CONSULTATION', scheduledStart: '', scheduledEnd: '',
  consultantUserId: 0, departmentId: 0, notes: '', resourceIds: []
});
const apiContext = computed<AestheticApiContext>(() => props);
const selectedRows = computed(() => rows.value.filter((row) => appointmentLocalDateTime(row).slice(0, 10) === selectedDate.value));
const hasAppointmentWindow = computed(() => Boolean(form.scheduledStart && form.scheduledEnd && form.scheduledStart < form.scheduledEnd));
const nextStatus = {REQUESTED: 'CONFIRMED', CONFIRMED: 'ARRIVED', ARRIVED: 'IN_SERVICE', IN_SERVICE: 'COMPLETED'} as const;
const statusLabels: Record<string, string> = {
  REQUESTED: '待确认', CONFIRMED: '已确认', ARRIVED: '已到店', IN_SERVICE: '服务中', COMPLETED: '已完成'
};

function monthRange(date: Date) {
  return shanghaiMonthRange(date);
}

function dayCount(day: string) {
  return rows.value.filter((row) => appointmentLocalDateTime(row).slice(0, 10) === day).length;
}

function appointmentLocalDateTime(row: AppointmentRow) {
  return shanghaiLocalDateTime(row.scheduledStart);
}

function resourceOptions(type: ResourceType) {
  return resources.value.filter((resource) => resource.type === type && resource.status === 'ACTIVE' && schedules.value.some((schedule) => {
    const departmentMatches = !resource.departmentId || !form.departmentId || resource.departmentId === form.departmentId;
    return departmentMatches && schedule.resourceId === resource.resourceId && scheduleCovers(schedule, form.scheduledStart, form.scheduledEnd);
  }));
}

function nextStatusFor(row: AppointmentRow) {
  return nextStatus[row.status as keyof typeof nextStatus];
}

async function loadAppointments() {
  begin();
  try {
    const result = await listAllAppointments(apiContext.value, {
      ...monthRange(calendarDate.value), status: appointmentStatus.value || undefined
    });
    rows.value = result.items as AppointmentRow[];
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    fail(error, '预约日历加载失败');
  } finally {
    finish();
  }
}

async function loadResourceAvailability() {
  resourcesLoading.value = true;
  try {
    const [resourcePage, schedulePage] = await Promise.all([
      listAllResourceOptions(apiContext.value, {status: 'ACTIVE'}),
      listAllWorkSchedules(apiContext.value, {status: 'AVAILABLE'})
    ]);
    resources.value = resourcePage.items;
    schedules.value = schedulePage.items;
  } catch (error) {
    resources.value = [];
    schedules.value = [];
    ElMessage.error(error instanceof Error ? error.message : '预约资源可用性加载失败');
  } finally {
    resourcesLoading.value = false;
  }
}

async function loadCustomerOptions() {
  customersLoading.value = true;
  try {
    const result = await listAllCustomers(apiContext.value, {status: 'ACTIVE'});
    customers.value = result.items;
  } catch (error) {
    customers.value = [];
    ElMessage.error(error instanceof Error ? error.message : '客户候选加载失败');
  } finally {
    customersLoading.value = false;
  }
}

function selectDate(day: string) {
  selectedDate.value = day;
}

function openCreate() {
  Object.assign(form, {
    appointmentNo: '', customerId: 0, appointmentType: 'CONSULTATION',
    scheduledStart: `${selectedDate.value} 09:00:00`, scheduledEnd: `${selectedDate.value} 09:30:00`,
    consultantUserId: 0, departmentId: 0, notes: '', resourceIds: []
  });
  Object.assign(selectedResources, {STAFF: undefined, ROOM: undefined, EQUIPMENT: undefined});
  drawerOpen.value = true;
  void Promise.all([loadCustomerOptions(), loadResourceAvailability()]);
}

function clearResourceSelection() {
  Object.assign(selectedResources, {STAFF: undefined, ROOM: undefined, EQUIPMENT: undefined});
}

async function submitAppointment() {
  const resourceIds = [selectedResources.STAFF, selectedResources.ROOM, selectedResources.EQUIPMENT].filter((id): id is number => Boolean(id));
  if (!form.appointmentNo.trim() || !form.customerId || !form.consultantUserId || !form.departmentId || !hasAppointmentWindow.value || resourceIds.length !== 3) {
    ElMessage.warning('请完整填写客户、咨询师、部门、时间，并选择可用的人员、房间和设备');
    return;
  }
  isSubmitting.value = true;
  try {
    await createAppointment(apiContext.value, {
      ...form,
      appointmentNo: form.appointmentNo.trim(),
      scheduledStart: shanghaiDateTime(form.scheduledStart),
      scheduledEnd: shanghaiDateTime(form.scheduledEnd),
      resourceIds
    });
    ElMessage.success('预约已创建并锁定三类资源');
    drawerOpen.value = false;
    await loadAppointments();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '预约创建失败');
  } finally {
    isSubmitting.value = false;
  }
}

async function advanceAppointment(row: AppointmentRow) {
  const status = nextStatusFor(row);
  if (!status || !row.version) {
    ElMessage.warning(row.version ? '当前预约已到最终状态' : '预约缺少版本信息，请刷新后重试');
    return;
  }
  transitioningId.value = row.appointmentId;
  try {
    await transitionAppointment(apiContext.value, row.appointmentId, row.version, status);
    ElMessage.success(`预约状态已更新为${statusLabels[status]}`);
    await loadAppointments();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '预约状态更新失败');
  } finally {
    transitioningId.value = 0;
  }
}

watch(calendarDate, loadAppointments);
watch(() => [form.scheduledStart, form.scheduledEnd], clearResourceSelection);
watch(() => selectedResources.STAFF, (resourceId) => {
  const staff = resources.value.find(resource => resource.resourceId === resourceId && resource.type === 'STAFF');
  form.consultantUserId = staff?.externalUserId || 0;
  form.departmentId = staff?.departmentId || 0;
});
onMounted(loadAppointments);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="预约日历" description="按日期协调人员、房间和设备，并按合法状态推进到店服务。" :meta="`${rows.length} 条月度预约`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新预约" @click="loadAppointments" />
        <ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新建预约</ElButton>
      </template>
    </PageHeader>
    <section class="filter-bar compact-filter">
      <ElSelect v-model="appointmentStatus" clearable placeholder="预约状态" @change="loadAppointments">
        <ElOption v-for="(label, status) in statusLabels" :key="status" :label="label" :value="status" />
      </ElSelect>
      <div class="filter-actions"><ElButton type="primary" @click="loadAppointments">查询</ElButton></div>
    </section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" @retry="loadAppointments">
      <div class="calendar-workspace">
        <section class="workspace-section calendar-panel">
          <ElCalendar v-model="calendarDate">
            <template #date-cell="{data}">
              <button type="button" class="calendar-day" :class="{'is-selected': data.day === selectedDate}" @click.stop="selectDate(data.day)">
                <span>{{ data.day.slice(-2) }}</span><strong v-if="dayCount(data.day)">{{ dayCount(data.day) }} 项</strong>
              </button>
            </template>
          </ElCalendar>
        </section>
        <section class="workspace-section agenda-panel">
          <header class="section-heading"><h2>{{ selectedDate }} 日程</h2><span>{{ selectedRows.length }} 项</span></header>
          <div v-if="selectedRows.length" class="agenda-list">
            <article v-for="appointment in selectedRows" :key="appointment.appointmentId">
              <time>{{ appointmentLocalDateTime(appointment).slice(11, 16) }}</time>
              <div>
                <strong>{{ appointment.customerName || `客户 #${appointment.customerId}` }}</strong>
                <span>{{ appointment.departmentName || appointment.appointmentType || appointment.appointmentNo }} · {{ appointment.providerName || '多资源预约' }}</span>
              </div>
              <div class="agenda-status">
                <ElTag effect="plain">{{ statusLabels[appointment.status] || appointment.status }}</ElTag>
                <ElButton
                  v-if="permissions?.update && nextStatusFor(appointment)"
                  link type="primary" :icon="Check" :loading="transitioningId === appointment.appointmentId"
                  :disabled="!appointment.version" @click="advanceAppointment(appointment)"
                >{{ statusLabels[nextStatusFor(appointment)!] }}</ElButton>
              </div>
            </article>
          </div>
          <div v-else class="inline-empty">当日暂无预约安排</div>
          <ElButton v-if="permissions?.create" class="agenda-create" :icon="Plus" @click="openCreate">在此日期新增预约</ElButton>
        </section>
      </div>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" title="新建多资源预约" width="620px">
      <ElForm label-position="top" class="drawer-form">
        <div class="form-grid">
          <ElFormItem label="预约编号" required><ElInput v-model="form.appointmentNo" maxlength="64" /></ElFormItem>
          <ElFormItem label="预约客户" required>
            <ElSelect v-model="form.customerId" filterable :loading="customersLoading" placeholder="选择有效客户">
              <ElOption v-for="customer in customers" :key="customer.customerId" :label="`${customer.fullName} · ${customer.customerNo} · ${customer.mobile || '未登记手机'}`" :value="customer.customerId" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="预约类型"><ElSelect v-model="form.appointmentType"><ElOption label="到院咨询" value="CONSULTATION" /><ElOption label="治疗执行" value="TREATMENT" /><ElOption label="复诊" value="REVIEW" /></ElSelect></ElFormItem>
          <ElFormItem label="人员归属" required class="form-span"><ElInput :model-value="form.consultantUserId ? `平台用户 #${form.consultantUserId} · 部门 #${form.departmentId}` : '请先选择人员资源'" disabled /></ElFormItem>
          <ElFormItem label="开始时间" required><ElDatePicker v-model="form.scheduledStart" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem>
          <ElFormItem label="结束时间" required><ElDatePicker v-model="form.scheduledEnd" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem>
          <ElFormItem label="人员资源" required>
            <ElSelect v-model="selectedResources.STAFF" :loading="resourcesLoading" :disabled="!hasAppointmentWindow" placeholder="选择在岗人员">
              <ElOption v-for="item in resourceOptions('STAFF')" :key="item.resourceId" :label="`${item.name} · ${item.resourceCode}`" :value="item.resourceId" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="房间资源" required>
            <ElSelect v-model="selectedResources.ROOM" :loading="resourcesLoading" :disabled="!hasAppointmentWindow" placeholder="选择可用房间">
              <ElOption v-for="item in resourceOptions('ROOM')" :key="item.resourceId" :label="`${item.name} · ${item.resourceCode}`" :value="item.resourceId" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="设备资源" required>
            <ElSelect v-model="selectedResources.EQUIPMENT" :loading="resourcesLoading" :disabled="!hasAppointmentWindow" placeholder="选择可用设备">
              <ElOption v-for="item in resourceOptions('EQUIPMENT')" :key="item.resourceId" :label="`${item.name} · ${item.resourceCode}`" :value="item.resourceId" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="预约备注" class="form-span"><ElInput v-model="form.notes" type="textarea" :rows="3" maxlength="500" show-word-limit /></ElFormItem>
        </div>
      </ElForm>
      <p v-if="hasAppointmentWindow && !resourcesLoading && (!resourceOptions('STAFF').length || !resourceOptions('ROOM').length || !resourceOptions('EQUIPMENT').length)" class="resource-warning">
        当前时段未同时满足人员、房间和设备排班，请先在资源排班中补齐可用时段。
      </p>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitAppointment">锁定资源并保存</ElButton></template>
    </EmisDrawer>
  </section>
</template>
