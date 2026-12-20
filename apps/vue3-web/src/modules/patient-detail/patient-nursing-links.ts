import {nursingSheetNavigation, type NursingSheetNavigationItem} from '../menu-manage-nursing/nursing-sheet-navigation';

export type PatientNursingSheetQuery = {
  emgSeq: string;
  patientName?: string;
};

/** 生成护理单跳转查询参数，护理页依赖 emgSeq 读取真实护理 REST。 */
export function patientNursingSheetQuery(emgSeq: string | number, patientName?: string): PatientNursingSheetQuery {
  const sequence = String(emgSeq).trim();
  if (!/^[1-9]\d*$/.test(sequence)) {
    throw new Error('emgSeq 必须是有效的患者就诊序号');
  }
  const name = String(patientName || '').trim();
  return name ? {emgSeq: sequence, patientName: name} : {emgSeq: sequence};
}

export function patientNursingSheetItems(): NursingSheetNavigationItem[] {
  return nursingSheetNavigation;
}
