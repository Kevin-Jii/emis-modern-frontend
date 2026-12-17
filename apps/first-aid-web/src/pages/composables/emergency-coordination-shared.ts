import type {FormRules} from 'element-plus';
import type {EmergencyPermissions, EmergencyRecord} from '../../api/emergency-coordination-api';
import {
  emergencyModules,
  emergencyModulesByResource,
  type EmergencyResource
} from '../../emergency/emergency-coordination';

export type EmergencyCoordinationContext = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string | undefined;
};

export type EmergencyModuleDefinition = (typeof emergencyModulesByResource)[EmergencyResource];

export type RecordFormModel = {
  emgSeq?: number;
  title: string;
  priority: number;
  currentNode: string;
  location: string;
  assignedUserId?: number;
  dueAt: string;
  details: Record<string, string | number>;
};

export const defaultEmergencyPermissions: EmergencyPermissions = {canQuery: true, canCreate: false, canUpdate: false};

export const emergencyFormRules: FormRules<RecordFormModel> = {
  emgSeq: [{required: true, message: '请选择急诊患者', trigger: 'change'}],
  title: [{required: true, message: '请输入协同事项', trigger: 'blur'}, {max: 200, message: '不能超过 200 个字符', trigger: 'blur'}],
  priority: [{required: true, message: '请选择优先级', trigger: 'change'}]
};

export function emptyRecordForm(): RecordFormModel {
  return {
    emgSeq: undefined,
    title: '',
    priority: 3,
    currentNode: '',
    location: '',
    assignedUserId: undefined,
    dueAt: '',
    details: {}
  };
}

export function formatDateTime(value?: string) {
  if (!value) return '未设置';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  }).format(date);
}

export function toPickerValue(value?: string) {
  return value ? value.replace(' ', 'T').slice(0, 19) : '';
}

export function isOverdue(record: EmergencyRecord) {
  if (!record.dueAt || record.closedAt) return false;
  const dueAt = new Date(record.dueAt.replace(' ', 'T'));
  return !Number.isNaN(dueAt.getTime()) && dueAt.getTime() < Date.now();
}

export function tableRowIsOverdue(row: unknown) {
  return isOverdue(row as EmergencyRecord);
}

export function priorityType(priority: number): 'danger' | 'warning' | 'primary' | 'info' {
  if (priority === 1) return 'danger';
  if (priority === 2) return 'warning';
  if (priority === 3) return 'primary';
  return 'info';
}

export function detailLabel(key: string) {
  return emergencyModules.flatMap(item => item.details).find(field => field.key === key)?.label || key;
}

export function displayDetailValue(value: unknown) {
  if (value === undefined || value === null || value === '') return '未设置';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

export function apiErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}
