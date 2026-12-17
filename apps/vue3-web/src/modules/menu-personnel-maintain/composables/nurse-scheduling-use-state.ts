import {computed, ref} from 'vue';
import type {PersonnelMaintainApiContext, PersonnelPermissions} from '../personnel-maintain-api';
import type {PersonnelScheduleRow, PersonnelScheduleShift} from '../personnel-scheduling-api';
import {
  WEEKDAY_LABELS,
  addDays,
  formatDate,
  parseDate,
  scheduleFingerprint,
  startOfWeek,
  type NurseSchedulingProps,
  type ScheduleDay
} from './nurse-scheduling-shared';

export function useNurseSchedulingState(props: NurseSchedulingProps) {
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

  return {
    context, weekStart, weekPicker, scheduleRows, shiftOptions, permissions, baselineFingerprint,
    keyword, departmentFilter, selectedRows, batchDay, batchShiftCode, batchOnlyEmpty,
    isLoading, isSaving, isCopying, errorMessage, lastSavedAt, weekDays, weekRangeLabel,
    departments, filteredRows, shiftByCode, hasShiftDictionary, currentFingerprint, isDirty,
    canSave, assignmentCount, unassignedCount, nightShiftCount, leaveCount, dailyCoverage,
    consecutiveNightWarnings, hasScheduleData, scheduleStatus
  };
}
