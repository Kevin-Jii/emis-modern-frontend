import type {DoctorPatient, DoctorRecord} from '../doctor-workstation-api';

export type DisplayRow = DoctorRecord & Record<string, unknown>;

export const supplyDictionaryCode = 'KSYZ_GYFS';
export const workstationAreas = ['290', '291', '292'] as const;

export const localDate = (date: Date) => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};
export const today = () => localDate(new Date());
export const weekAgo = () => {
  const date = new Date();
  date.setDate(date.getDate() - 6);
  return localDate(date);
};
export const nowText = () => {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 19).replace('T', ' ');
};

export function flattenRecord(record: DoctorRecord): DisplayRow {
  return {...record, ...record.fields};
}

export function patientBed(patient: DoctorPatient) {
  return text(patient.bedNum || patient.bedNumber || patient.lqBedNam || patient.lgBedNam || patient.fssBedNam || patient.frlgBedNam || patient.cyBed || '未分床');
}
export function patientArea(patient: DoctorPatient) {
  const explicit = text(patient.bedPlace || patient.type);
  if (explicit === '290' || explicit === '291' || explicit === '292') return explicit;
  const bed = text(patient.bedNum || patient.bedNumber);
  const prefix = bed.match(/(?:^|[-_])(290|291|292)(?:[-_]|$)/)?.[1];
  if (prefix === '290' || prefix === '291' || prefix === '292') return prefix;
  if (patient.lqBedNam) return '291';
  if (patient.fssBedNam || patient.frlgBedNam) return '292';
  if (patient.lgBedNam) return '290';
  return '290';
}
export function text(value: unknown) { return value === undefined || value === null ? '' : String(value); }
export function numeric(value: unknown, fallback = 0) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback; }
export function orderCategory(value: unknown) {
  return ({'1': '西药', '2': '成药', '4': '中药', '5': '医疗收费', '6': '检查', '7': '检验', '8': '文本'} as Record<string, string>)[text(value)] || text(value) || '-';
}
export function orderType(value: unknown) { return text(value) === '1' ? '长期' : '临时'; }
export function stateLabel(state: string) {
  return ({
    ACTIVE: '进行中', PENDING: '待处理', EXECUTED: '已执行', SPLIT: '已拆分', STOPPED: '已停止',
    CHARGED: '已收费', VERIFIED: '已核对', COMPLETED: '已完成', CANCELLED: '已撤销'
  } as Record<string, string>)[state] || state;
}
export function stateTagType(state: string) {
  if (['EXECUTED', 'COMPLETED', 'VERIFIED'].includes(state)) return 'success';
  if (['CANCELLED', 'STOPPED'].includes(state)) return 'danger';
  if (['PENDING', 'CHARGED'].includes(state)) return 'warning';
  return 'info';
}
export function money(value: unknown) { const number = Number(value); return Number.isFinite(number) ? number.toFixed(2) : '-'; }
