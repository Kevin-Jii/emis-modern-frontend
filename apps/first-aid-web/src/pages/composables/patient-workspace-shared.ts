import type {FormRules} from 'element-plus';
import type {
  FirstAidCenterType,
  FirstAidEncounterEvent,
  FirstAidEncounterStatus
} from '../../api/first-aid-patient-api';

export type PatientWorkspaceContext = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string | undefined;
};

export const centerMap: Record<FirstAidCenterType, {
  name: string;
  shortName: string;
  legacyType: '1' | '2' | '3';
  description: string;
  image: string;
}> = {
  'chest-pain': {
    name: '胸痛中心', shortName: '胸痛', legacyType: '1',
    description: '胸痛患者救治登记、专病资料维护与状态协同',
    image: '/legacy/public/static/img/hert.png'
  },
  stroke: {
    name: '卒中中心', shortName: '卒中', legacyType: '2',
    description: '卒中患者绿色通道、关键就诊信息与状态协同',
    image: '/legacy/public/static/img/head.png'
  },
  trauma: {
    name: '创伤中心', shortName: '创伤', legacyType: '3',
    description: '严重创伤患者救治登记、复苏资料与状态协同',
    image: '/legacy/public/static/img/vulnus.png'
  }
};

export const statusOptions: Array<{value: FirstAidEncounterStatus; label: string}> = [
  {value: 'REGISTERED', label: '已登记'},
  {value: 'IN_TREATMENT', label: '救治中'},
  {value: 'COMPLETED', label: '已完成'},
  {value: 'ARCHIVED', label: '已归档'}
];

export const transitions: Record<FirstAidEncounterStatus, FirstAidEncounterStatus[]> = {
  REGISTERED: ['IN_TREATMENT', 'COMPLETED'],
  IN_TREATMENT: ['COMPLETED'],
  COMPLETED: ['IN_TREATMENT', 'ARCHIVED'],
  ARCHIVED: []
};

export type PatientFormModel = {
  mpiPatientId: string;
  medicalRecordNo: string;
  patientName: string;
  gender: string;
  birthDate: string;
  identityNumber: string;
  phone: string;
  address: string;
  legacyEmgSeq: string;
  visitNo: string;
  arrivedAt: string;
  diagnosis: string;
  remark: string;
};

export const formRules: FormRules<PatientFormModel> = {
  patientName: [
    {required: true, message: '请输入患者姓名', trigger: 'blur'},
    {max: 100, message: '不能超过 100 个字符', trigger: 'blur'}
  ],
  arrivedAt: [{required: true, message: '请选择到院时间', trigger: 'change'}]
};

export function emptyPatientForm(): PatientFormModel {
  return {
    mpiPatientId: '', medicalRecordNo: '', patientName: '', gender: '', birthDate: '',
    identityNumber: '', phone: '', address: '', legacyEmgSeq: '', visitNo: '',
    arrivedAt: currentDateTimeValue(), diagnosis: '', remark: ''
  };
}

export function currentDateTimeValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 19);
}

export function statusLabel(status?: string) {
  return statusOptions.find(item => item.value === status)?.label || status || '未设置';
}

export function statusType(status?: string): 'info' | 'primary' | 'success' | 'warning' {
  if (status === 'IN_TREATMENT') return 'primary';
  if (status === 'COMPLETED') return 'success';
  if (status === 'ARCHIVED') return 'info';
  return 'warning';
}

export function genderLabel(gender?: string) {
  const value = String(gender || '').toUpperCase();
  if (['1', 'M', 'MALE', '男'].includes(value)) return '男';
  if (['2', 'F', 'FEMALE', '女'].includes(value)) return '女';
  return gender || '未录入';
}

export function ageLabel(birthDate?: string) {
  if (!birthDate) return '年龄未录入';
  const birth = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return birthDate;
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) years--;
  return years >= 0 ? `${years} 岁` : birthDate;
}

export function formatDateTime(value?: string) {
  if (!value) return '未设置';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  }).format(date);
}

export function apiErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function eventTitle(event: FirstAidEncounterEvent) {
  if (event.eventType === 'CREATED') return '患者已登记';
  if (event.eventType === 'UPDATED') return '患者资料已更新';
  if (event.eventType === 'STATUS_CHANGED') return '就诊状态已流转';
  return event.eventType;
}
