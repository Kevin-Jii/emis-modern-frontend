import type {Component} from 'vue';
import {
  ChatLineRound,
  CircleCloseFilled,
  Clock,
  Document,
  Edit,
  Files,
  FirstAidKit,
  List,
  Memo,
  Operation,
  Printer,
  Reading,
  Search,
  Switch,
  Tickets
} from '@element-plus/icons-vue';
import type {AuthUser} from '@emis/shared-store';
import type {BedCardRecord, WorkstationPatientDirectoryActionKey} from '@emis/ui-vue';
import {
  ObservationRoomApiError,
  type ObservationBed,
  type ObservationPatient,
  type ObservationPatientQuery
} from '../observation-room-api';

export type ObservationRoomProps = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

export type Section = 'beds' | 'patients' | 'waiting';
export type RoomKey = 'rescue' | 'observation' | 'resuscitation' | 'feverObservation';
export type BedRoomType = 'rescue' | 'observation' | 'resuscitation' | 'fever-observation';
export type BedOperationKey = WorkstationPatientDirectoryActionKey | 'clear-bed';
export type BedOperation = {key: BedOperationKey; label: string; icon: Component; danger?: boolean};
export type BedOperationGroup = {label: string; actions: BedOperation[]};
export type BedViewMode = 'cards' | 'list';

export const roomMeta: Record<RoomKey, {label: string; type: BedRoomType; bedType: string}> = {
  rescue: {label: '抢救床', type: 'rescue', bedType: '291'},
  observation: {label: '留观床', type: 'observation', bedType: '290'},
  resuscitation: {label: '复苏床', type: 'resuscitation', bedType: '292'},
  feverObservation: {label: '发热留观床', type: 'fever-observation', bedType: '293'}
};

export const bedOperationGroups: BedOperationGroup[] = [
  {
    label: '患者管理',
    actions: [
      {key: 'edit-information', label: '修改信息', icon: Edit},
      {key: 'outcome-register', label: '转归登记', icon: Operation},
      {key: 'bed-allocation', label: '床位调配', icon: Switch},
      {key: 'clear-bed', label: '清空床位', icon: CircleCloseFilled, danger: true}
    ]
  },
  {
    label: '医疗文书',
    actions: [
      {key: 'document-management', label: '病历文书', icon: Document},
      {key: 'temperature-sheet', label: '体温单', icon: Clock},
      {key: 'temporary-order', label: '临时医嘱', icon: Memo},
      {key: 'long-term-order', label: '长期医嘱', icon: List},
      {key: 'consultation-register', label: '会诊申请', icon: ChatLineRound},
      {key: 'exam-results', label: '检查检验', icon: Search}
    ]
  },
  {
    label: '护理管理',
    actions: [
      {key: 'nursing-management', label: '护理记录', icon: FirstAidKit},
      {key: 'health-education', label: '健康宣教', icon: Reading}
    ]
  },
  {
    label: '打印与查询',
    actions: [
      {key: 'wristband-print', label: '腕带打印', icon: Printer},
      {key: 'medical-order-print', label: '医嘱打印', icon: Printer},
      {key: 'outcome-record', label: '转归记录', icon: Tickets},
      {key: 'visit-history', label: '历史就诊', icon: Files}
    ]
  }
];

export function initialSection(): Section {
  const path = window.location.pathname.toLowerCase();
  if (path.includes('patient-wait')) return 'waiting';
  if (path.includes('patient-list')) return 'patients';
  return 'beds';
}

export function dateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultPatientQuery(): ObservationPatientQuery {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 2);
  return {
    pageNum: 1,
    pageSize: 20,
    startTime: dateString(start),
    endTime: dateString(today),
    cstNam: '',
    vstCad: '',
    cstDspCod: '11',
    emgDepCod: '',
    usingBed: false,
    noWriteWs: false,
    shenqianStatus: '',
    emgFkCode: ''
  };
}

export function bedKey(bed: BedCardRecord) {
  return String(bed.bedid ?? bed.emgSeq ?? '');
}

export function bedIsOccupied(bed: ObservationBed) {
  return String(bed.emgSeq ?? '').trim() !== '';
}

export function bedNeedsCleaning(bed: ObservationBed) {
  const directFlag = bed.pendingCleanup ?? bed.needClean ?? bed.needsCleaning;
  if (directFlag === true || String(directFlag ?? '') === '1') return true;
  const status = [bed.cleanStatus, bed.bedStatus, bed.bedState]
    .map(value => String(value ?? '').toLocaleLowerCase())
    .join(' ');
  return /待清|未清|dirty|pending clean/.test(status);
}

export function bedGradeLabel(bed: ObservationBed) {
  if (!bedIsOccupied(bed)) return '空床';
  if (bed.emgDepCodName) return String(bed.emgDepCodName);
  const labels: Record<string, string> = {'0': 'I 级', '1': 'II 级', '2': 'III 级', '3': 'IV 级', '4': 'IV 级'};
  return labels[String(bed.emgDepCod ?? '')] || '未分级';
}

export function bedOccupancyLabel(bed: ObservationBed) {
  if (bedNeedsCleaning(bed)) return '待清理';
  return bedIsOccupied(bed) ? '已占用' : '空床';
}

export function bedDisplayLabel(bed: BedCardRecord) {
  const value = String(bed.bedNum ?? '').trim() || '未命名床位';
  return /床\s*$/.test(value) ? value : `${value}床`;
}

export function patientGenderLabel(patient: ObservationPatient) {
  const label = String(patient.cstSexCodName ?? '').trim();
  if (label) return label;
  const value = String(patient.sexNam ?? patient.cstSexCod ?? '').toLocaleLowerCase();
  if (value === '1' || value === 'f' || value === 'female') return '女';
  return value ? '男' : '未记录';
}

export function patientAge(patient: ObservationPatient) {
  const age = patient.cstAge ?? patient.age;
  if (age === undefined || age === null || age === '') return '未记录';
  const value = String(age);
  if (/岁|月|天|小时/.test(value)) return value;
  return `${value}${patient.cstAgeCodeNam || '岁'}`;
}

export function patientBed(patient: ObservationPatient) {
  return patient.lgBedNam || patient.frlgBedNam || patient.lqBedNam || patient.fssBedNam || patient.bedNum || '未分配';
}

export function errorText(error: unknown, fallback: string) {
  if (error instanceof ObservationRoomApiError) return error.message;
  return error instanceof Error ? error.message : fallback;
}
