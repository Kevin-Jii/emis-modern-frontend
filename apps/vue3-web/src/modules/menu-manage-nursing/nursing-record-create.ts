export type NursingCreateMode = 'condition' | 'drug' | 'handover' | 'system';

export type NursingCreateFieldType = 'text' | 'datetime' | 'number';

export type NursingCreateField = {
  key: string;
  label: string;
  required?: boolean;
  textarea?: boolean;
  type?: NursingCreateFieldType;
  span?: 1 | 2;
  hint?: string;
};

const createFields: Record<NursingCreateMode, NursingCreateField[]> = {
  condition: [
    {key: 'hlDate', label: '记录时间', type: 'datetime', span: 2},
    {key: 'tmpNbr', label: '体温', type: 'number', hint: '℃'},
    {key: 'hrtRte', label: '心率', type: 'number', hint: '次/分'},
    {key: 'breNbr', label: '呼吸', type: 'number', hint: '次/分'},
    {key: 'xy', label: '血氧', type: 'number', hint: '%'},
    {key: 'sbpupNbr', label: '收缩压', type: 'number', hint: 'mmHg'},
    {key: 'sbpdownNbr', label: '舒张压', type: 'number', hint: 'mmHg'},
    {key: 'senRctCod', label: '意识', span: 2},
    {key: 'bqgc', label: '护理观察', textarea: true, span: 2}
  ],
  drug: [
    {key: 'fillDate', label: '日期', type: 'datetime'},
    {key: 'ypmc', label: '药品名称', required: true},
    {key: 'jbmc', label: '疾病/手术名称', span: 2},
    {key: 'ypgg', label: '规格'},
    {key: 'ypNum', label: '数量', type: 'number'},
    {key: 'drugOcc', label: '用法与用量', span: 2},
    {key: 'physicianName', label: '处方医师'},
    {key: 'confirmOperName', label: '执行人'},
    {key: 'checkName', label: '核对人', span: 2}
  ],
  handover: [
    {key: 'hlDate', label: '填写时间', type: 'datetime'},
    {key: 'tempno', label: '表单类型编码'},
    {key: 'tempname', label: '表单名称'},
    {key: 'deptname', label: '转入科室'}
  ],
  system: [
    {key: 'hlDate', label: '护理单时间', type: 'datetime', span: 2},
    {key: 'xtpgHs', label: '护士'},
    {key: 'xtpgSjhs', label: '上级护士'},
    {key: 'xtpgJlhz', label: '评估情况', required: true, textarea: true, span: 2},
    {key: 'xtpgAqcsCod', label: '安全措施', textarea: true, span: 2}
  ]
};

export function nursingCreateFields(mode: NursingCreateMode) {
  return createFields[mode];
}

export function nursingCreateHint(mode: NursingCreateMode) {
  if (mode === 'condition') return '至少填写一项生命体征或护理观察。';
  if (mode === 'handover') return '表单名称和转入科室至少填写一项。';
  if (mode === 'drug') return '药品名称必填，其余字段按实际登记填写。';
  return '评估情况必填。';
}

export function nursingFormFromRecord(mode: NursingCreateMode, record: Record<string, unknown>) {
  const form = emptyNursingCreateForm(mode);
  const aliases: Record<string, string[]> = {
    sbpupNbr: ['sbpUpNbr'],
    sbpdownNbr: ['sbpDownNbr'],
    ypmc: ['orderName'],
    ypNum: ['drugQuan']
  };
  for (const field of createFields[mode]) {
    const candidates = [record[field.key], ...(aliases[field.key] || []).map(key => record[key])];
    const value = candidates.find(item => item !== undefined && item !== null && String(item).trim() !== '');
    if (value !== undefined) form[field.key] = String(value);
  }
  return form;
}

export function nursingRecordId(mode: NursingCreateMode, record: Record<string, unknown>) {
  if (mode === 'drug') return record.drugId ?? record.recordId ?? record.id;
  if (mode === 'condition') return record.bqhiSeq ?? record.hljldSeq ?? record.recordId ?? record.id;
  if (mode === 'system') return record.xtpgSeq ?? record.recordId ?? record.id;
  return record.seqno ?? record.nrsConsentId ?? record.recordId ?? record.id;
}

export function nursingRecordVersion(record: Record<string, unknown>) {
  const value = Number(record.version);
  return Number.isInteger(value) && value > 0 ? value : 0;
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

export function nursingUpdatePayloadFields(form: Record<string, string>) {
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(form)) {
    fields[key] = String(value || '').trim();
  }
  return fields;
}

function formatNursingDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
