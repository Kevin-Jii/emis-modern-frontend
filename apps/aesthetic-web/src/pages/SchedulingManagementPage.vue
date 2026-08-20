<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage, ElOption, ElPagination, ElSelect, ElSwitch, ElTable, ElTableColumn, ElTabs, ElTabPane, ElTag, ElTimePicker} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {
  createWorkSchedule, listAllDepartments, listAllEmployeeSchedules, listAllEmployees, listAllResourceOptions, listAllShiftDefinitions, listAllStores,
  listDepartmentSchedules, listEmployeeSchedules, listShiftDefinitions, listWorkSchedules, saveDepartmentSchedule, saveEmployeeSchedule, saveShiftDefinition,
  type AestheticDepartment, type AestheticEmployee, type AestheticStore, type DepartmentSchedule, type DepartmentScheduleInput,
  type EmployeeSchedule, type EmployeeScheduleInput, type ResourceOption, type ShiftDefinition, type ShiftDefinitionInput, type WorkSchedule, type WorkScheduleInput
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime, shanghaiLocalDateTime} from '../business-date';

type ScheduleTab = 'SHIFT' | 'EMPLOYEE' | 'DEPARTMENT' | 'RESOURCE';
type ShiftDraft = Omit<ShiftDefinitionInput, 'aestheticStoreId'> & {aestheticStoreId?: number};
type EmployeeDraft = Omit<EmployeeScheduleInput, 'aestheticStoreId' | 'shiftDefinitionId' | 'externalEmployeeUserId'> & {aestheticStoreId?: number; shiftDefinitionId?: number; externalEmployeeUserId?: number; aestheticEmployeeId?: number};
type DepartmentDraft = Omit<DepartmentScheduleInput, 'aestheticStoreId' | 'aestheticDepartmentId' | 'shiftDefinitionId'> & {aestheticStoreId?: number; aestheticDepartmentId?: number; shiftDefinitionId?: number};
type ResourceDraft = Omit<WorkScheduleInput, 'resourceId'> & {resourceId?: number};
const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const activeTab = ref<ScheduleTab>('SHIFT');
const shifts = ref<ShiftDefinition[]>([]);
const employeeSchedules = ref<EmployeeSchedule[]>([]);
const departmentSchedules = ref<DepartmentSchedule[]>([]);
const resourceSchedules = ref<WorkSchedule[]>([]);
const stores = ref<AestheticStore[]>([]);
const departments = ref<AestheticDepartment[]>([]);
const employees = ref<AestheticEmployee[]>([]);
const resources = ref<ResourceOption[]>([]);
const shiftOptions = ref<ShiftDefinition[]>([]);
const employeeScheduleOptions = ref<EmployeeSchedule[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const keyword = ref('');
const status = ref('');
const permissions = ref<AestheticPermissions | null>(null);
const drawerOpen = ref(false);
const editingShift = ref<ShiftDefinition | null>(null);
const editingEmployee = ref<EmployeeSchedule | null>(null);
const editingDepartment = ref<DepartmentSchedule | null>(null);
const shiftForm = reactive<ShiftDraft>({aestheticStoreId: undefined, shiftCode: '', shiftName: '', startTime: '09:00', endTime: '18:00', spansNextDay: false, status: 'ACTIVE'});
const employeeForm = reactive<EmployeeDraft>({aestheticStoreId: undefined, shiftDefinitionId: undefined, aestheticEmployeeId: undefined, externalEmployeeUserId: undefined, externalDepartmentId: undefined, scheduleDate: shanghaiBusinessDate(), scheduledStart: '', scheduledEnd: '', status: 'SCHEDULED'});
const departmentForm = reactive<DepartmentDraft>({aestheticStoreId: undefined, aestheticDepartmentId: undefined, shiftDefinitionId: undefined, scheduleDate: shanghaiBusinessDate(), requiredStaffCount: 1, notes: '', status: 'SCHEDULED'});
const resourceForm = reactive<ResourceDraft>({resourceId: undefined, aestheticStoreId: undefined, shiftDefinitionId: undefined, employeeScheduleId: undefined, scheduleDate: shanghaiBusinessDate(), startTime: '09:00:00', endTime: '18:00:00', capacity: 1});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const activeStores = computed(() => stores.value.filter(item => item.status === 'ACTIVE'));
const employeeDepartments = computed(() => departments.value.filter(item => item.status === 'ACTIVE' && item.aestheticStoreId === departmentForm.aestheticStoreId));
const employeeChoices = computed(() => employees.value.filter(item => item.status === 'ACTIVE'));
const selectedEmployee = computed(() => employees.value.find(item => item.aestheticEmployeeId === employeeForm.aestheticEmployeeId));
const employeeShifts = computed(() => shiftOptions.value.filter(item => item.status === 'ACTIVE' && item.aestheticStoreId === employeeForm.aestheticStoreId));
const departmentShifts = computed(() => shiftOptions.value.filter(item => item.status === 'ACTIVE' && item.aestheticStoreId === departmentForm.aestheticStoreId));
const selectedResource = computed(() => resources.value.find(item => item.resourceId === resourceForm.resourceId));
const compatibleEmployeeSchedules = computed(() => employeeScheduleOptions.value.filter(item => item.status === 'SCHEDULED' && item.scheduleDate === resourceForm.scheduleDate && item.aestheticStoreId === resourceForm.aestheticStoreId && (!selectedResource.value?.externalUserId || item.externalEmployeeUserId === selectedResource.value.externalUserId)));
const tabLabels: Record<ScheduleTab, string> = {SHIFT: '班次', EMPLOYEE: '员工排班', DEPARTMENT: '部门排班', RESOURCE: '资源排班'};

function storeName(id?: number) { return id ? stores.value.find(item => item.aestheticStoreId === id)?.storeName || `门店 #${id}` : '未指定门店'; }
function departmentName(id?: number) { return id ? departments.value.find(item => item.aestheticDepartmentId === id)?.departmentName || `部门 #${id}` : '未指定部门'; }
function employeeName(id?: number, externalId?: number) { const item = employees.value.find(employee => employee.aestheticEmployeeId === id) || employees.value.find(employee => employee.platformUserId === externalId); return item ? `${item.employeeName} · ${item.employeeNo}` : `员工 #${id || externalId}`; }
function shiftName(id?: number) { const item = shiftOptions.value.find(shift => shift.shiftDefinitionId === id); return item ? `${item.shiftName} · ${item.startTime.slice(0, 5)}-${item.endTime.slice(0, 5)}` : `班次 #${id}`; }
function resourceName(id: number) { const item = resources.value.find(resource => resource.resourceId === id); return item ? `${item.name} · ${item.resourceCode}` : `资源 #${id}`; }
function pickerDateTime(value?: string) { return shanghaiLocalDateTime(value); }
function addDays(value: string, days: number) { const date = new Date(`${value}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); }

async function loadOptions() {
  const [storePage, departmentPage, employeePage, resourcePage, shiftPage, employeeSchedulePage] = await Promise.all([
    listAllStores(apiContext.value), listAllDepartments(apiContext.value), listAllEmployees(apiContext.value), listAllResourceOptions(apiContext.value), listAllShiftDefinitions(apiContext.value), listAllEmployeeSchedules(apiContext.value)
  ]);
  stores.value = storePage.items; departments.value = departmentPage.items; employees.value = employeePage.items; resources.value = resourcePage.items; shiftOptions.value = shiftPage.items; employeeScheduleOptions.value = employeeSchedulePage.items;
}

async function loadRows() {
  begin();
  try {
    const query = {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value};
    const [result] = await Promise.all([
      activeTab.value === 'SHIFT' ? listShiftDefinitions(apiContext.value, query) : activeTab.value === 'EMPLOYEE' ? listEmployeeSchedules(apiContext.value, query) : activeTab.value === 'DEPARTMENT' ? listDepartmentSchedules(apiContext.value, query) : listWorkSchedules(apiContext.value, query),
      loadOptions()
    ]);
    shifts.value = activeTab.value === 'SHIFT' ? result.items as ShiftDefinition[] : [];
    employeeSchedules.value = activeTab.value === 'EMPLOYEE' ? result.items as EmployeeSchedule[] : [];
    departmentSchedules.value = activeTab.value === 'DEPARTMENT' ? result.items as DepartmentSchedule[] : [];
    resourceSchedules.value = activeTab.value === 'RESOURCE' ? result.items as WorkSchedule[] : [];
    total.value = result.total; permissions.value = result.permissions;
  } catch (error) { total.value = 0; fail(error, '排班中心加载失败'); }
  finally { finish(); }
}

function openCreate() {
  editingShift.value = null; editingEmployee.value = null; editingDepartment.value = null;
  if (activeTab.value === 'SHIFT') Object.assign(shiftForm, {aestheticStoreId: undefined, shiftCode: '', shiftName: '', startTime: '09:00', endTime: '18:00', spansNextDay: false, status: 'ACTIVE'});
  if (activeTab.value === 'EMPLOYEE') Object.assign(employeeForm, {aestheticStoreId: undefined, shiftDefinitionId: undefined, aestheticEmployeeId: undefined, externalEmployeeUserId: undefined, externalDepartmentId: undefined, scheduleDate: shanghaiBusinessDate(), scheduledStart: `${shanghaiBusinessDate()} 09:00:00`, scheduledEnd: `${shanghaiBusinessDate()} 18:00:00`, status: 'SCHEDULED'});
  if (activeTab.value === 'DEPARTMENT') Object.assign(departmentForm, {aestheticStoreId: undefined, aestheticDepartmentId: undefined, shiftDefinitionId: undefined, scheduleDate: shanghaiBusinessDate(), requiredStaffCount: 1, notes: '', status: 'SCHEDULED'});
  if (activeTab.value === 'RESOURCE') Object.assign(resourceForm, {resourceId: undefined, aestheticStoreId: undefined, shiftDefinitionId: undefined, employeeScheduleId: undefined, scheduleDate: shanghaiBusinessDate(), startTime: '09:00:00', endTime: '18:00:00', capacity: 1});
  drawerOpen.value = true;
}
function openShiftEdit(value: unknown) { const row = value as ShiftDefinition; editingShift.value = row; Object.assign(shiftForm, {...row, startTime: row.startTime.slice(0, 5), endTime: row.endTime.slice(0, 5)}); drawerOpen.value = true; }
function openEmployeeEdit(value: unknown) { const row = value as EmployeeSchedule; editingEmployee.value = row; Object.assign(employeeForm, {...row, scheduledStart: pickerDateTime(row.scheduledStart), scheduledEnd: pickerDateTime(row.scheduledEnd)}); drawerOpen.value = true; }
function openDepartmentEdit(value: unknown) { const row = value as DepartmentSchedule; editingDepartment.value = row; Object.assign(departmentForm, row); drawerOpen.value = true; }
function selectEmployee() { const item = selectedEmployee.value; employeeForm.aestheticStoreId = item?.aestheticStoreId; employeeForm.externalEmployeeUserId = item?.platformUserId; employeeForm.externalDepartmentId = departments.value.find(department => department.aestheticDepartmentId === item?.aestheticDepartmentId)?.platformDepartmentId; employeeForm.shiftDefinitionId = undefined; }
function selectEmployeeShift(id?: number) { const shift = shiftOptions.value.find(item => item.shiftDefinitionId === id); if (!shift) return; employeeForm.scheduledStart = `${employeeForm.scheduleDate} ${shift.startTime.slice(0, 8)}`; employeeForm.scheduledEnd = `${addDays(employeeForm.scheduleDate, shift.spansNextDay ? 1 : 0)} ${shift.endTime.slice(0, 8)}`; }
function selectDepartmentStore() { departmentForm.aestheticDepartmentId = undefined; departmentForm.shiftDefinitionId = undefined; }
function selectResource() { resourceForm.aestheticStoreId = selectedResource.value?.aestheticStoreId; resourceForm.shiftDefinitionId = undefined; resourceForm.employeeScheduleId = undefined; }
function selectResourceEmployeeSchedule(id?: number) { const item = employeeScheduleOptions.value.find(schedule => schedule.employeeScheduleId === id); if (!item) return; resourceForm.aestheticStoreId = item.aestheticStoreId; resourceForm.shiftDefinitionId = item.shiftDefinitionId; resourceForm.startTime = item.scheduledStart.slice(11, 19); resourceForm.endTime = item.scheduledEnd.slice(11, 19); }

async function submit() {
  isSubmitting.value = true;
  try {
    if (activeTab.value === 'SHIFT') {
      if (!shiftForm.aestheticStoreId || !shiftForm.shiftCode.trim() || !shiftForm.shiftName.trim() || !shiftForm.startTime || !shiftForm.endTime) throw new Error('请完整填写门店、班次编码、名称和起止时间');
      await saveShiftDefinition(apiContext.value, {...shiftForm, aestheticStoreId: shiftForm.aestheticStoreId, shiftCode: shiftForm.shiftCode.trim(), shiftName: shiftForm.shiftName.trim()}, editingShift.value || undefined);
    } else if (activeTab.value === 'EMPLOYEE') {
      if (!employeeForm.aestheticStoreId || !employeeForm.shiftDefinitionId || !employeeForm.aestheticEmployeeId || !employeeForm.externalEmployeeUserId || !employeeForm.scheduleDate || !employeeForm.scheduledStart || !employeeForm.scheduledEnd) throw new Error('请完整填写员工、班次、日期和工作时段');
      await saveEmployeeSchedule(apiContext.value, {...employeeForm, aestheticStoreId: employeeForm.aestheticStoreId, shiftDefinitionId: employeeForm.shiftDefinitionId, externalEmployeeUserId: employeeForm.externalEmployeeUserId, scheduledStart: shanghaiDateTime(employeeForm.scheduledStart), scheduledEnd: shanghaiDateTime(employeeForm.scheduledEnd)}, editingEmployee.value || undefined);
    } else if (activeTab.value === 'DEPARTMENT') {
      if (!departmentForm.aestheticStoreId || !departmentForm.aestheticDepartmentId || !departmentForm.shiftDefinitionId || !departmentForm.scheduleDate || departmentForm.requiredStaffCount < 1) throw new Error('请完整填写门店、部门、班次、日期和计划人数');
      await saveDepartmentSchedule(apiContext.value, {...departmentForm, aestheticStoreId: departmentForm.aestheticStoreId, aestheticDepartmentId: departmentForm.aestheticDepartmentId, shiftDefinitionId: departmentForm.shiftDefinitionId, notes: departmentForm.notes?.trim()}, editingDepartment.value || undefined);
    } else {
      if (!resourceForm.resourceId || !resourceForm.scheduleDate || !resourceForm.startTime || !resourceForm.endTime || resourceForm.startTime >= resourceForm.endTime || resourceForm.capacity < 1) throw new Error('请完整填写资源、日期、时段和容量');
      if (selectedResource.value?.type === 'STAFF' && (!resourceForm.aestheticStoreId || !resourceForm.shiftDefinitionId || !resourceForm.employeeScheduleId)) throw new Error('人员资源排班必须关联员工排班');
      await createWorkSchedule(apiContext.value, {...resourceForm, resourceId: resourceForm.resourceId});
    }
    ElMessage.success(`${tabLabels[activeTab.value]}已保存`); drawerOpen.value = false; await loadRows();
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '排班保存失败'); }
  finally { isSubmitting.value = false; }
}

function search() { pageNum.value = 1; void loadRows(); }
watch(activeTab, () => { keyword.value = ''; status.value = ''; pageNum.value = 1; void loadRows(); });
watch(() => employeeForm.scheduleDate, () => { if (employeeForm.shiftDefinitionId) selectEmployeeShift(employeeForm.shiftDefinitionId); });
onMounted(loadRows);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="排班中心" description="统一维护班次、员工、部门和治疗资源的可用性，多类资源同时满足后才能预约。" :meta="`${total} 条${tabLabels[activeTab]}`"><template #actions><ElButton :icon="Refresh" circle title="刷新排班" @click="loadRows" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新增{{ tabLabels[activeTab] }}</ElButton></template></PageHeader>
    <ElTabs v-model="activeTab" class="resource-tabs"><ElTabPane label="班次定义" name="SHIFT" /><ElTabPane label="员工排班" name="EMPLOYEE" /><ElTabPane label="部门排班" name="DEPARTMENT" /><ElTabPane label="资源排班" name="RESOURCE" /></ElTabs>
    <section class="filter-bar"><ElInput v-model="keyword" clearable placeholder="门店、部门、员工或资源" :prefix-icon="Search" @keyup.enter="search" /><ElSelect v-model="status" clearable placeholder="排班状态"><template v-if="activeTab === 'SHIFT'"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></template><template v-else-if="activeTab === 'RESOURCE'"><ElOption label="可用" value="AVAILABLE" /><ElOption label="停用" value="CANCELLED" /></template><template v-else><ElOption label="已排班" value="SCHEDULED" /><ElOption label="已取消" value="CANCELLED" /></template></ElSelect><div class="filter-actions"><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="total === 0" empty-title="暂无排班" empty-description="先配置班次，再安排部门、员工和治疗资源。" @retry="loadRows"><section class="workspace-section table-section">
      <div v-if="activeTab === 'SHIFT'" class="table-scroll"><ElTable :data="shifts" row-key="shiftDefinitionId" stripe><ElTableColumn label="门店" min-width="150"><template #default="scope">{{ storeName(scope.row.aestheticStoreId) }}</template></ElTableColumn><ElTableColumn prop="shiftCode" label="班次编码" min-width="120" /><ElTableColumn prop="shiftName" label="班次名称" min-width="140" /><ElTableColumn label="工作时段" min-width="160"><template #default="scope">{{ scope.row.startTime.slice(0, 5) }} - {{ scope.row.endTime.slice(0, 5) }}<small v-if="scope.row.spansNextDay" class="cell-secondary">次日结束</small></template></ElTableColumn><ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '启用' : '停用' }}</ElTag></template></ElTableColumn><ElTableColumn v-if="permissions?.update" label="操作" width="90"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openShiftEdit(scope.row)">编辑</ElButton></template></ElTableColumn></ElTable></div>
      <div v-else-if="activeTab === 'EMPLOYEE'" class="table-scroll"><ElTable :data="employeeSchedules" row-key="employeeScheduleId" stripe><ElTableColumn prop="scheduleDate" label="日期" width="112" /><ElTableColumn label="员工" min-width="170"><template #default="scope">{{ employeeName(scope.row.aestheticEmployeeId, scope.row.externalEmployeeUserId) }}</template></ElTableColumn><ElTableColumn label="门店 / 班次" min-width="220"><template #default="scope">{{ storeName(scope.row.aestheticStoreId) }}<small class="cell-secondary">{{ shiftName(scope.row.shiftDefinitionId) }}</small></template></ElTableColumn><ElTableColumn label="工作时段" min-width="260"><template #default="scope">{{ pickerDateTime(scope.row.scheduledStart) }} - {{ pickerDateTime(scope.row.scheduledEnd) }}</template></ElTableColumn><ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'SCHEDULED' ? 'success' : 'info'">{{ scope.row.status === 'SCHEDULED' ? '已排班' : '已取消' }}</ElTag></template></ElTableColumn><ElTableColumn v-if="permissions?.update" label="操作" width="90"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openEmployeeEdit(scope.row)">编辑</ElButton></template></ElTableColumn></ElTable></div>
      <div v-else-if="activeTab === 'DEPARTMENT'" class="table-scroll"><ElTable :data="departmentSchedules" row-key="departmentScheduleId" stripe><ElTableColumn prop="scheduleDate" label="日期" width="112" /><ElTableColumn label="门店 / 部门" min-width="220"><template #default="scope">{{ storeName(scope.row.aestheticStoreId) }}<small class="cell-secondary">{{ departmentName(scope.row.aestheticDepartmentId) }}</small></template></ElTableColumn><ElTableColumn label="班次" min-width="180"><template #default="scope">{{ shiftName(scope.row.shiftDefinitionId) }}</template></ElTableColumn><ElTableColumn prop="requiredStaffCount" label="计划人数" width="100" /><ElTableColumn prop="notes" label="备注" min-width="180" show-overflow-tooltip /><ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'SCHEDULED' ? 'success' : 'info'">{{ scope.row.status === 'SCHEDULED' ? '已排班' : '已取消' }}</ElTag></template></ElTableColumn><ElTableColumn v-if="permissions?.update" label="操作" width="90"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openDepartmentEdit(scope.row)">编辑</ElButton></template></ElTableColumn></ElTable></div>
      <div v-else class="table-scroll"><ElTable :data="resourceSchedules" row-key="workScheduleId" stripe><ElTableColumn prop="scheduleDate" label="日期" width="112" /><ElTableColumn label="资源" min-width="180"><template #default="scope">{{ resourceName(scope.row.resourceId) }}</template></ElTableColumn><ElTableColumn label="门店 / 班次" min-width="220"><template #default="scope">{{ storeName(scope.row.aestheticStoreId) }}<small class="cell-secondary">{{ scope.row.shiftDefinitionId ? shiftName(scope.row.shiftDefinitionId) : '独立资源时段' }}</small></template></ElTableColumn><ElTableColumn label="可用时段" min-width="160"><template #default="scope">{{ scope.row.startTime.slice(0, 5) }} - {{ scope.row.endTime.slice(0, 5) }}</template></ElTableColumn><ElTableColumn prop="capacity" label="容量" width="80" /><ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'AVAILABLE' ? 'success' : 'info'">{{ scope.row.status === 'AVAILABLE' ? '可用' : '停用' }}</ElTag></template></ElTableColumn></ElTable></div>
      <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadRows" /></footer>
    </section></RequestState>
    <EmisDrawer v-model="drawerOpen" :title="`${editingShift || editingEmployee || editingDepartment ? '编辑' : '新增'}${tabLabels[activeTab]}`" width="660px">
      <ElForm v-if="activeTab === 'SHIFT'" label-position="top" class="drawer-form"><div class="form-grid"><ElFormItem label="门店" required><ElSelect v-model="shiftForm.aestheticStoreId" filterable :disabled="Boolean(editingShift)"><ElOption v-for="item in activeStores" :key="item.aestheticStoreId" :label="item.storeName" :value="item.aestheticStoreId" /></ElSelect></ElFormItem><ElFormItem label="班次编码" required><ElInput v-model="shiftForm.shiftCode" :disabled="Boolean(editingShift)" /></ElFormItem><ElFormItem label="班次名称" required><ElInput v-model="shiftForm.shiftName" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="shiftForm.status"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect></ElFormItem><ElFormItem label="开始时间" required><ElTimePicker v-model="shiftForm.startTime" value-format="HH:mm" format="HH:mm" /></ElFormItem><ElFormItem label="结束时间" required><ElTimePicker v-model="shiftForm.endTime" value-format="HH:mm" format="HH:mm" /></ElFormItem><ElFormItem label="跨夜班"><ElSwitch v-model="shiftForm.spansNextDay" active-text="次日结束" inactive-text="当日结束" /></ElFormItem></div></ElForm>
      <ElForm v-else-if="activeTab === 'EMPLOYEE'" label-position="top" class="drawer-form"><div class="form-grid"><ElFormItem label="员工" required class="form-span"><ElSelect v-model="employeeForm.aestheticEmployeeId" filterable :disabled="Boolean(editingEmployee)" @change="selectEmployee"><ElOption v-for="item in employeeChoices" :key="item.aestheticEmployeeId" :label="`${item.employeeName} · ${item.employeeNo} · ${storeName(item.aestheticStoreId)}`" :value="item.aestheticEmployeeId" /></ElSelect></ElFormItem><ElFormItem label="门店"><ElInput :model-value="storeName(employeeForm.aestheticStoreId)" disabled /></ElFormItem><ElFormItem label="班次" required><ElSelect v-model="employeeForm.shiftDefinitionId" filterable :disabled="Boolean(editingEmployee) || !employeeForm.aestheticEmployeeId" @change="selectEmployeeShift"><ElOption v-for="item in employeeShifts" :key="item.shiftDefinitionId" :label="shiftName(item.shiftDefinitionId)" :value="item.shiftDefinitionId" /></ElSelect></ElFormItem><ElFormItem label="排班日期" required><ElDatePicker v-model="employeeForm.scheduleDate" type="date" value-format="YYYY-MM-DD" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="employeeForm.status"><ElOption label="已排班" value="SCHEDULED" /><ElOption label="已取消" value="CANCELLED" /></ElSelect></ElFormItem><ElFormItem label="开始时间" required><ElDatePicker v-model="employeeForm.scheduledStart" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="结束时间" required><ElDatePicker v-model="employeeForm.scheduledEnd" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem></div></ElForm>
      <ElForm v-else-if="activeTab === 'DEPARTMENT'" label-position="top" class="drawer-form"><div class="form-grid"><ElFormItem label="门店" required><ElSelect v-model="departmentForm.aestheticStoreId" filterable :disabled="Boolean(editingDepartment)" @change="selectDepartmentStore"><ElOption v-for="item in activeStores" :key="item.aestheticStoreId" :label="item.storeName" :value="item.aestheticStoreId" /></ElSelect></ElFormItem><ElFormItem label="部门" required><ElSelect v-model="departmentForm.aestheticDepartmentId" filterable :disabled="Boolean(editingDepartment) || !departmentForm.aestheticStoreId"><ElOption v-for="item in employeeDepartments" :key="item.aestheticDepartmentId" :label="item.departmentName" :value="item.aestheticDepartmentId" /></ElSelect></ElFormItem><ElFormItem label="班次" required><ElSelect v-model="departmentForm.shiftDefinitionId" filterable :disabled="Boolean(editingDepartment) || !departmentForm.aestheticStoreId"><ElOption v-for="item in departmentShifts" :key="item.shiftDefinitionId" :label="shiftName(item.shiftDefinitionId)" :value="item.shiftDefinitionId" /></ElSelect></ElFormItem><ElFormItem label="排班日期" required><ElDatePicker v-model="departmentForm.scheduleDate" type="date" value-format="YYYY-MM-DD" /></ElFormItem><ElFormItem label="计划人数" required><ElInputNumber v-model="departmentForm.requiredStaffCount" :min="1" :max="999" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="departmentForm.status"><ElOption label="已排班" value="SCHEDULED" /><ElOption label="已取消" value="CANCELLED" /></ElSelect></ElFormItem><ElFormItem label="排班说明" class="form-span"><ElInput v-model="departmentForm.notes" type="textarea" :rows="3" maxlength="500" /></ElFormItem></div></ElForm>
      <ElForm v-else label-position="top" class="drawer-form"><div class="form-grid"><ElFormItem label="资源" required class="form-span"><ElSelect v-model="resourceForm.resourceId" filterable @change="selectResource"><ElOption v-for="item in resources" :key="item.resourceId" :label="`${item.name} · ${item.resourceCode} · ${item.type}`" :value="item.resourceId" :disabled="item.status !== 'ACTIVE'" /></ElSelect></ElFormItem><ElFormItem label="日期" required><ElDatePicker v-model="resourceForm.scheduleDate" type="date" value-format="YYYY-MM-DD" /></ElFormItem><ElFormItem v-if="selectedResource?.type === 'STAFF'" label="关联员工排班" required><ElSelect v-model="resourceForm.employeeScheduleId" filterable @change="selectResourceEmployeeSchedule"><ElOption v-for="item in compatibleEmployeeSchedules" :key="item.employeeScheduleId" :label="`${employeeName(item.aestheticEmployeeId, item.externalEmployeeUserId)} · ${shiftName(item.shiftDefinitionId)}`" :value="item.employeeScheduleId" /></ElSelect></ElFormItem><ElFormItem label="开始时间" required><ElTimePicker v-model="resourceForm.startTime" value-format="HH:mm:ss" format="HH:mm" /></ElFormItem><ElFormItem label="结束时间" required><ElTimePicker v-model="resourceForm.endTime" value-format="HH:mm:ss" format="HH:mm" /></ElFormItem><ElFormItem label="并发容量" required><ElInputNumber v-model="resourceForm.capacity" :min="1" :max="999" /></ElFormItem></div></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submit">保存排班</ElButton></template>
    </EmisDrawer>
  </section>
</template>
