import type {
  WorkstationPatientDirectoryRow,
  WorkstationPatientVitalSign
} from './workstation-patient-controller';
import {
  buildTemperatureSheetModel,
  temperatureSheetValue,
  type TemperatureSheetDay,
  type TemperatureSheetSlot
} from './temperature-sheet-model';

export type NewbornTemperatureSheetSlot = TemperatureSheetSlot & {
  weightGrams?: number;
};

export type NewbornTemperatureSheetDay = Omit<TemperatureSheetDay, 'hospitalDay' | 'postoperativeDay' | 'slots'> & {
  birthDay: string;
  slots: NewbornTemperatureSheetSlot[];
};

export type NewbornTemperatureSheetModel = {
  meta: {
    motherName: string;
    birthDate: string;
    department: string;
    bedNumber: string;
    medicalRecordNumber: string;
  };
  days: NewbornTemperatureSheetDay[];
  slots: NewbornTemperatureSheetSlot[];
};

function calendarDayDifference(left: string, right: string) {
  const parse = (value: string) => {
    const match = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : undefined;
  };
  const leftValue = parse(left);
  const rightValue = parse(right);
  return leftValue === undefined || rightValue === undefined
    ? undefined
    : Math.round((leftValue - rightValue) / 86_400_000);
}

function recordWeightGrams(record: WorkstationPatientVitalSign) {
  const raw = temperatureSheetValue(
    record,
    'birthWeight',
    'newbornWeight',
    'weightGrams',
    'weight',
    'weightKg',
    'bodyWeight',
    'tiZhong',
    'tz'
  );
  const match = raw.replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  if (!match) return undefined;
  const value = Number(match[0]);
  if (!Number.isFinite(value) || value <= 0) return undefined;
  const grams = /kg|千克|公斤/i.test(raw) || value <= 20 ? value * 1000 : value;
  return Math.round(grams);
}

function slotWeightGrams(slot: TemperatureSheetSlot) {
  return slot.records.reduce<number | undefined>((weight, record) => recordWeightGrams(record) ?? weight, undefined);
}

export function buildNewbornTemperatureSheetModel(
  patient: WorkstationPatientDirectoryRow | undefined,
  records: WorkstationPatientVitalSign[],
  startDate: string,
  endDate: string
): NewbornTemperatureSheetModel {
  const base = buildTemperatureSheetModel(patient, records, startDate, endDate);
  const birthDate = temperatureSheetValue(
    patient,
    'birthDate',
    'newbornBirthDate',
    'deliveryDate',
    'bthDat',
    'rgDate',
    'rqDate',
    'admissionDate',
    'admittedAt',
    'emgDat'
  ).slice(0, 10) || base.meta.admissionDate;
  const slots: NewbornTemperatureSheetSlot[] = base.slots.map(slot => ({
    ...slot,
    weightGrams: slotWeightGrams(slot)
  }));
  const days = base.days.map((day, index): NewbornTemperatureSheetDay => {
    const difference = calendarDayDifference(day.date, birthDate);
    return {
      date: day.date,
      dateLabel: day.dateLabel,
      birthDay: difference !== undefined && difference >= 0 ? String(difference + 1) : '',
      slots: slots.slice(index * day.slots.length, (index + 1) * day.slots.length)
    };
  });

  return {
    meta: {
      motherName: temperatureSheetValue(patient, 'motherName', 'maternalName', 'mother', 'cstNam'),
      birthDate,
      department: base.meta.department,
      bedNumber: base.meta.bedNumber,
      medicalRecordNumber: base.meta.medicalRecordNumber
    },
    days,
    slots
  };
}
