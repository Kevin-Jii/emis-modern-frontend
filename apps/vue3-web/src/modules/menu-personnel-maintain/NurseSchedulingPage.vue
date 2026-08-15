<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CopyDocument,
  Refresh,
  Search,
  Select,
  Setting,
  Upload
} from '@element-plus/icons-vue';
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElDatePicker,
  ElEmpty,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import {PersonnelMaintainApiError, type PersonnelMaintainApiContext, type PersonnelPermissions} from './personnel-maintain-api';
import {
  getPersonnelScheduleWeek,
  savePersonnelScheduleWeek,
  type PersonnelScheduleRow,
  type PersonnelScheduleSaveInput,
  type PersonnelScheduleShift,
  type PersonnelScheduleWeek
} from './personnel-scheduling-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string};
type ScheduleDay = {date: string; weekday: string; displayDate: string; isToday: boolean; isWeekend: boolean};

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();
const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const context = computed<PersonnelMaintainApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));

const weekStart = ref(formatDate(startOfWeek(new Date())));
const weekPicker = ref<Date>(parseDate(weekStart.value));
const scheduleRows = ref<PersonnelScheduleRow[]>([]);
const shiftOptions = ref<PersonnelScheduleShift[]>([]);
const permissions = ref<PersonnelPermissions>({query: false, create: false, update: false, delete: false});
const baselineFingerprint = ref('');
const keyword = ref('');
const departmentFilter = ref('');
const selectedRows = ref<PersonnelScheduleRow[]>([]);
const batchDay = ref('all');
const batchShiftCode = ref('');
const batchOnlyEmpty = ref(true);
const isLoading = ref(false);
const isSaving = ref(false);
const isCopying = ref(false);
const errorMessage = ref('');
const lastSavedAt = ref('');

const weekDays = computed<ScheduleDay[]>(() => {
  const today = formatDate(new Date());
  const start = parseDate(weekStart.value);
  return WEEKDAY_LABELS.map((weekday, index) => {
    const date = formatDate(addDays(start, index));
    return {
      date,
      weekday,
      displayDate: `${String(parseDate(date).getMonth() + 1).padStart(2, '0')}/${String(parseDate(date).getDate()).padStart(2, '0')}`,
      isToday: date === today,
      isWeekend: index > 4
    };
  });
});
const weekRangeLabel = computed(() => {
  const first = weekDays.value[0];
  const last = weekDays.value[6];
  if (!first || !last) return '';
  return `${first.date.replaceAll('-', '.')} - ${last.date.replaceAll('-', '.')}`;
});
const departments = computed(() => Array.from(new Set(scheduleRows.value
  .map(row => row.departmentName)
  .filter(Boolean))).sort((left, right) => left.localeCompare(right, 'zh-CN')));
const filteredRows = computed(() => {
  const condition = keyword.value.trim().toLowerCase();
  return scheduleRows.value.filter(row => {
    if (departmentFilter.value && row.departmentName !== departmentFilter.value) return false;
    if (!condition) return true;
    return [row.empName, row.empId, row.departmentName, row.position, row.hierarchy]
      .some(value => value.toLowerCase().includes(condition));
  });
});
const shiftByCode = computed(() => new Map(shiftOptions.value.map(shift => [shift.code, shift])));
const hasShiftDictionary = computed(() => shiftOptions.value.length > 0);
const currentFingerprint = computed(() => scheduleFingerprint(scheduleRows.value, weekDays.value.map(day => day.date)));
const isDirty = computed(() => Boolean(baselineFingerprint.value) && currentFingerprint.value !== baselineFingerprint.value);
const canSave = computed(() => permissions.value.update && hasShiftDictionary.value && isDirty.value && !isLoading.value && !isSaving.value);
const assignmentCount = computed(() => scheduleRows.value.reduce((total, row) => (
  total + weekDays.value.filter(day => Boolean(row.assignments[day.date])).length
), 0));
const unassignedCount = computed(() => Math.max(scheduleRows.value.length * 7 - assignmentCount.value, 0));
const nightShiftCount = computed(() => scheduleRows.value.reduce((total, row) => (
  total + weekDays.value.filter(day => shiftByCode.value.get(row.assignments[day.date])?.category === 'night').length
), 0));
const leaveCount = computed(() => scheduleRows.value.reduce((total, row) => (
  total + weekDays.value.filter(day => shiftByCode.value.get(row.assignments[day.date])?.category === 'leave').length
), 0));
const dailyCoverage = computed(() => weekDays.value.map(day => {
  let working = 0;
  let rest = 0;
  let leave = 0;
  let unassigned = 0;
  scheduleRows.value.forEach(row => {
    const code = row.assignments[day.date];
    if (!code) {
      unassigned += 1;
      return;
    }
    const category = shiftByCode.value.get(code)?.category;
    if (category === 'rest') rest += 1;
    else if (category === 'leave') leave += 1;
    else working += 1;
  });
  return {date: day.date, weekday: day.weekday, working, rest, leave, unassigned};
}));
const consecutiveNightWarnings = computed(() => scheduleRows.value.filter(row => {
  let consecutive = 0;
  return weekDays.value.some(day => {
    const isNight = shiftByCode.value.get(row.assignments[day.date])?.category === 'night';
    consecutive = isNight ? consecutive + 1 : 0;
    return consecutive >= 3;
  });
}).length);
const hasScheduleData = computed(() => scheduleRows.value.length > 0);
const scheduleStatus = computed(() => {
  if (isLoading.value) return '正在同步排班';
  if (isSaving.value) return '正在保存';
  if (isDirty.value) return '有未保存修改';
  if (lastSavedAt.value) return `已保存 ${lastSavedAt.value}`;
  return '数据已同步';
});

function parseDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year || 1970, (month || 1) - 1, day || 1);
}

function formatDate(value: Date) {
  return [value.getFullYear(), value.getMonth() + 1, value.getDate()]
    .map((part, index) => index === 0 ? String(part) : String(part).padStart(2, '0'))
    .join('-');
}

function startOfWeek(value: Date) {
  const result = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const weekday = result.getDay() || 7;
  result.setDate(result.getDate() - weekday + 1);
  return result;
}

function addDays(value: Date, days: number) {
  const result = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  result.setDate(result.getDate() + days);
  return result;
}

function cloneRows(rows: PersonnelScheduleRow[]) {
  return rows.map(row => ({...row, assignments: {...row.assignments}, versions: {...row.versions}}));
}

function scheduleFingerprint(rows: PersonnelScheduleRow[], dates: string[]) {
  return JSON.stringify(rows
    .map(row => ({
      key: row.staffId || row.empId,
      assignments: dates.map(date => [date, row.assignments[date] || ''])
    }))
    .sort((left, right) => String(left.key).localeCompare(String(right.key))));
}

function rowIdentity(value: unknown) {
  const row = value as PersonnelScheduleRow;
  return row.staffId ? `staff:${row.staffId}` : `employee:${row.empId}`;
}

function applySchedule(result: PersonnelScheduleWeek) {
  scheduleRows.value = cloneRows(result.rows);
  shiftOptions.value = result.shifts;
  permissions.value = result.permissions;
  baselineFingerprint.value = scheduleFingerprint(scheduleRows.value, weekDays.value.map(day => day.date));
  selectedRows.value = [];
  batchDay.value = 'all';
  batchShiftCode.value = '';
}

function schedulingError(error: unknown, fallback: string) {
  if (error instanceof PersonnelMaintainApiError && error.status === 403) return error.message || '当前账号没有排班管理权限';
  if (error instanceof PersonnelMaintainApiError && (error.status === 404 || error.status === 501)) {
    return '当前项目尚未提供排班服务，请联系系统管理员确认后端资源与菜单配置';
  }
  if (error instanceof PersonnelMaintainApiError && error.status === 409) return '排班已被其他用户修改，请刷新后重新编辑';
  return error instanceof Error ? error.message : fallback;
}

async function loadWeek(targetWeekStart = weekStart.value) {
  if (!props.projectId) {
    scheduleRows.value = [];
    errorMessage.value = '未获取项目上下文，页面不会发起排班请求';
    return;
  }
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const result = await getPersonnelScheduleWeek(context.value, targetWeekStart);
    applySchedule(result);
  } catch (error) {
    scheduleRows.value = [];
    shiftOptions.value = [];
    permissions.value = {query: false, create: false, update: false, delete: false};
    baselineFingerprint.value = '';
    errorMessage.value = schedulingError(error, '排班数据加载失败');
  } finally {
    isLoading.value = false;
  }
}

async function confirmDiscardChanges() {
  if (!isDirty.value) return true;
  try {
    await ElMessageBox.confirm('当前排班有未保存修改，继续后这些修改将丢失。', '放弃未保存修改', {
      type: 'warning',
      confirmButtonText: '放弃修改',
      cancelButtonText: '继续编辑'
    });
    return true;
  } catch {
    return false;
  }
}

