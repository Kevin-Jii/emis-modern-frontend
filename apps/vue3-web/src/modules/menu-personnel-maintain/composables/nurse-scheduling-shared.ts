import {PersonnelMaintainApiError} from '../personnel-maintain-api';
import type {PersonnelScheduleRow} from '../personnel-scheduling-api';

export type NurseSchedulingProps = {projectId: string; apiBaseUrl: string; accessToken?: string};
export type ScheduleDay = {date: string; weekday: string; displayDate: string; isToday: boolean; isWeekend: boolean};

export const WEEKDAY_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export function parseDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year || 1970, (month || 1) - 1, day || 1);
}

export function formatDate(value: Date) {
  return [value.getFullYear(), value.getMonth() + 1, value.getDate()]
    .map((part, index) => index === 0 ? String(part) : String(part).padStart(2, '0'))
    .join('-');
}

export function startOfWeek(value: Date) {
  const result = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const weekday = result.getDay() || 7;
  result.setDate(result.getDate() - weekday + 1);
  return result;
}

export function addDays(value: Date, days: number) {
  const result = new Date(value.getFullYear(), value.getMonth(), value.getDate());
  result.setDate(result.getDate() + days);
  return result;
}

export function cloneRows(rows: PersonnelScheduleRow[]) {
  return rows.map(row => ({...row, assignments: {...row.assignments}, versions: {...row.versions}}));
}

export function scheduleFingerprint(rows: PersonnelScheduleRow[], dates: string[]) {
  return JSON.stringify(rows
    .map(row => ({
      key: row.staffId || row.empId,
      assignments: dates.map(date => [date, row.assignments[date] || ''])
    }))
    .sort((left, right) => String(left.key).localeCompare(String(right.key))));
}

export function rowIdentity(value: unknown) {
  const row = value as PersonnelScheduleRow;
  return row.staffId ? `staff:${row.staffId}` : `employee:${row.empId}`;
}

export function schedulingError(error: unknown, fallback: string) {
  if (error instanceof PersonnelMaintainApiError && error.status === 403) return error.message || '当前账号没有排班管理权限';
  if (error instanceof PersonnelMaintainApiError && (error.status === 404 || error.status === 501)) {
    return '当前项目尚未提供排班服务，请联系系统管理员确认后端资源与菜单配置';
  }
  if (error instanceof PersonnelMaintainApiError && error.status === 409) return '排班已被其他用户修改，请刷新后重新编辑';
  return error instanceof Error ? error.message : fallback;
}
