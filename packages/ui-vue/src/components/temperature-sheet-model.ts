import type {
  WorkstationPatientDirectoryRow,
  WorkstationPatientVitalSign
} from './workstation-patient-controller';

export const TEMPERATURE_SHEET_TIMES = [2, 6, 10, 14, 18, 22] as const;
export const TEMPERATURE_SHEET_MAX_DAYS = 31;

export type TemperatureSheetTemperatureKind = 'oral' | 'axillary' | 'rectal' | 'ear';
export type TemperatureSheetDetailKey =
  | 'respiratory'
  | 'bloodPressure'
  | 'intake'
  | 'output'
  | 'stool'
  | 'urine'
  | 'height'
  | 'weight'
  | 'allergy';

export type TemperatureSheetSlot = {
  key: string;
  index: number;
  dayIndex: number;
  timeIndex: number;
  date: string;
  hour: number;
  records: WorkstationPatientVitalSign[];
  temperature?: number;
  temperatureKind: TemperatureSheetTemperatureKind;
  pulse?: number;
  heartRate?: number;
  painScore?: number;
  eventText: string;
  details: Record<TemperatureSheetDetailKey, string>;
};

export type TemperatureSheetDay = {
  date: string;
  dateLabel: string;
  hospitalDay: string;
  postoperativeDay: string;
  slots: TemperatureSheetSlot[];
};

export type TemperatureSheetModel = {
  meta: {
    patientName: string;
    admissionDate: string;
    department: string;
    diagnosis: string;
    bedNumber: string;
    medicalRecordNumber: string;
  };
  days: TemperatureSheetDay[];
  slots: TemperatureSheetSlot[];
};

type DateParts = {year: number; month: number; day: number; hour: number; minute: number};

const EMPTY_DETAILS: Record<TemperatureSheetDetailKey, string> = {
  respiratory: '',
  bloodPressure: '',
  intake: '',
  output: '',
  stool: '',
  urine: '',
  height: '',
  weight: '',
  allergy: ''
};

function recordSources(record: Record<string, unknown>) {
  const fields = record.fields && typeof record.fields === 'object' && !Array.isArray(record.fields)
    ? record.fields as Record<string, unknown>
    : undefined;
  return fields ? [record, fields] : [record];
}

export function temperatureSheetValue(source: Record<string, unknown> | undefined, ...keys: string[]) {
  if (!source) return '';
  for (const record of recordSources(source)) {
    for (const key of keys) {
      const direct = record[key];
      if (direct !== undefined && direct !== null && String(direct).trim()) return String(direct).trim();
      const actualKey = Object.keys(record).find(candidate => candidate.toLowerCase() === key.toLowerCase());
      const matched = actualKey ? record[actualKey] : undefined;
      if (matched !== undefined && matched !== null && String(matched).trim()) return String(matched).trim();
    }
  }
  return '';
}

function numericValue(source: Record<string, unknown>, ...keys: string[]) {
  const raw = temperatureSheetValue(source, ...keys).replace(',', '.');
  if (!raw) return undefined;
  const match = raw.match(/-?\d+(?:\.\d+)?/);
  if (!match) return undefined;
  const value = Number(match[0]);
  return Number.isFinite(value) ? value : undefined;
}

function dateParts(value: unknown): DateParts | undefined {
  const text = String(value ?? '').trim();
  const match = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2})(?::(\d{1,2}))?)?/);
  if (match) {
    return {
      year: Number(match[1]),
      month: Number(match[2]),
      day: Number(match[3]),
      hour: Number(match[4] || 0),
      minute: Number(match[5] || 0)
    };
  }
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return {
    year: parsed.getFullYear(),
    month: parsed.getMonth() + 1,
    day: parsed.getDate(),
    hour: parsed.getHours(),
    minute: parsed.getMinutes()
  };
}

function dateFromParts(parts: DateParts) {
  return new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}