async function moveWeek(offset: number) {
  if (!await confirmDiscardChanges()) return;
  const nextWeek = formatDate(addDays(parseDate(weekStart.value), offset * 7));
  weekStart.value = nextWeek;
  weekPicker.value = parseDate(nextWeek);
  await loadWeek(nextWeek);
}

async function chooseWeek(value: unknown) {
  const selected = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(selected.getTime())) return;
  const nextWeek = formatDate(startOfWeek(selected));
  if (nextWeek === weekStart.value) return;
  if (!await confirmDiscardChanges()) {
    weekPicker.value = parseDate(weekStart.value);
    return;
  }
  weekStart.value = nextWeek;
  weekPicker.value = parseDate(nextWeek);
  await loadWeek(nextWeek);
}

async function goCurrentWeek() {
  const current = formatDate(startOfWeek(new Date()));
  if (current === weekStart.value) return;
  if (!await confirmDiscardChanges()) return;
  weekStart.value = current;
  weekPicker.value = parseDate(current);
  await loadWeek(current);
}

async function refreshWeek() {
  if (!await confirmDiscardChanges()) return;
  await loadWeek();
}

async function openShiftMaintenance() {
  if (!await confirmDiscardChanges()) return;
  await router.push({path: '/personnel/shift-maintenance', query: route.query});
}

function updateAssignment(value: unknown, date: string, selectedValue: unknown) {
  const row = value as PersonnelScheduleRow;
  const shiftCode = String(selectedValue || '').trim();
  if (shiftCode) row.assignments[date] = shiftCode;
  else delete row.assignments[date];
}

function shiftTone(code: string) {
  const category = shiftByCode.value.get(code)?.category || 'other';
  return `is-${category}`;
}

function shiftTime(shift: PersonnelScheduleShift) {
  if (!shift.startTime && !shift.endTime) return '';
  return `${shift.startTime || '--:--'}-${shift.endTime || '--:--'}`;
}

function applyBatchSchedule() {
  if (!selectedRows.value.length) {
    ElMessage.warning('请先选择需要排班的人员');
    return;
  }
  if (!batchShiftCode.value) {
    ElMessage.warning('请选择班次');
    return;
  }
  const dates = batchDay.value === 'all'
    ? weekDays.value.map(day => day.date)
    : [batchDay.value];
  let changed = 0;
  selectedRows.value.forEach(row => {
    dates.forEach(date => {
      if (batchOnlyEmpty.value && row.assignments[date]) return;
      if (row.assignments[date] === batchShiftCode.value) return;
      row.assignments[date] = batchShiftCode.value;
      changed += 1;
    });
  });
  if (changed) ElMessage.success(`已更新 ${changed} 个班次`);
  else ElMessage.info('没有需要更新的空班');
}

function restoreChanges() {
  if (!isDirty.value) return;
  void loadWeek();
}

async function copyPreviousWeek() {
  if (!permissions.value.update || isCopying.value) return;
  if (isDirty.value) {
    try {
      await ElMessageBox.confirm('复制上周排班会覆盖本周当前编辑内容。', '复制上周排班', {
        type: 'warning',
        confirmButtonText: '继续复制',
        cancelButtonText: '取消'
      });
    } catch {
      return;
    }
  }
  isCopying.value = true;
  try {
    const previousWeekStart = formatDate(addDays(parseDate(weekStart.value), -7));
    const previous = await getPersonnelScheduleWeek(context.value, previousWeekStart);
    const previousByStaffId = new Map(previous.rows.filter(row => row.staffId).map(row => [row.staffId, row]));
    const previousByEmployeeNumber = new Map(previous.rows.filter(row => row.empId).map(row => [row.empId, row]));
    let copied = 0;
    scheduleRows.value.forEach(row => {
      const previousRow = previousByStaffId.get(row.staffId) || previousByEmployeeNumber.get(row.empId);
      weekDays.value.forEach((day, index) => {
        const previousDate = formatDate(addDays(parseDate(previousWeekStart), index));
        const shiftCode = previousRow?.assignments[previousDate] || '';
        if (shiftCode) {
          row.assignments[day.date] = shiftCode;
          copied += 1;
        } else {
          delete row.assignments[day.date];
        }
      });
    });
    previous.shifts.forEach(shift => {
      if (!shiftOptions.value.some(option => option.code === shift.code)) shiftOptions.value.push(shift);
    });
    if (copied) ElMessage.success(`已复制 ${copied} 个班次，请确认后保存`);
    else ElMessage.warning('上周没有可复制的排班记录');
  } catch (error) {
    ElMessage.error(schedulingError(error, '上周排班加载失败'));
  } finally {
    isCopying.value = false;
  }
}

