<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElPagination, ElSelect, ElSwitch, ElTable, ElTableColumn, ElTabs, ElTabPane, ElTag, ElTimePicker} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {
  listAllShiftDefinitions, listAllStores, listEmployeeSchedules, listShiftDefinitions, saveEmployeeSchedule, saveShiftDefinition,
  type AestheticStore, type EmployeeSchedule, type EmployeeScheduleInput, type ShiftDefinition, type ShiftDefinitionInput
} from '../api/operations-api';
import {searchProjectDirectoryUsers, type ProjectDirectoryUser} from '../api/platform-directory-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime, shanghaiLocalDateTime} from '../business-date';
import {isSelectedId} from '../form-selection';

type ScheduleTab = 'SHIFT' | 'EMPLOYEE';
type ShiftDefinitionDraft = Omit<ShiftDefinitionInput, 'aestheticStoreId'> & {aestheticStoreId?: number};
type EmployeeScheduleDraft = Omit<EmployeeScheduleInput, 'aestheticStoreId' | 'shiftDefinitionId' | 'externalEmployeeUserId'> & {
  aestheticStoreId?: number;
  shiftDefinitionId?: number;
  externalEmployeeUserId?: number;
};

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const activeTab = ref<ScheduleTab>('SHIFT');
const shifts = ref<ShiftDefinition[]>([]);
const employeeSchedules = ref<EmployeeSchedule[]>([]);
const storeOptions = ref<AestheticStore[]>([]);
const shiftOptions = ref<ShiftDefinition[]>([]);
const userOptions = ref<ProjectDirectoryUser[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const status = ref('');
const drawerOpen = ref(false);
const editingShift = ref<ShiftDefinition | null>(null);
const editingEmployeeSchedule = ref<EmployeeSchedule | null>(null);
const usersLoading = ref(false);
const userOptionsError = ref('');
const shiftForm = reactive<ShiftDefinitionDraft>({aestheticStoreId: undefined, shiftCode: '', shiftName: '', startTime: '09:00', endTime: '18:00', spansNextDay: false, status: 'ACTIVE'});
const employeeForm = reactive<EmployeeScheduleDraft>({aestheticStoreId: undefined, shiftDefinitionId: undefined, externalEmployeeUserId: undefined, externalDepartmentId: undefined, scheduleDate: shanghaiBusinessDate(), scheduledStart: '', scheduledEnd: '', status: 'SCHEDULED'});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const employeeStatusOptions = computed(() => {
  if (!editingEmployeeSchedule.value) return ['SCHEDULED'];
  return editingEmployeeSchedule.value.status === 'CANCELLED' ? ['CANCELLED'] : ['SCHEDULED', 'CANCELLED'];
});
const activeStores = computed(() => storeOptions.value.filter(item => item.status === 'ACTIVE'));
const availableEmployeeShifts = computed(() => shiftOptions.value.filter(item => item.status === 'ACTIVE' && item.aestheticStoreId === employeeForm.aestheticStoreId));
const selectedEmployeeUser = computed(() => userOptions.value.find(item => item.userId === employeeForm.externalEmployeeUserId));

function storeName(storeId: number) {
  return storeOptions.value.find(item => item.aestheticStoreId === storeId)?.storeName || `门店 #${storeId}`;
}

function shiftName(shiftId: number) {
  const shift = shiftOptions.value.find(item => item.shiftDefinitionId === shiftId);
  return shift ? `${shift.shiftName} · ${shift.startTime.slice(0, 5)}-${shift.endTime.slice(0, 5)}` : `班次 #${shiftId}`;
}

function userName(userId: number) {
  const user = userOptions.value.find(item => item.userId === userId);
  return user ? `${user.realName || user.userName} · ${user.employeeNo}` : `员工 #${userId}`;
}

async function searchUsers(query = '') {
  usersLoading.value = true;
  userOptionsError.value = '';
  try {
    userOptions.value = await searchProjectDirectoryUsers(apiContext.value, query);
  } catch (error) {
    userOptions.value = [];
    userOptionsError.value = error instanceof Error ? error.message : '平台人员加载失败';
  } finally {
    usersLoading.value = false;
  }
}

async function loadDirectoryOptions() {
  const [stores, allShifts] = await Promise.all([
    listAllStores(apiContext.value),
    listAllShiftDefinitions(apiContext.value)
  ]);
  storeOptions.value = stores.items;
  shiftOptions.value = allShifts.items;
  await searchUsers();
}

function pickerDateTime(value?: string) {
  return shanghaiLocalDateTime(value);
}

function addDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function loadSchedules() {
  begin();
  try {
    const query = {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value};
    const [result] = await Promise.all([
      activeTab.value === 'SHIFT' ? listShiftDefinitions(apiContext.value, query) : listEmployeeSchedules(apiContext.value, query),
      loadDirectoryOptions()
    ]);
    if (activeTab.value === 'SHIFT') shifts.value = result.items as ShiftDefinition[];
    else employeeSchedules.value = result.items as EmployeeSchedule[];
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    shifts.value = [];
    employeeSchedules.value = [];
    total.value = 0;
    fail(error, '排班数据加载失败');
  } finally {
    finish();
  }
}

function openCreate() {
  editingShift.value = null;
  editingEmployeeSchedule.value = null;
  if (activeTab.value === 'SHIFT') Object.assign(shiftForm, {aestheticStoreId: undefined, shiftCode: '', shiftName: '', startTime: '09:00', endTime: '18:00', spansNextDay: false, status: 'ACTIVE'});
  else Object.assign(employeeForm, {aestheticStoreId: undefined, shiftDefinitionId: undefined, externalEmployeeUserId: undefined, externalDepartmentId: undefined, scheduleDate: shanghaiBusinessDate(), scheduledStart: `${shanghaiBusinessDate()} 09:00:00`, scheduledEnd: `${shanghaiBusinessDate()} 18:00:00`, status: 'SCHEDULED'});
  drawerOpen.value = true;
}

function openShiftEdit(row: unknown) {
  const shift = row as ShiftDefinition;
  editingShift.value = shift;
  Object.assign(shiftForm, {aestheticStoreId: shift.aestheticStoreId, shiftCode: shift.shiftCode, shiftName: shift.shiftName, startTime: shift.startTime.slice(0, 5), endTime: shift.endTime.slice(0, 5), spansNextDay: shift.spansNextDay, status: shift.status});
  drawerOpen.value = true;
}

function openEmployeeEdit(row: unknown) {
  const schedule = row as EmployeeSchedule;
  editingEmployeeSchedule.value = schedule;
  Object.assign(employeeForm, {...schedule, scheduledStart: pickerDateTime(schedule.scheduledStart), scheduledEnd: pickerDateTime(schedule.scheduledEnd)});
  drawerOpen.value = true;
}

function selectEmployeeUser(userId?: number) {
  const user = userOptions.value.find(item => item.userId === userId);
  employeeForm.externalDepartmentId = user?.departmentId || undefined;
}

function selectEmployeeStore() {
  employeeForm.shiftDefinitionId = undefined;
}

function selectEmployeeShift(shiftId?: number) {
  const shift = shiftOptions.value.find(item => item.shiftDefinitionId === shiftId);
  if (!shift || !employeeForm.scheduleDate) return;
  employeeForm.scheduledStart = `${employeeForm.scheduleDate} ${shift.startTime.slice(0, 5)}:00`;
  employeeForm.scheduledEnd = `${addDays(employeeForm.scheduleDate, shift.spansNextDay ? 1 : 0)} ${shift.endTime.slice(0, 5)}:00`;
}

async function submitSchedule() {
  isSubmitting.value = true;
  try {
    if (activeTab.value === 'SHIFT') {
      const {aestheticStoreId} = shiftForm;
      const validClockOrder = shiftForm.spansNextDay ? shiftForm.endTime <= shiftForm.startTime : shiftForm.endTime > shiftForm.startTime;
      if (!isSelectedId(aestheticStoreId) || !shiftForm.shiftCode.trim() || !shiftForm.shiftName.trim() || !shiftForm.startTime || !shiftForm.endTime || !validClockOrder) throw new Error('请填写有效的门店、班次编码、名称和起止时间；跨夜班的结束时间应早于开始时间');
      const input: ShiftDefinitionInput = {...shiftForm, aestheticStoreId, shiftCode: shiftForm.shiftCode.trim(), shiftName: shiftForm.shiftName.trim()};
      await saveShiftDefinition(apiContext.value, input, editingShift.value || undefined);
    } else {
      const {aestheticStoreId, shiftDefinitionId, externalEmployeeUserId} = employeeForm;
      if (!isSelectedId(aestheticStoreId) || !isSelectedId(shiftDefinitionId) || !isSelectedId(externalEmployeeUserId) || !employeeForm.externalDepartmentId || !employeeForm.scheduleDate || !employeeForm.scheduledStart || !employeeForm.scheduledEnd || employeeForm.scheduledStart >= employeeForm.scheduledEnd || employeeForm.scheduledStart.slice(0, 10) !== employeeForm.scheduleDate) throw new Error('请填写有效的门店、班次、员工、部门、日期和排班起止时间，开始时间必须属于排班日期');
      const input: EmployeeScheduleInput = {...employeeForm, aestheticStoreId, shiftDefinitionId, externalEmployeeUserId, scheduledStart: shanghaiDateTime(employeeForm.scheduledStart), scheduledEnd: shanghaiDateTime(employeeForm.scheduledEnd)};
      await saveEmployeeSchedule(apiContext.value, input, editingEmployeeSchedule.value || undefined);
    }
    ElMessage.success(activeTab.value === 'SHIFT' ? '班次定义已保存' : '员工排班已保存');
    drawerOpen.value = false;
    await loadSchedules();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '排班保存失败');
  } finally {
    isSubmitting.value = false;
  }
}

