import {ElMessage, ElMessageBox} from 'element-plus';
import {
  getPersonnelScheduleWeek,
  savePersonnelScheduleWeek,
  type PersonnelScheduleRow,
  type PersonnelScheduleSaveInput,
  type PersonnelScheduleShift
} from '../personnel-scheduling-api';
import {addDays, formatDate, parseDate, schedulingError} from './nurse-scheduling-shared';
import type {useNurseSchedulingState} from './nurse-scheduling-use-state';
import type {useNurseSchedulingWeek} from './nurse-scheduling-use-week';

export function useNurseSchedulingEditing(
  state: ReturnType<typeof useNurseSchedulingState>,
  week: ReturnType<typeof useNurseSchedulingWeek>
) {
  const {
    context, weekStart, scheduleRows, shiftOptions, permissions, baselineFingerprint,
    selectedRows, batchDay, batchShiftCode, batchOnlyEmpty, isSaving, isCopying, errorMessage,
    lastSavedAt, weekDays, shiftByCode, currentFingerprint, isDirty, canSave
  } = state;
  const {applySchedule, loadWeek} = week;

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

  return {updateAssignment, shiftTone, shiftTime, applyBatchSchedule, restoreChanges, copyPreviousWeek, saveSchedule};
}