function buildSaveInput(): PersonnelScheduleSaveInput {
  const weekDates = weekDays.value.map(day => day.date);
  return {
    weekDates,
    rows: scheduleRows.value.map(row => ({
      staffId: row.staffId,
      userId: row.userId,
      empid: row.empId,
      empname: row.empName,
      cengji: row.hierarchy,
      gongling: row.seniority,
      paiban: Object.fromEntries(weekDates.map(date => {
        const shiftId = Number(row.assignments[date]);
        return [date, Number.isInteger(shiftId) && shiftId > 0 ? shiftId : null];
      })),
      versions: Object.fromEntries(weekDates.map(date => [date, row.versions[date] ?? 0]))
    }))
  };
}

async function saveSchedule() {
  if (!canSave.value) return;
  isSaving.value = true;
  errorMessage.value = '';
  try {
    const saved = await savePersonnelScheduleWeek(context.value, buildSaveInput());
    if (saved) applySchedule({...saved, shifts: shiftOptions.value, permissions: permissions.value});
    else baselineFingerprint.value = currentFingerprint.value;
    lastSavedAt.value = new Intl.DateTimeFormat('zh-CN', {hour: '2-digit', minute: '2-digit', hour12: false}).format(new Date());
    ElMessage.success('本周排班已保存');
  } catch (error) {
    errorMessage.value = schedulingError(error, '排班保存失败');
  } finally {
    isSaving.value = false;
  }
}

function beforeUnload(event: BeforeUnloadEvent) {
  if (!isDirty.value) return;
  event.preventDefault();
  event.returnValue = '';
}

watch(() => [props.projectId, props.accessToken], () => void loadWeek());

onMounted(() => {
  window.addEventListener('beforeunload', beforeUnload);
  void loadWeek();
});

onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload));
</script>

