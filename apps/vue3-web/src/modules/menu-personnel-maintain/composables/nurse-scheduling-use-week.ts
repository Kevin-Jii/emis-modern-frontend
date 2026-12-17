import {onBeforeUnmount, onMounted, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElMessageBox} from 'element-plus';
import {getPersonnelScheduleWeek, type PersonnelScheduleWeek} from '../personnel-scheduling-api';
import {
  addDays,
  cloneRows,
  formatDate,
  parseDate,
  scheduleFingerprint,
  schedulingError,
  startOfWeek,
  type NurseSchedulingProps
} from './nurse-scheduling-shared';
import type {useNurseSchedulingState} from './nurse-scheduling-use-state';

export function useNurseSchedulingWeek(
  props: NurseSchedulingProps,
  state: ReturnType<typeof useNurseSchedulingState>
) {
  const route = useRoute();
  const router = useRouter();
  const {
    context, weekStart, weekPicker, scheduleRows, shiftOptions, permissions, baselineFingerprint,
    selectedRows, batchDay, batchShiftCode, isLoading, errorMessage, weekDays, isDirty
  } = state;

  function applySchedule(result: PersonnelScheduleWeek) {
    scheduleRows.value = cloneRows(result.rows);
    shiftOptions.value = result.shifts;
    permissions.value = result.permissions;
    baselineFingerprint.value = scheduleFingerprint(scheduleRows.value, weekDays.value.map(day => day.date));
    selectedRows.value = [];
    batchDay.value = 'all';
    batchShiftCode.value = '';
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

  return {applySchedule, loadWeek, moveWeek, chooseWeek, goCurrentWeek, refreshWeek, openShiftMaintenance};
}