function search() {
  pageNum.value = 1;
  void loadSchedules();
}

watch(activeTab, () => {
  keyword.value = '';
  status.value = '';
  pageNum.value = 1;
  void loadSchedules();
});
watch(() => employeeForm.scheduleDate, (date, previousDate) => {
  if (!date || !previousDate || date === previousDate || !employeeForm.scheduledStart || !employeeForm.scheduledEnd) return;
  const spansNextDay = employeeForm.scheduledEnd.slice(0, 10) > employeeForm.scheduledStart.slice(0, 10);
  employeeForm.scheduledStart = `${date}${employeeForm.scheduledStart.slice(10)}`;
  employeeForm.scheduledEnd = `${addDays(date, spansNextDay ? 1 : 0)}${employeeForm.scheduledEnd.slice(10)}`;
});
onMounted(loadSchedules);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="员工排班中心" description="定义门店班次并绑定具体员工与部门，为人员资源可用性提供依据。" :meta="`${total} 条排班`">
      <template #actions><ElButton :icon="Refresh" circle title="刷新排班" @click="loadSchedules" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">{{ activeTab === 'SHIFT' ? '新增班次' : '新增员工排班' }}</ElButton></template>
    </PageHeader>
    <ElTabs v-model="activeTab" class="resource-tabs"><ElTabPane label="班次定义" name="SHIFT" /><ElTabPane label="员工排班" name="EMPLOYEE" /></ElTabs>
    <section class="filter-bar"><ElInput v-model="keyword" clearable placeholder="班次、门店或员工 ID" :prefix-icon="Search" @keyup.enter="search" /><ElSelect v-model="status" clearable placeholder="排班状态"><template v-if="activeTab === 'SHIFT'"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></template><template v-else><ElOption label="已排班" value="SCHEDULED" /><ElOption label="已取消" value="CANCELLED" /></template></ElSelect><div class="filter-actions"><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="total === 0" empty-title="暂无排班数据" empty-description="先创建门店班次，再为员工安排具体日期。" @retry="loadSchedules">
      <section class="workspace-section table-section">
        <div v-if="activeTab === 'SHIFT'" class="table-scroll"><ElTable :data="shifts" row-key="shiftDefinitionId" stripe>
          <ElTableColumn label="门店" min-width="140"><template #default="scope">{{ storeName(scope.row.aestheticStoreId) }}</template></ElTableColumn><ElTableColumn prop="shiftCode" label="班次编码" min-width="120" /><ElTableColumn prop="shiftName" label="班次名称" min-width="150" />
          <ElTableColumn label="工作时段" min-width="160"><template #default="scope">{{ scope.row.startTime.slice(0, 5) }} - {{ scope.row.endTime.slice(0, 5) }}<small v-if="scope.row.spansNextDay" class="cell-secondary">次日结束</small></template></ElTableColumn>
          <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '启用' : '停用' }}</ElTag></template></ElTableColumn>
          <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openShiftEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
        </ElTable></div>
        <div v-else class="table-scroll"><ElTable :data="employeeSchedules" row-key="employeeScheduleId" stripe>
          <ElTableColumn prop="scheduleDate" label="日期" width="112" /><ElTableColumn label="员工" min-width="160"><template #default="scope">{{ userName(scope.row.externalEmployeeUserId) }}</template></ElTableColumn><ElTableColumn label="门店 / 部门" min-width="190"><template #default="scope">{{ storeName(scope.row.aestheticStoreId) }} / {{ scope.row.externalDepartmentId ? `部门 #${scope.row.externalDepartmentId}` : '未关联部门' }}</template></ElTableColumn>
          <ElTableColumn label="班次" min-width="170"><template #default="scope">{{ shiftName(scope.row.shiftDefinitionId) }}</template></ElTableColumn><ElTableColumn label="排班时段" min-width="260"><template #default="scope">{{ pickerDateTime(scope.row.scheduledStart) }} - {{ pickerDateTime(scope.row.scheduledEnd) }}</template></ElTableColumn>
          <ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'SCHEDULED' ? 'success' : 'info'">{{ scope.row.status === 'SCHEDULED' ? '已排班' : '已取消' }}</ElTag></template></ElTableColumn>
          <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openEmployeeEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
        </ElTable></div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadSchedules" /></footer>
      </section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="activeTab === 'SHIFT' ? (editingShift ? '编辑班次' : '新增班次') : (editingEmployeeSchedule ? '编辑员工排班' : '新增员工排班')" width="620px">
      <ElForm v-if="activeTab === 'SHIFT'" label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="门店" required><ElSelect v-model="shiftForm.aestheticStoreId" filterable :disabled="Boolean(editingShift)"><ElOption v-for="store in activeStores" :key="store.aestheticStoreId" :label="`${store.storeName} · ${store.storeCode}`" :value="store.aestheticStoreId" /></ElSelect></ElFormItem><ElFormItem label="班次编码" required><ElInput v-model="shiftForm.shiftCode" :disabled="Boolean(editingShift)" maxlength="64" /></ElFormItem>
        <ElFormItem label="班次名称" required><ElInput v-model="shiftForm.shiftName" maxlength="100" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="shiftForm.status"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect></ElFormItem>
        <ElFormItem label="开始时间" required><ElTimePicker v-model="shiftForm.startTime" value-format="HH:mm" format="HH:mm" /></ElFormItem><ElFormItem label="结束时间" required><ElTimePicker v-model="shiftForm.endTime" value-format="HH:mm" format="HH:mm" /></ElFormItem>
        <ElFormItem label="跨夜班"><ElSwitch v-model="shiftForm.spansNextDay" active-text="次日结束" inactive-text="当日结束" /></ElFormItem>
      </div></ElForm>
      <ElForm v-else label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="门店" required><ElSelect v-model="employeeForm.aestheticStoreId" filterable :disabled="Boolean(editingEmployeeSchedule)" @change="selectEmployeeStore"><ElOption v-for="store in activeStores" :key="store.aestheticStoreId" :label="`${store.storeName} · ${store.storeCode}`" :value="store.aestheticStoreId" /></ElSelect></ElFormItem><ElFormItem label="班次" required><ElSelect v-model="employeeForm.shiftDefinitionId" filterable :disabled="Boolean(editingEmployeeSchedule)" @change="selectEmployeeShift"><ElOption v-for="shift in availableEmployeeShifts" :key="shift.shiftDefinitionId" :label="`${shift.shiftName} · ${shift.startTime.slice(0, 5)}-${shift.endTime.slice(0, 5)}`" :value="shift.shiftDefinitionId" /></ElSelect></ElFormItem>
        <ElFormItem label="平台员工" required><ElSelect v-model="employeeForm.externalEmployeeUserId" filterable remote reserve-keyword :remote-method="searchUsers" :loading="usersLoading" :disabled="Boolean(editingEmployeeSchedule)" @change="selectEmployeeUser"><ElOption v-for="user in userOptions" :key="user.userId" :label="`${user.realName || user.userName} · ${user.employeeNo}`" :value="user.userId" /></ElSelect></ElFormItem><ElFormItem label="平台部门"><ElInput :model-value="selectedEmployeeUser?.departmentName || (employeeForm.externalDepartmentId ? `部门 #${employeeForm.externalDepartmentId}` : '')" disabled /></ElFormItem>
        <ElFormItem label="排班日期" required><ElDatePicker v-model="employeeForm.scheduleDate" type="date" value-format="YYYY-MM-DD" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="employeeForm.status"><ElOption v-for="value in employeeStatusOptions" :key="value" :label="value === 'SCHEDULED' ? '已排班' : '已取消'" :value="value" /></ElSelect></ElFormItem>
        <ElFormItem label="开始时间" required><ElDatePicker v-model="employeeForm.scheduledStart" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="结束时间" required><ElDatePicker v-model="employeeForm.scheduledEnd" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem>
      </div><p v-if="activeTab === 'EMPLOYEE' && userOptionsError" class="form-hint">{{ userOptionsError }}</p></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitSchedule">保存排班</ElButton></template>
    </EmisDrawer>
  </section>
</template>