<template>
  <section class="nurse-scheduling-page">
    <header class="schedule-header">
      <div class="schedule-heading">
        <div class="schedule-title-row">
          <h1>护士排班</h1>
          <ElTag v-if="isDirty" type="warning" effect="plain" size="small">未保存</ElTag>
        </div>
        <p>按周维护护理人员班次与出勤安排</p>
      </div>
      <div class="schedule-header-actions">
        <ElButton :icon="Setting" @click="openShiftMaintenance">班次维护</ElButton>
        <ElButton :icon="CopyDocument" :loading="isCopying" :disabled="!permissions.update || !hasScheduleData || !hasShiftDictionary" @click="copyPreviousWeek">复制上周</ElButton>
        <ElButton :icon="Refresh" :loading="isLoading" @click="refreshWeek">刷新</ElButton>
        <ElButton type="primary" :icon="Upload" :loading="isSaving" :disabled="!canSave" @click="saveSchedule">保存排班</ElButton>
      </div>
    </header>

    <div class="schedule-period-bar">
      <div class="week-navigation" aria-label="排班周选择">
        <ElButton :icon="ArrowLeft" circle title="上一周" aria-label="上一周" @click="moveWeek(-1)" />
        <div class="week-current">
          <Calendar aria-hidden="true" />
          <span><strong>{{ weekRangeLabel }}</strong><small>{{ scheduleStatus }}</small></span>
        </div>
        <ElButton :icon="ArrowRight" circle title="下一周" aria-label="下一周" @click="moveWeek(1)" />
        <ElDatePicker
          v-model="weekPicker"
          class="week-date-picker"
          type="date"
          :clearable="false"
          format="YYYY-MM-DD"
          aria-label="选择排班周内日期"
          @change="chooseWeek"
        />
        <ElButton @click="goCurrentWeek">本周</ElButton>
      </div>
      <div class="schedule-filters" aria-label="排班筛选">
        <ElSelect v-model="departmentFilter" clearable placeholder="全部科室" class="department-filter">
          <ElOption v-for="department in departments" :key="department" :label="department" :value="department" />
        </ElSelect>
        <ElInput v-model="keyword" clearable :prefix-icon="Search" placeholder="搜索姓名、工号或岗位" class="staff-search" />
        <span class="filter-result">{{ filteredRows.length }}/{{ scheduleRows.length }} 人</span>
      </div>
    </div>

    <div v-if="hasScheduleData" class="schedule-overview" aria-label="本周排班概览">
      <dl class="overview-totals">
        <div><dt>排班人员</dt><dd>{{ scheduleRows.length }}</dd></div>
        <div><dt>已排班次</dt><dd>{{ assignmentCount }}</dd></div>
        <div><dt>待排班次</dt><dd :class="{'has-attention': unassignedCount > 0}">{{ unassignedCount }}</dd></div>
        <div><dt>夜班</dt><dd>{{ nightShiftCount }}</dd></div>
        <div><dt>请假</dt><dd>{{ leaveCount }}</dd></div>
        <div><dt>夜班提醒</dt><dd :class="{'has-attention': consecutiveNightWarnings > 0}">{{ consecutiveNightWarnings }}</dd></div>
      </dl>
      <div class="daily-coverage" aria-label="每日在岗人数">
        <div v-for="coverage in dailyCoverage" :key="coverage.date">
          <span>{{ coverage.weekday }}</span>
          <strong>{{ coverage.working }}<small> 在岗</small></strong>
          <small><span>{{ coverage.rest }}休</span><span>{{ coverage.leave }}假</span><span>{{ coverage.unassigned }}未</span></small>
        </div>
      </div>
    </div>

    <ElAlert
      v-if="errorMessage"
      class="schedule-alert"
      type="error"
      :closable="false"
      :title="errorMessage"
      show-icon
    >
      <template #default>
        <ElButton link type="primary" @click="loadWeek()">重新加载</ElButton>
      </template>
    </ElAlert>

    <ElAlert
      v-else-if="hasScheduleData && !isLoading && !hasShiftDictionary"
      class="schedule-alert"
      type="warning"
      :closable="false"
      title="当前项目尚未配置启用班次，请先在班次维护中新增并启用班次"
      show-icon
    >
      <template #default>
        <ElButton link type="primary" @click="openShiftMaintenance">前往班次维护</ElButton>
      </template>
    </ElAlert>

    <div v-if="selectedRows.length" class="batch-toolbar" aria-label="批量排班">
      <span class="batch-selection"><Select aria-hidden="true" />已选择 {{ selectedRows.length }} 人</span>
      <ElSelect v-model="batchDay" class="batch-day" aria-label="批量排班日期">
        <ElOption label="整周" value="all" />
        <ElOption v-for="day in weekDays" :key="day.date" :label="`${day.weekday} ${day.displayDate}`" :value="day.date" />
      </ElSelect>
      <ElSelect v-model="batchShiftCode" clearable class="batch-shift" placeholder="选择班次" aria-label="批量排班班次">
        <ElOption v-for="shift in shiftOptions" :key="shift.code" :label="shift.name" :value="shift.code">
          <span class="shift-option"><i :class="shiftTone(shift.code)"></i><strong>{{ shift.name }}</strong><small>{{ shiftTime(shift) }}</small></span>
        </ElOption>
      </ElSelect>
      <ElCheckbox v-model="batchOnlyEmpty">仅填空班</ElCheckbox>
      <ElButton type="primary" plain :disabled="!hasShiftDictionary" @click="applyBatchSchedule">应用</ElButton>
    </div>

    <div class="schedule-content">
      <div v-if="isLoading && !scheduleRows.length" class="schedule-skeleton" aria-label="正在加载排班">
        <span v-for="index in 56" :key="index"></span>
      </div>

      <ElEmpty
        v-else-if="!scheduleRows.length"
        :description="errorMessage ? '排班数据暂不可用' : '当前周暂无可排班人员'"
      >
        <ElButton v-if="!errorMessage" :icon="Refresh" @click="loadWeek()">刷新排班</ElButton>
      </ElEmpty>

      <ElTable
        v-else
        :data="filteredRows"
        :row-key="rowIdentity"
        height="100%"
        class="schedule-table"
        empty-text="没有符合筛选条件的人员"
        @selection-change="selectedRows = $event"
      >
        <ElTableColumn type="selection" width="40" fixed reserve-selection />
        <ElTableColumn label="护理人员" width="156" fixed>
          <template #default="scope">
            <div class="nurse-cell">
              <span class="nurse-avatar">{{ scope.row.empName.slice(-1) || '?' }}</span>
              <span class="nurse-copy">
                <strong>{{ scope.row.empName || '未命名人员' }}</strong>
                <small>{{ scope.row.empId || '无工号' }}</small>
              </span>
            </div>
          </template>
        </ElTableColumn>
        <ElTableColumn label="岗位" width="96" fixed show-overflow-tooltip>
          <template #default="scope">
            <span class="position-cell">{{ scope.row.position || scope.row.hierarchy || '未配置' }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn
          v-for="day in weekDays"
          :key="day.date"
          :label="day.weekday"
          width="98"
          :class-name="day.isWeekend ? 'weekend-column' : ''"
          :label-class-name="day.isWeekend ? 'weekend-column' : ''"
        >
          <template #header>
            <div class="day-heading" :class="{'is-today': day.isToday}">
              <strong>{{ day.weekday }}</strong>
              <small>{{ day.displayDate }}</small>
              <span v-if="day.isToday">今天</span>
            </div>
          </template>
          <template #default="scope">
            <ElSelect
              :model-value="scope.row.assignments[day.date] || ''"
              clearable
              :disabled="!permissions.update || !hasShiftDictionary"
              :class="['schedule-cell-select', shiftTone(scope.row.assignments[day.date] || '')]"
              placeholder="未排"
              :aria-label="`${scope.row.empName}${day.weekday}班次`"
              @update:model-value="updateAssignment(scope.row, day.date, $event)"
            >
              <ElOption v-for="shift in shiftOptions" :key="shift.code" :label="shift.name" :value="shift.code">
                <span class="shift-option"><i :class="shiftTone(shift.code)"></i><strong>{{ shift.name }}</strong><small>{{ shiftTime(shift) }}</small></span>
              </ElOption>
            </ElSelect>
          </template>
        </ElTableColumn>
        <ElTableColumn label="周班次" width="64" fixed="right" align="center">
          <template #default="scope">
            <strong class="weekly-count">{{ weekDays.filter(day => scope.row.assignments[day.date]).length }}</strong>
          </template>
        </ElTableColumn>
      </ElTable>
    </div>

    <footer class="schedule-footer">
      <div class="shift-legend" aria-label="班次图例">
        <span v-for="shift in shiftOptions" :key="shift.code"><i :class="shiftTone(shift.code)"></i>{{ shift.name }}<small v-if="shiftTime(shift)">{{ shiftTime(shift) }}</small></span>
        <span v-if="!shiftOptions.length" class="legend-empty">尚未配置启用班次</span>
      </div>
      <div class="footer-actions">
        <span v-if="isDirty" role="status">修改尚未保存</span>
        <ElButton v-if="isDirty" @click="restoreChanges">撤销修改</ElButton>
        <ElButton type="primary" :loading="isSaving" :disabled="!canSave" @click="saveSchedule">保存排班</ElButton>
      </div>
    </footer>
  </section>
</template>

<style scoped>
.nurse-scheduling-page {
  display: flex;
  height: 100%;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  color: #1e3440;
  background: #f3f6f8;
  --schedule-accent: #087f78;
  --schedule-accent-soft: #e7f5f3;
  --schedule-line: #dbe4e8;
}

.schedule-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 22px 14px;
  border-bottom: 1px solid var(--schedule-line);
  background: #fff;
}

