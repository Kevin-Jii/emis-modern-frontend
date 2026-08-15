<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage, ElOption, ElPagination, ElSelect, ElSwitch, ElTable, ElTableColumn, ElTabs, ElTabPane, ElTag, ElTimePicker} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {
  listEmployeeSchedules, listShiftDefinitions, saveEmployeeSchedule, saveShiftDefinition,
  type EmployeeSchedule, type EmployeeScheduleInput, type ShiftDefinition, type ShiftDefinitionInput
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiDateTime} from '../business-date';

type ScheduleTab = 'SHIFT' | 'EMPLOYEE';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const activeTab = ref<ScheduleTab>('SHIFT');
const shifts = ref<ShiftDefinition[]>([]);
const employeeSchedules = ref<EmployeeSchedule[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const status = ref('');
const drawerOpen = ref(false);
const editingShift = ref<ShiftDefinition | null>(null);
const editingEmployeeSchedule = ref<EmployeeSchedule | null>(null);
const shiftForm = reactive<ShiftDefinitionInput>({aestheticStoreId: 0, shiftCode: '', shiftName: '', startTime: '09:00', endTime: '18:00', spansNextDay: false, status: 'ACTIVE'});
const employeeForm = reactive<EmployeeScheduleInput>({aestheticStoreId: 0, shiftDefinitionId: 0, externalEmployeeUserId: 0, externalDepartmentId: undefined, scheduleDate: shanghaiBusinessDate(), scheduledStart: '', scheduledEnd: '', status: 'SCHEDULED'});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();

function pickerDateTime(value?: string) {
  return value ? value.replace('T', ' ').slice(0, 19) : '';
}

async function loadSchedules() {
  begin();
  try {
    const query = {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value};
    const result = activeTab.value === 'SHIFT' ? await listShiftDefinitions(apiContext.value, query) : await listEmployeeSchedules(apiContext.value, query);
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
  if (activeTab.value === 'SHIFT') Object.assign(shiftForm, {aestheticStoreId: 0, shiftCode: '', shiftName: '', startTime: '09:00', endTime: '18:00', spansNextDay: false, status: 'ACTIVE'});
  else Object.assign(employeeForm, {aestheticStoreId: 0, shiftDefinitionId: 0, externalEmployeeUserId: 0, externalDepartmentId: undefined, scheduleDate: shanghaiBusinessDate(), scheduledStart: `${shanghaiBusinessDate()} 09:00:00`, scheduledEnd: `${shanghaiBusinessDate()} 18:00:00`, status: 'SCHEDULED'});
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

async function submitSchedule() {
  isSubmitting.value = true;
  try {
    if (activeTab.value === 'SHIFT') {
      const validClockOrder = shiftForm.spansNextDay ? shiftForm.endTime <= shiftForm.startTime : shiftForm.endTime > shiftForm.startTime;
      if (!shiftForm.aestheticStoreId || !shiftForm.shiftCode.trim() || !shiftForm.shiftName.trim() || !shiftForm.startTime || !shiftForm.endTime || !validClockOrder) throw new Error('请填写有效的门店、班次编码、名称和起止时间；跨夜班的结束时间应早于开始时间');
      await saveShiftDefinition(apiContext.value, {...shiftForm, shiftCode: shiftForm.shiftCode.trim(), shiftName: shiftForm.shiftName.trim()}, editingShift.value || undefined);
    } else {
      if (!employeeForm.aestheticStoreId || !employeeForm.shiftDefinitionId || !employeeForm.externalEmployeeUserId || !employeeForm.scheduleDate || !employeeForm.scheduledStart || !employeeForm.scheduledEnd || employeeForm.scheduledStart >= employeeForm.scheduledEnd) throw new Error('请填写有效的门店、班次、员工、日期和排班起止时间');
      await saveEmployeeSchedule(apiContext.value, {...employeeForm, scheduledStart: shanghaiDateTime(employeeForm.scheduledStart), scheduledEnd: shanghaiDateTime(employeeForm.scheduledEnd)}, editingEmployeeSchedule.value || undefined);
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
          <ElTableColumn label="门店" min-width="105"><template #default="scope">门店 #{{ scope.row.aestheticStoreId }}</template></ElTableColumn><ElTableColumn prop="shiftCode" label="班次编码" min-width="120" /><ElTableColumn prop="shiftName" label="班次名称" min-width="150" />
          <ElTableColumn label="工作时段" min-width="160"><template #default="scope">{{ scope.row.startTime.slice(0, 5) }} - {{ scope.row.endTime.slice(0, 5) }}<small v-if="scope.row.spansNextDay" class="cell-secondary">次日结束</small></template></ElTableColumn>
          <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '启用' : '停用' }}</ElTag></template></ElTableColumn>
          <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openShiftEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
        </ElTable></div>
        <div v-else class="table-scroll"><ElTable :data="employeeSchedules" row-key="employeeScheduleId" stripe>
          <ElTableColumn prop="scheduleDate" label="日期" width="112" /><ElTableColumn label="员工" min-width="120"><template #default="scope">员工 #{{ scope.row.externalEmployeeUserId }}</template></ElTableColumn><ElTableColumn label="门店 / 部门" min-width="160"><template #default="scope">#{{ scope.row.aestheticStoreId }} / #{{ scope.row.externalDepartmentId || '—' }}</template></ElTableColumn>
          <ElTableColumn label="班次" min-width="100"><template #default="scope">#{{ scope.row.shiftDefinitionId }}</template></ElTableColumn><ElTableColumn label="排班时段" min-width="260"><template #default="scope">{{ pickerDateTime(scope.row.scheduledStart) }} - {{ pickerDateTime(scope.row.scheduledEnd) }}</template></ElTableColumn>
          <ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'SCHEDULED' ? 'success' : 'info'">{{ scope.row.status === 'SCHEDULED' ? '已排班' : '已取消' }}</ElTag></template></ElTableColumn>
          <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openEmployeeEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
        </ElTable></div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" layout="total, sizes, prev, pager, next" @change="loadSchedules" /></footer>
      </section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="activeTab === 'SHIFT' ? (editingShift ? '编辑班次' : '新增班次') : (editingEmployeeSchedule ? '编辑员工排班' : '新增员工排班')" width="620px">
      <ElForm v-if="activeTab === 'SHIFT'" label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="门店 ID" required><ElInputNumber v-model="shiftForm.aestheticStoreId" :disabled="Boolean(editingShift)" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="班次编码" required><ElInput v-model="shiftForm.shiftCode" :disabled="Boolean(editingShift)" maxlength="64" /></ElFormItem>
        <ElFormItem label="班次名称" required><ElInput v-model="shiftForm.shiftName" maxlength="100" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="shiftForm.status"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect></ElFormItem>
        <ElFormItem label="开始时间" required><ElTimePicker v-model="shiftForm.startTime" value-format="HH:mm" format="HH:mm" /></ElFormItem><ElFormItem label="结束时间" required><ElTimePicker v-model="shiftForm.endTime" value-format="HH:mm" format="HH:mm" /></ElFormItem>
        <ElFormItem label="跨夜班"><ElSwitch v-model="shiftForm.spansNextDay" active-text="次日结束" inactive-text="当日结束" /></ElFormItem>
      </div></ElForm>
      <ElForm v-else label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="门店 ID" required><ElInputNumber v-model="employeeForm.aestheticStoreId" :disabled="Boolean(editingEmployeeSchedule)" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="班次定义 ID" required><ElInputNumber v-model="employeeForm.shiftDefinitionId" :disabled="Boolean(editingEmployeeSchedule)" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="平台员工用户 ID" required><ElInputNumber v-model="employeeForm.externalEmployeeUserId" :disabled="Boolean(editingEmployeeSchedule)" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="平台部门 ID"><ElInputNumber v-model="employeeForm.externalDepartmentId" :disabled="Boolean(editingEmployeeSchedule)" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="排班日期" required><ElDatePicker v-model="employeeForm.scheduleDate" type="date" value-format="YYYY-MM-DD" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="employeeForm.status"><ElOption label="已排班" value="SCHEDULED" /><ElOption label="已取消" value="CANCELLED" /></ElSelect></ElFormItem>
        <ElFormItem label="开始时间" required><ElDatePicker v-model="employeeForm.scheduledStart" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem><ElFormItem label="结束时间" required><ElDatePicker v-model="employeeForm.scheduledEnd" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" /></ElFormItem>
      </div></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitSchedule">保存排班</ElButton></template>
    </EmisDrawer>
  </section>
</template>
