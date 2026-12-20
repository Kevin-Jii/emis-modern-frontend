export type NursingCreateMode = 'condition' | 'drug' | 'handover' | 'system';

export type NursingCreateField = {
  key: string;
  label: string;
  required?: boolean;
  textarea?: boolean;
};

const createFields: Record<NursingCreateMode, NursingCreateField[]> = {
  condition: [
    {key: 'hlDate', label: '记录时间'},
    {key: 'tmpNbr', label: '体温'},
    {key: 'hrtRte', label: '心率'},
    {key: 'breNbr', label: '呼吸'},
    {key: 'sbpupNbr', label: '收缩压'},
    {key: 'sbpdownNbr', label: '舒张压'},
    {key: 'xy', label: '血氧'},
    {key: 'senRctCod', label: '意识'},
    {key: 'bqgc', label: '护理观察', textarea: true}
  ],
  drug: [
    {key: 'fillDate', label: '日期'},
    {key: 'jbmc', label: '疾病/手术名称'},
    {key: 'ypmc', label: '药品名称', required: true},
    {key: 'ypgg', label: '规格'},
    {key: 'ypNum', label: '数量'},
    {key: 'drugOcc', label: '用法与用量'},
    {key: 'physicianName', label: '处方医师'},
    {key: 'confirmOperName', label: '执行人'},
    {key: 'checkName', label: '核对人'}
  ],
  handover: [
    {key: 'hlDate', label: '填写时间'},
    {key: 'tempno', label: '表单类型编码'},
    {key: 'tempname', label: '表单名称'},
    {key: 'deptname', label: '转入科室'}
  ],
  system: [
    {key: 'hlDate', label: '护理单时间'},
    {key: 'xtpgJlhz', label: '评估情况', required: true, textarea: true},
    {key: 'xtpgHs', label: '护士'},
    {key: 'xtpgSjhs', label: '上级护士'},
    {key: 'xtpgAqcsCod', label: '安全措施', textarea: true}
  ]
};

export function nursingCreateFields(mode: NursingCreateMode) {
  return createFields[mode];
}

export function emptyNursingCreateForm(mode: NursingCreateMode, now = new Date()) {
  const stamp = formatNursingDateTime(now);
  const form: Record<string, string> = {};
  for (const field of createFields[mode]) form[field.key] = '';
  if (mode === 'drug') form.fillDate = stamp;
  else form.hlDate = stamp;
  return form;
}

export function nursingCreateOccurredAt(mode: NursingCreateMode, form: Record<string, string>) {
  return mode === 'drug' ? String(form.fillDate || '').trim() : String(form.hlDate || '').trim();
}

export function validateNursingCreateForm(mode: NursingCreateMode, form: Record<string, string>) {
  if (mode === 'condition') {
    const clinicalKeys = ['tmpNbr', 'hrtRte', 'breNbr', 'sbpupNbr', 'sbpdownNbr', 'xy', 'senRctCod', 'bqgc'];
    if (!clinicalKeys.some(key => String(form[key] || '').trim())) {
      return '病情护理记录至少需要一项生命体征或护理观察';
    }
    return '';
  }
  const required = createFields[mode].find(field => field.required);
  if (required && !String(form[required.key] || '').trim()) {
    return `${required.label}不能为空`;
  }
  if (mode === 'handover' && !String(form.tempname || '').trim() && !String(form.deptname || '').trim()) {
    return '交接单至少需要表单名称或转入科室';
  }
  return '';
}

export function nursingCreatePayloadFields(form: Record<string, string>) {
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(form)) {
    const text = String(value || '').trim();
    if (text) fields[key] = text;
  }
  return fields;
}

function formatNursingDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
