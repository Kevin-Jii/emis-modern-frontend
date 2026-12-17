import {PersonnelMaintainApiError} from '../personnel-maintain-api';
import {
  formatPersonnelShiftDuration,
  type PersonnelShift,
  type PersonnelShiftCreateInput
} from '../personnel-shift-maintenance-api';

export type PersonnelShiftMaintenancePageProps = {projectId: string; apiBaseUrl: string; accessToken?: string};
export type PersonnelShiftDialogMode = 'create' | 'edit' | null;
export type PersonnelShiftForm = PersonnelShiftCreateInput & {banciId: number; version: number};
export type PersonnelShiftMoveDirection = 'top' | 'up' | 'down' | 'bottom';

export function emptyShiftForm(): PersonnelShiftForm {
  return {
    banciId: 0,
    banciName: '',
    startBsz: '08:00',
    endBsz: '16:00',
    qjColor: '#17303D',
    bjColor: '#E8F5F7',
    typefaceSize: 14,
    bold: false,
    useflag: 1,
    version: 0
  };
}

export function shiftErrorText(error: unknown, fallback: string) {
  if (error instanceof PersonnelMaintainApiError && error.status === 403) return error.message || '当前账号没有班次维护权限';
  if (error instanceof PersonnelMaintainApiError && error.status === 409) return '班次已被其他用户修改，请刷新后重试';
  if (error instanceof PersonnelMaintainApiError && (error.status === 404 || error.status === 501)) {
    return '当前项目尚未提供班次维护服务，请联系系统管理员检查后端资源配置';
  }
  return error instanceof Error ? error.message : fallback;
}

export function shiftFromRow(value: unknown) {
  return value as PersonnelShift;
}

export function rowPreviewStyle(row: PersonnelShift) {
  return {
    color: row.qjColor || '#17303D',
    backgroundColor: row.bjColor || '#FFFFFF',
    fontSize: `${Math.min(Math.max(row.typefaceSize || 14, 11), 18)}px`,
    fontWeight: row.bold ? '700' : '400'
  };
}

export function timeRange(row: PersonnelShift) {
  return row.banshizhi || `${row.startBsz}-${row.endBsz}`;
}

export function durationText(row: PersonnelShift) {
  return row.bancisd || formatPersonnelShiftDuration(row.startBsz, row.endBsz) || '未计算';
}

export function updatedAt(value: string) {
  if (!value) return '暂无记录';
  return value.replace('T', ' ').slice(0, 16);
}