function dateKey(parts: DateParts) {
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

function dateKeyFromDate(value: Date) {
  return dateKey({
    year: value.getFullYear(),
    month: value.getMonth() + 1,
    day: value.getDate(),
    hour: 0,
    minute: 0
  });
}

function recordDate(record: WorkstationPatientVitalSign) {
  return dateParts(temperatureSheetValue(
    record,
    'recordedAt',
    'occurredAt',
    'recordTime',
    'recorded_at',
    'measurementTime',
    'measureTime',
    'hlDate',
    'emgDat'
  ));
}

function rangeDates(startDate: string, endDate: string, records: WorkstationPatientVitalSign[]) {
  const recordDates = records.map(recordDate).filter((value): value is DateParts => Boolean(value));
  const startParts = dateParts(startDate) || recordDates[0];
  const endParts = dateParts(endDate) || recordDates.at(-1) || startParts;
  if (!startParts || !endParts) return [];
  let start = dateFromParts({...startParts, hour: 0, minute: 0});
  let end = dateFromParts({...endParts, hour: 0, minute: 0});
  if (start > end) [start, end] = [end, start];
  const result: string[] = [];
  for (let cursor = new Date(start); cursor <= end && result.length < TEMPERATURE_SHEET_MAX_DAYS; cursor.setDate(cursor.getDate() + 1)) {
    result.push(dateKeyFromDate(cursor));
  }
  return result;
}

function calendarDayDifference(left: string, right: string) {
  const leftParts = dateParts(left);
  const rightParts = dateParts(right);
  if (!leftParts || !rightParts) return undefined;
  const leftUtc = Date.UTC(leftParts.year, leftParts.month - 1, leftParts.day);
  const rightUtc = Date.UTC(rightParts.year, rightParts.month - 1, rightParts.day);
  return Math.round((leftUtc - rightUtc) / 86_400_000);
}

function dateLabel(date: string, previous?: string) {
  const current = dateParts(date);
  const prior = dateParts(previous);
  if (!current) return date;
  return !prior || current.month !== prior.month ? `${current.month}-${current.day}` : String(current.day);
}

function nearestTimeIndex(hour: number, minute: number) {
  const value = hour + minute / 60;
  return TEMPERATURE_SHEET_TIMES.reduce((bestIndex, candidate, index) => (
    Math.abs(candidate - value) < Math.abs(TEMPERATURE_SHEET_TIMES[bestIndex]! - value) ? index : bestIndex
  ), 0);
}

function temperatureKind(record: WorkstationPatientVitalSign): TemperatureSheetTemperatureKind {
  const value = temperatureSheetValue(
    record,
    'temperatureType',
    'temperatureSite',
    'measureSite',
    'tempType',
    'tmpType',
    'cstTempType'
  ).toLowerCase();
  if (/(axillary|armpit|腋)/.test(value)) return 'axillary';
  if (/(rectal|肛)/.test(value)) return 'rectal';
  if (/(ear|tympanic|耳)/.test(value)) return 'ear';
  return 'oral';
}

function bloodPressure(record: WorkstationPatientVitalSign) {
  const systolic = temperatureSheetValue(record, 'systolicPressure', 'systolic', 'sbpupNbr', 'cstSsy');
  const diastolic = temperatureSheetValue(record, 'diastolicPressure', 'diastolic', 'sbpdownNbr', 'cstSzy');
  return systolic || diastolic ? `${systolic || '-'}/${diastolic || '-'}` : '';
}

function detailValues(record: WorkstationPatientVitalSign): Record<TemperatureSheetDetailKey, string> {
  return {
    respiratory: temperatureSheetValue(record, 'respiratoryRate', 'breathing', 'breNbr', 'cstHxpv'),
    bloodPressure: bloodPressure(record),
    intake: temperatureSheetValue(record, 'intake', 'fluidIntake', 'waterIntake', 'inAmount', 'ruLiang', 'rysl'),
    output: temperatureSheetValue(record, 'output', 'fluidOutput', 'outAmount', 'chuLiang', 'csl'),
    stool: temperatureSheetValue(record, 'stool', 'stoolCount', 'bowelMovement', 'daBian', 'dabian', 'dbcs'),
    urine: temperatureSheetValue(record, 'urine', 'urineCount', 'xiaoBian', 'xiaobian', 'xbcs'),
    height: temperatureSheetValue(record, 'height', 'heightCm', 'bodyHeight', 'shenGao', 'sg'),
    weight: temperatureSheetValue(record, 'weight', 'weightKg', 'bodyWeight', 'tiZhong', 'tz'),
    allergy: temperatureSheetValue(record, 'allergy', 'allergyDrug', 'allergicDrug', 'guoMinYao', 'guominyao', 'gmDrug')
  };
}

function eventValue(record: WorkstationPatientVitalSign) {
  return temperatureSheetValue(
    record,
    'eventText',
    'eventName',
    'specialEvent',
    'temperatureEvent',
    'nursingEvent',
    'event',
    'remark'
  );
}

function emptySlot(date: string, dayIndex: number, timeIndex: number): TemperatureSheetSlot {
  const index = dayIndex * TEMPERATURE_SHEET_TIMES.length + timeIndex;
  return {
    key: `${date}-${TEMPERATURE_SHEET_TIMES[timeIndex]}`,
    index,
    dayIndex,
    timeIndex,
    date,
    hour: TEMPERATURE_SHEET_TIMES[timeIndex]!,
    records: [],
    temperatureKind: 'oral',
    eventText: '',
    details: {...EMPTY_DETAILS}
  };
}

function applyRecord(slot: TemperatureSheetSlot, record: WorkstationPatientVitalSign) {
  slot.records.push(record);
  slot.temperature = numericValue(record, 'temperature', 'tmpNbr', 'tiwen', 'cstTemp') ?? slot.temperature;
  slot.temperatureKind = temperatureKind(record);
  slot.pulse = numericValue(record, 'pulse', 'maibo', 'cstMaibo') ?? slot.pulse;
  slot.heartRate = numericValue(record, 'heartRate', 'heart_rate', 'hrtRte') ?? slot.heartRate;
  slot.painScore = numericValue(record, 'painScore', 'nrs', 'nrsSco') ?? slot.painScore;
  slot.eventText = eventValue(record) || slot.eventText;
  const details = detailValues(record);
  for (const key of Object.keys(details) as TemperatureSheetDetailKey[]) {
    if (details[key]) slot.details[key] = details[key];
  }
}

function patientMeta(patient?: WorkstationPatientDirectoryRow) {
  return {
    patientName: temperatureSheetValue(patient, 'cstNam', 'patientName', 'name'),
    admissionDate: temperatureSheetValue(patient, 'rgDate', 'rqDate', 'admissionDate', 'admittedAt', 'emgDat').slice(0, 10),
    department: temperatureSheetValue(patient, 'emgFkCodName', 'departmentName', 'department'),
    diagnosis: temperatureSheetValue(patient, 'hisYsZd', 'preDgnCod', 'diagnosis'),
    bedNumber: temperatureSheetValue(patient, 'lgBedNam', 'lqBedNam', 'fssBedNam', 'bedNum', 'emgBed'),
    medicalRecordNumber: temperatureSheetValue(patient, 'binganhao', 'sqlInpatientNum', 'medicalRecordNumber', 'vstCad')
  };
}

export function buildTemperatureSheetModel(
  patient: WorkstationPatientDirectoryRow | undefined,
  records: WorkstationPatientVitalSign[],
  startDate: string,
  endDate: string
): TemperatureSheetModel {
  const dates = rangeDates(startDate, endDate, records);
  const slots = dates.flatMap((date, dayIndex) => (
    TEMPERATURE_SHEET_TIMES.map((_, timeIndex) => emptySlot(date, dayIndex, timeIndex))
  ));
  const dateIndexes = new Map(dates.map((date, index) => [date, index]));
  const sortedRecords = [...records].sort((left, right) => {
    const leftParts = recordDate(left);
    const rightParts = recordDate(right);
    return (leftParts ? dateFromParts(leftParts).getTime() : 0) - (rightParts ? dateFromParts(rightParts).getTime() : 0);
  });

  for (const record of sortedRecords) {
    const parts = recordDate(record);
    if (!parts) continue;
    const dayIndex = dateIndexes.get(dateKey(parts));
    if (dayIndex === undefined) continue;
    const timeIndex = nearestTimeIndex(parts.hour, parts.minute);
    const slot = slots[dayIndex * TEMPERATURE_SHEET_TIMES.length + timeIndex];
    if (slot) applyRecord(slot, record);
  }

  const meta = patientMeta(patient);
  const surgeryDate = temperatureSheetValue(
    patient,
    'surgeryDate',
    'operationDate',
    'operationAt',
    'shouShuDate',
    'ssDate'
  ).slice(0, 10);
  const days = dates.map((date, index): TemperatureSheetDay => {
    const hospitalDifference = calendarDayDifference(date, meta.admissionDate);
    const postoperativeDifference = calendarDayDifference(date, surgeryDate);
    return {
      date,
      dateLabel: dateLabel(date, dates[index - 1]),
      hospitalDay: hospitalDifference !== undefined && hospitalDifference >= 0 ? String(hospitalDifference + 1) : '',
      postoperativeDay: postoperativeDifference === 0
        ? '手术日'
        : postoperativeDifference !== undefined && postoperativeDifference > 0
          ? String(postoperativeDifference)
          : '',
      slots: slots.slice(index * TEMPERATURE_SHEET_TIMES.length, (index + 1) * TEMPERATURE_SHEET_TIMES.length)
    };
  });

  return {meta, days, slots};
}
