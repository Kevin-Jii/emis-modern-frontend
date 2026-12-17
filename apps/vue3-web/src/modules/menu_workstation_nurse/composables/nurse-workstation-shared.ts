import type {AuthUser} from '@emis/shared-store';
import type {NursePatient, NurseRecord} from '../nurse-workstation-api';

export type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
export type DisplayRow = Record<string, unknown> & {recordId?: number; version?: number; state?: string; fields?: Record<string, unknown>};

export const workstationAreas = ['291', '290', '292'] as const;

export const localDateText = (date: Date) => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};
export const today = () => localDateText(new Date());
export const weekAgo = () => {
  const date = new Date();
  date.setDate(date.getDate() - 6);
  return localDateText(date);
};
export const nowText = () => {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 19).replace('T', ' ');
};

export function flattenRow(row: NurseRecord | Record<string, unknown>): DisplayRow {
  if ('fields' in row && row.fields && typeof row.fields === 'object') {
    const record = row as NurseRecord;
    return {...record, ...record.fields, patientName: record.patientName || String(record.fields.cstNam || '')};
  }
  return {...row};
}

export function readValue(row: DisplayRow, key: string) {
  const value = row[key];
  if (key === 'state') return stateLabel(String(value || 'ACTIVE'));
  if (key === 'type') return String(value) === '1' ? '药品' : String(value) === '2' ? '诊疗' : valueText(value);
  return valueText(value);
}

export function valueText(value: unknown) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function stateLabel(state: string) {
  return {
    ACTIVE: '进行中', PENDING: '待处理', EXECUTED: '已执行', SPLIT: '已拆分', STOPPED: '已停止', CHARGED: '已收费',
    VERIFIED: '已核对', COMPLETED: '已完成', CANCELLED: '已撤销'
  }[state] || state;
}

export function stateClass(state: unknown) { return `state-${String(state || 'ACTIVE').toLowerCase()}`; }
export function patientBed(patient: NursePatient) { return String(patient.bedNum || patient.bedNumber || patient.lqBedNam || patient.emgBed || patient.lgBedNam || patient.fssBedNam || patient.frlgBedNam || patient.cyBed || '未分床'); }
export function patientArea(patient: NursePatient) {
  const explicit = String(patient.bedPlace || patient.type || '');
  if (explicit === '290' || explicit === '291' || explicit === '292') return explicit;
  const bed = String(patient.bedNum || patient.bedNumber || '');
  const prefix = bed.match(/(?:^|[-_])(290|291|292)(?:[-_]|$)/)?.[1];
  if (prefix === '290' || prefix === '291' || prefix === '292') return prefix;
  if (patient.lqBedNam) return '291';
  if (patient.emgBed) return '291';
  if (patient.fssBedNam || patient.frlgBedNam) return '292';
  if (patient.lgBedNam) return '290';
  return '290';
}
export function rowKey(row: DisplayRow) { return String(row.recordId || row.fkcode || JSON.stringify(row)); }
export function emptyValue(value: unknown) { return value === undefined || value === null || String(value).trim() === ''; }
