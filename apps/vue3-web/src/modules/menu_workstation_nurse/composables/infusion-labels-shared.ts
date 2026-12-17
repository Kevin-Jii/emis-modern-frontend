import type {AuthUser} from '@emis/shared-store';
import type {InfusionLabel} from '../infusion-label-api';
import type {NursePatient} from '../nurse-workstation-api';

export type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

export const INFUSION_LABEL_MODULE = 'NURSE_INFUSION_LABEL';
export const DEFAULT_PAGE_SIZE = 15;

/** 将本地日期转换为后端约定的 YYYY-MM-DD，避免 UTC 导致日期偏移。 */
export function localDateText(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 读取患者当前床位，兼容留观、留抢、复苏和通用床位字段。 */
export function patientBed(patient: NursePatient) {
  return String(patient.lqBedNam || patient.lgBedNam || patient.fssBedNam || patient.bedNum || '未分床');
}

/** 根据已占用床位字段归类患者区域，用于复刻旧页面床位筛选。 */
export function patientBedArea(patient: NursePatient) {
  if (patient.lqBedNam) {
    return '290';
  }
  if (patient.lgBedNam) {
    return '291';
  }
  if (patient.fssBedNam) {
    return '292';
  }
  return '';
}

/** 组合患者列表的就诊卡、性别和年龄摘要。 */
export function patientMeta(patient: NursePatient) {
  const age = `${patient.cstAge || ''}${patient.cstAgeCodeNam || ''}`;
  return [patient.vstCad, patient.cstSexCodName, age].filter(Boolean).join(' / ');
}

/** 优先显示年龄，HIS 未返回年龄时回退到出生日期。 */
export function labelAge(label: InfusionLabel) {
  const age = `${label.ageValue || ''}${label.ageUnit || ''}`;
  return age || label.birthDate || '/';
}

/** 将打印状态编码转换为护士可读文案。 */
export function printStatusText(status: string) {
  return status === 'PRINTED' ? '已打印' : '未打印';
}
