import {reactive} from 'vue';
import type {DoctorOrderEntryItem, DoctorPatient, DoctorRecord} from '../doctor-workstation-api';
import {numberValue, textValue, type DoctorOrderKind} from '../doctor-order-entry';

export type DisplayOrder = DoctorRecord & Record<string, unknown>;

export const currentStates = new Set(['PENDING', 'ACTIVE', 'SPLIT']);

export function nowText() {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 19).replace('T', ' ');
}

export function patientFallback(emgSeq: number, query: Record<string, unknown>): DoctorPatient {
  return {
    emgSeq,
    patientId: numberValue(query.patientId),
    cstNam: textValue(query.patientName),
    vstCad: textValue(query.vstCad)
  };
}

export function itemIdentity(item: DoctorOrderEntryItem) {
  return textValue(item.itemCode || item.name);
}

export function orderField(order: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = order[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return '';
}

export function stateLabel(state: string) {
  return ({
    PENDING: '暂存', ACTIVE: '已提交', SPLIT: '已拆分', EXECUTED: '已执行',
    STOPPED: '已停止', CANCELLED: '已撤销'
  } as Record<string, string>)[state] || state;
}

export function stateTagType(state: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  if (state === 'ACTIVE' || state === 'EXECUTED') return 'success';
  if (state === 'STOPPED' || state === 'CANCELLED') return 'info';
  if (state === 'PENDING') return 'warning';
  return 'primary';
}

export function kindLabel(value: unknown) {
  const kind = textValue(value).toUpperCase();
  if (kind === 'MEDICATION') return '药品医嘱';
  if (kind === 'SERVICE') return '收费医嘱';
  if (kind === 'TEXT') return '文本医嘱';
  return '医嘱';
}

export function createOrderForm() {
  return reactive({
    orderKind: 'MEDICATION' as DoctorOrderKind,
    itemCode: '',
    orderName: '',
    systemCode: '',
    systemName: '',
    orderType: '',
    spec: '',
    dosageForm: '',
    dosage: 1,
    dosageUnit: '',
    quantity: 1,
    quantityUnit: '',
    routeCode: '',
    routeName: '',
    frequencyCode: '',
    frequencyName: '',
    pickupFrequencyCode: '',
    pickupFrequencyName: '',
    days: 1,
    startTime: nowText(),
    parentOrderId: 0,
    parentOrderNo: '',
    parentOrderName: '',
    skinTest: false,
    infusionFee: false,
    forceSelfPay: false,
    description: '',
    physicianInstruction: ''
  });
}

export type OrderEntryForm = ReturnType<typeof createOrderForm>;