.schedule-title-row,
.schedule-header-actions,
.week-navigation,
.schedule-filters,
.batch-toolbar,
.footer-actions,
.shift-legend {
  display: flex;
  align-items: center;
}

.schedule-title-row { gap: 9px; }
.schedule-heading h1 { margin: 0; color: #17323e; font-size: 20px; line-height: 1.25; letter-spacing: 0; }
.schedule-heading p { margin: 4px 0 0; color: #61737c; font-size: 12px; }
.schedule-header-actions { gap: 8px; }

.schedule-period-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 22px;
  border-bottom: 1px solid var(--schedule-line);
  background: #fff;
}

.week-navigation { gap: 7px; min-width: 0; }
.week-current { display: flex; min-width: 194px; align-items: center; gap: 9px; padding: 0 5px; }
.week-current > svg { width: 18px; height: 18px; flex: 0 0 auto; color: var(--schedule-accent); }
.week-current > span { display: grid; min-width: 0; gap: 2px; }
.week-current strong { color: #213b47; font-size: 13px; white-space: nowrap; }
.week-current small { color: #71828a; font-size: 11px; }
.week-date-picker { width: 132px; }
.schedule-filters { justify-content: flex-end; gap: 8px; }
.department-filter { width: 132px; }
.staff-search { width: 220px; }
.filter-result { min-width: 52px; color: #60747e; font-size: 12px; text-align: right; white-space: nowrap; }

.schedule-overview {
  display: grid;
  grid-template-columns: minmax(480px, .8fr) minmax(520px, 1.2fr);
  gap: 18px;
  padding: 12px 22px;
  border-bottom: 1px solid var(--schedule-line);
  background: #f8fafb;
}

.overview-totals {
  display: grid;
  grid-template-columns: repeat(6, minmax(72px, 1fr));
  gap: 0;
  margin: 0;
}

.overview-totals > div { min-width: 0; padding: 4px 13px; border-right: 1px solid #dfe7ea; }
.overview-totals > div:first-child { padding-left: 0; }
.overview-totals > div:last-child { border-right: 0; }
.overview-totals dt { overflow: hidden; color: #657881; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.overview-totals dd { margin: 3px 0 0; color: #183743; font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.overview-totals dd.has-attention { color: #b85f0a; }

.daily-coverage { display: grid; grid-template-columns: repeat(7, minmax(62px, 1fr)); gap: 5px; }
.daily-coverage > div { display: grid; gap: 1px; min-width: 0; padding: 5px 7px; border-radius: 6px; background: #edf3f5; }
.daily-coverage span { color: #667983; font-size: 10px; }
.daily-coverage strong { color: #1e4651; font-size: 14px; font-variant-numeric: tabular-nums; }
.daily-coverage strong small { color: #59717b; font-size: 10px; font-weight: 500; }
.daily-coverage > div > small { display: flex; justify-content: space-between; gap: 2px; color: #72858e; font-size: 10px; white-space: nowrap; }

.schedule-alert { margin: 12px 22px 0; }
.schedule-alert :deep(.el-alert__content) { display: flex; align-items: center; gap: 10px; }
.schedule-alert :deep(.el-alert__description) { margin: 0; }

.batch-toolbar {
  flex-wrap: wrap;
  gap: 8px;
  padding: 9px 22px;
  border-bottom: 1px solid #b9ddd8;
  background: var(--schedule-accent-soft);
}

.batch-selection { display: inline-flex; align-items: center; gap: 6px; margin-right: 4px; color: #16635e; font-size: 12px; font-weight: 650; }
.batch-selection svg { width: 16px; height: 16px; }
.batch-day { width: 132px; }
.batch-shift { width: 148px; }

.schedule-content { min-height: 0; flex: 1 1 auto; padding: 12px 22px 0; overflow: hidden; }
.schedule-table { height: 100%; border: 1px solid var(--schedule-line); border-bottom: 0; border-radius: 7px 7px 0 0; }
.schedule-table :deep(.el-table__header th) { height: 49px; padding: 0; color: #526872; background: #f1f5f6; font-size: 11px; font-weight: 650; }
.schedule-table :deep(.el-table__body td) { height: 51px; padding: 5px 0; }
.schedule-table :deep(.el-table__cell) { border-right-color: #e4ebee; }
.schedule-table :deep(.weekend-column) { background: #f8fafb; }
.schedule-table :deep(.el-table__row:hover > td.el-table__cell) { background: #f3f8f8; }
.schedule-table :deep(.el-table-fixed-column--left),
.schedule-table :deep(.el-table-fixed-column--right) { background: #fff; }

.day-heading { display: grid; place-items: center; gap: 1px; line-height: 1.15; }
.day-heading strong { color: #445d67; font-size: 11px; }
.day-heading small { color: #7b8d95; font-size: 10px; font-variant-numeric: tabular-nums; }
.day-heading span { margin-top: 1px; color: var(--schedule-accent); font-size: 10px; font-weight: 700; }
.day-heading.is-today strong { color: var(--schedule-accent); }

.nurse-cell { display: flex; min-width: 0; align-items: center; gap: 9px; }
.nurse-avatar { display: grid; width: 30px; height: 30px; flex: 0 0 30px; place-items: center; border-radius: 6px; color: #08736d; background: #e3f2f0; font-size: 12px; font-weight: 700; }
.nurse-copy { display: grid; min-width: 0; gap: 2px; }
.nurse-copy strong,
.nurse-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nurse-copy strong { color: #24424f; font-size: 12px; }
.nurse-copy small { color: #7a8c94; font-size: 10px; font-variant-numeric: tabular-nums; }
.position-cell { color: #536a74; font-size: 11px; }
.weekly-count { color: #284c57; font-size: 13px; font-variant-numeric: tabular-nums; }

.schedule-cell-select { width: 100%; }
.schedule-cell-select :deep(.el-select__wrapper) { min-height: 31px; border-radius: 5px; box-shadow: inset 0 0 0 1px #dce5e8; }
.schedule-cell-select :deep(.el-select__placeholder) { color: #687c85; font-size: 11px; }
.schedule-cell-select :deep(.el-select__selected-item) { font-size: 11px; font-weight: 650; }
.schedule-cell-select.is-day :deep(.el-select__wrapper) { color: #0b6963; background: #e5f4f1; box-shadow: inset 0 0 0 1px #b4dcd6; }
.schedule-cell-select.is-evening :deep(.el-select__wrapper) { color: #2d5e98; background: #edf4fc; box-shadow: inset 0 0 0 1px #c6d9ef; }
.schedule-cell-select.is-night :deep(.el-select__wrapper) { color: #4c4f83; background: #f0f0fa; box-shadow: inset 0 0 0 1px #d1d2eb; }
.schedule-cell-select.is-leave :deep(.el-select__wrapper) { color: #a24f0c; background: #fff1e4; box-shadow: inset 0 0 0 1px #f1c99f; }
.schedule-cell-select.is-rest :deep(.el-select__wrapper) { color: #5c6d75; background: #f0f3f4; box-shadow: inset 0 0 0 1px #d6dfe2; }
.schedule-cell-select.is-other :deep(.el-select__wrapper) { color: #49606b; background: #eef3f5; box-shadow: inset 0 0 0 1px #d4dfe3; }

.shift-option { display: grid; grid-template-columns: 9px minmax(0, 1fr) auto; align-items: center; gap: 7px; }
.shift-option i,
.shift-legend i { width: 8px; height: 8px; border-radius: 2px; background: #94a3a8; }
.shift-option i.is-day,
.shift-legend i.is-day { background: #15958b; }
.shift-option i.is-evening,
.shift-legend i.is-evening { background: #4e82be; }
.shift-option i.is-night,
.shift-legend i.is-night { background: #696aa4; }
.shift-option i.is-leave,
.shift-legend i.is-leave { background: #d67b2b; }
.shift-option i.is-rest,
.shift-legend i.is-rest { background: #8b9ba2; }
.shift-option strong { overflow: hidden; color: #304b56; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.shift-option small { color: #809097; font-size: 10px; font-variant-numeric: tabular-nums; }

.schedule-skeleton {
  display: grid;
  min-width: 1080px;
  grid-template-columns: 40px 156px 96px repeat(7, 98px) 64px;
  grid-auto-rows: 48px;
  gap: 1px;
  overflow: hidden;
  border: 1px solid var(--schedule-line);
  border-radius: 7px;
  background: #dfe7ea;
}
.schedule-skeleton span { background: linear-gradient(90deg, #edf2f4, #f8fafb, #edf2f4); background-size: 220% 100%; }

.schedule-footer {
  display: flex;
  min-height: 54px;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 10px 22px 12px;
  border-top: 1px solid var(--schedule-line);
  background: #fff;
}
.shift-legend { flex-wrap: wrap; gap: 8px 13px; min-width: 0; }
.shift-legend > span { display: inline-flex; align-items: center; gap: 5px; color: #536b74; font-size: 10px; white-space: nowrap; }
.shift-legend small { color: #87969c; font-variant-numeric: tabular-nums; }
.legend-empty { color: #8a989e !important; }
.footer-actions { flex: 0 0 auto; gap: 8px; }
.footer-actions > span { color: #aa5b12; font-size: 11px; }

@media (prefers-reduced-motion: no-preference) {
  .schedule-skeleton span { animation: schedule-loading 1.25s ease-in-out infinite; }
}

@keyframes schedule-loading { to { background-position: -120% 0; } }

@media (max-width: 1180px) {
  .schedule-header,
  .schedule-period-bar { align-items: flex-start; flex-direction: column; }
  .schedule-header-actions,
  .schedule-filters { width: 100%; justify-content: flex-start; }
  .schedule-period-bar { gap: 10px; }
  .schedule-overview { grid-template-columns: 1fr; }
  .schedule-filters { justify-content: flex-end; }
}

@media (max-width: 760px) {
  .schedule-header,
  .schedule-period-bar,
  .schedule-overview,
  .batch-toolbar,
  .schedule-content,
  .schedule-footer { padding-right: 14px; padding-left: 14px; }
  .overview-totals { grid-template-columns: repeat(3, minmax(90px, 1fr)); row-gap: 9px; }
  .overview-totals > div:nth-child(3) { border-right: 0; }
  .schedule-header-actions,
  .week-navigation,
  .schedule-filters { flex-wrap: wrap; }
  .week-navigation { width: 100%; }
  .schedule-filters { justify-content: flex-start; }
  .staff-search { width: min(260px, 100%); }
  .daily-coverage { grid-template-columns: repeat(7, minmax(70px, 1fr)); overflow-x: auto; }
  .schedule-footer { align-items: flex-start; flex-direction: column; }
  .footer-actions { width: 100%; justify-content: flex-end; }
}
</style>
