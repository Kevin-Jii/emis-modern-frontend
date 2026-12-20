import type {PreTriageDictionaryOption, PreTriageRegistrationInput} from '../pre-triage/pre-triage-api';
import {createEmptyPreTriageForm, hydratePreTriageRegistration} from '../pre-triage/pre-triage-form';
import type {RegisterEditBed, RegisterEditDetail} from './register-edit-api';

export type RegisterEditForm = PreTriageRegistrationInput & {
  cmpPsnCod: string;
  ksfz: string;
  sqlStaCod: string;
  sqlDat: string;
  sqlBed: string;
  sqlDepCod: string;
  sqlDes: string;
  emgSeq: string;
  version: number;
};

const reservedSaveFields = new Set([
  'projectId', 'patientId', 'emgSeq', 'version', 'fields', 'departmentId',
  'ownerUserId', 'createTime', 'updateTime', 'createdAt', 'updatedAt',
  'permissions', 'registration'
]);

export function createEmptyRegisterEditForm(): RegisterEditForm {
  return {
    ...createEmptyPreTriageForm(),
    cmpPsnCod: '',
    ksfz: '',
    sqlStaCod: '',
    sqlDat: '',
    sqlBed: '',
    sqlDepCod: '',
    sqlDes: '',
    emgSeq: '',
    version: 0
  };
}

function mergeDetailSource(detail: RegisterEditDetail) {
  const groups = ['ABN', 'CARMS', 'EmisEmgInf', 'GCS', 'MEWS', 'NRS', 'GWDD', 'ZUZHONG', 'SQL', 'frbr'];
  const merged: Record<string, unknown> = {...(detail.fields || {}), ...(detail.registration || {})};
  for (const group of groups) {
    const value = detail[group];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(merged, value as Record<string, unknown>);
    }
  }
  if (merged.remark && !merged.emgRemark) merged.emgRemark = merged.remark;
  return merged;
}

export function hydrateRegisterEditForm(detail: RegisterEditDetail): RegisterEditForm {
  const source = mergeDetailSource(detail);
  const hydrated = hydratePreTriageRegistration(source);
  const next = {
    ...createEmptyRegisterEditForm(),
    ...hydrated,
    emgDat: String(source.emgDat ?? hydrated.emgDat ?? ''),
    cmpPsnCod: String(source.cmpPsnCod ?? ''),
    ksfz: String(source.ksfz ?? hydrated.quickTriage.join(',')),
    sqlStaCod: String(source.sqlStaCod ?? ''),
    sqlDat: String(source.sqlDat ?? ''),
    sqlBed: String(source.sqlBed ?? ''),
    sqlDepCod: String(source.sqlDepCod ?? ''),
    sqlDes: String(source.sqlDes ?? ''),
    emgSeq: String(detail.emgSeq || source.emgSeq || ''),
    version: Number(detail.version || source.version || 0)
  };
  next.quickTriage = String(next.ksfz).split(',').map(item => item.trim()).filter(Boolean);
  return next;
}

export function registerEditSaveFields(form: RegisterEditForm) {
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(form)) {
    if (reservedSaveFields.has(key) || value === undefined) continue;
    fields[key] = value;
  }
  fields.ksfz = form.quickTriage.join(',');
  fields.grnChl = form.grnChl ? '1' : '0';
  fields.swChl = form.swChl ? '1' : '0';
  fields.cmpPsnCod = form.cmpPsnCod;
  return fields;
}

export function validateRegisterEditForm(form: RegisterEditForm) {
  if (!form.emgDat.trim()) return '请输入预检时间';
  if (!form.cstNam.trim()) return '请输入姓名';
  if (!form.cstAge.trim()) return '请输入年龄';
  if (!form.cmpPsnCod.trim()) return '请选择陪送人员';
  if (!form.arvChlCod.trim()) return '请选择到院方式';
  if (form.grnChl && !form.grnChlRsn.trim()) return '请选择绿色通道原因';
  if (!form.cstDspCod.trim()) return '请选择病人去向';
  if (!form.emgFkCod.trim()) return '请选择分科';
  if (form.nrsSco === null) return '请选择NRS评分';
  if (!form.chkLvlCod.trim()) return '请选择预检分级';
  if (!form.emgAreCod.trim()) return '请选择急诊分区';
  return '';
}

export function bedsToDictionaryOptions(beds: RegisterEditBed[], place: string): PreTriageDictionaryOption[] {
  return beds
    .filter(bed => String(bed.bedPlace || '') === place)
    .map(bed => ({
      bedid: bed.bedid || bed.bedId || bed.bedNum,
      bedNum: bed.bedNum,
      info: bed.bedNum,
      infocode: bed.bedid || bed.bedId || bed.bedNum,
      value: bed.bedid || bed.bedId || bed.bedNum
    }));
}

export function mergeRegisterEditDictionaries(
  primary: Record<string, PreTriageDictionaryOption[]>,
  fallback: Record<string, PreTriageDictionaryOption[]>
) {
  const merged: Record<string, PreTriageDictionaryOption[]> = {...fallback, ...primary};
  for (const [key, options] of Object.entries(fallback)) {
    if (!merged[key]?.length) merged[key] = options;
  }
  return merged;
}
