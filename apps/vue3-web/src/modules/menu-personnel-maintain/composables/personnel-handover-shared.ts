import {PersonnelMaintainApiError} from '../personnel-maintain-api';
import type {PersonnelHandoverKind} from '../personnel-handover-api';

export type PersonnelHandoverPageProps = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  kind: PersonnelHandoverKind;
};

export function todayDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function handoverErrorText(error: unknown, fallback: string) {
  if (error instanceof PersonnelMaintainApiError && error.status === 403) {
    return error.message || '当前账号没有该交接班权限';
  }
  if (error instanceof PersonnelMaintainApiError && error.status === 409) {
    return '交接班记录已被其他用户修改，请刷新后重试';
  }
  return error instanceof Error ? error.message : fallback;
}

export function handoverTitle(kind: PersonnelHandoverKind) {
  if (kind === 'doctor') return '医生交接';
  if (kind === 'document') return '排班文书变更';
  return '护士交接班';
}

export function isMessageBoxCancel(error: unknown) {
  return error === 'cancel' || error === 'close';
}
