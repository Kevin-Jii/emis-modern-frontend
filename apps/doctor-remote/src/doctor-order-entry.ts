import type {DoctorOrderEntryItem, DoctorOrderEntryOption, DoctorRecord} from './doctor-workstation-api';

export type DoctorOrderKind = 'MEDICATION' | 'SERVICE' | 'TEXT';

export type NormalizedOrderOption = DoctorOrderEntryOption & {
  value: string;
  label: string;
};

export function textValue(value: unknown) {
  return value === undefined || value === null ? '' : String(value);
}

export function numberValue(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function normalizeOrderOptions(items: DoctorOrderEntryOption[] | undefined): NormalizedOrderOption[] {
  const seen = new Set<string>();
  return (Array.isArray(items) ? items : []).flatMap(item => {
    const source = item as Record<string, unknown>;
    const value = textValue(item.value ?? item.code ?? source.infocode ?? source.frequCode ?? source.gyfsbh).trim();
    const label = textValue(item.label ?? item.name ?? source.info ?? source.frequName ?? source.gyfsmc ?? value).trim();
    if (!value || !label || seen.has(value)) return [];
    seen.add(value);
    return [{...item, value, label}];
  });
}

export function normalizeOrderItem(item: DoctorOrderEntryItem): DoctorOrderEntryItem {
  const source = item as Record<string, unknown>;
  return {
    ...item,
    itemCode: textValue(item.itemCode ?? source.code ?? source.xh ?? source.cdjgxh ?? source.recordId ?? source.orderNo),
    name: textValue(item.name ?? item.itemName ?? source.orderName ?? source.mc),
    kind: textValue(item.kind ?? source.orderKind).toUpperCase() as DoctorOrderKind,
    systemCode: textValue(item.systemCode ?? source.xtxh),
    systemName: textValue(item.systemName ?? source.xtmc),
    spec: textValue(item.spec ?? item.specification ?? source.ypgg),
    dosageForm: textValue(item.dosageForm ?? source.zjlxmc),
    dosageUnit: textValue(item.dosageUnit ?? source.smallDw ?? source.ypzxdw),
    quantityUnit: textValue(item.quantityUnit ?? source.bigDw ?? source.ypbzdw),
    defaultDosage: numberValue(item.defaultDosage ?? source.smallSl, 1),
    conversionRatio: numberValue(item.conversionRatio ?? source.ypbzl, 1),
    routeCode: textValue(item.routeCode ?? item.defaultRouteCode ?? source.supplyCode ?? source.gyfs),
    routeName: textValue(item.routeName ?? item.defaultRouteName ?? source.supplyName ?? source.gyfsmc),
    frequencyCode: textValue(item.frequencyCode ?? item.defaultFrequencyCode ?? source.frequCode),
    frequencyName: textValue(item.frequencyName ?? item.defaultFrequencyName ?? source.frequName),
    pickupFrequencyCode: textValue(item.pickupFrequencyCode ?? source.lypcCode),
    pickupFrequencyName: textValue(item.pickupFrequencyName ?? source.lypcName),
    price: numberValue(item.price ?? source.lsj),
    stock: numberValue(item.stock ?? item.inventoryQuantity ?? source.actualkc),
    warning: Boolean(item.warning ?? item.warningFlag ?? source.warnFlag)
  };
}

export function administrationsPerDay(option: DoctorOrderEntryOption | undefined) {
  const explicit = numberValue(option?.timesPerDay);
  if (explicit > 0) return explicit;
  const code = textValue(option?.value ?? option?.code).toUpperCase();
  if (code === 'QD' || code === 'ONCE' || code === 'ST') return 1;
  if (code === 'BID') return 2;
  if (code === 'TID') return 3;
  if (code === 'QID') return 4;
  const hourly = code.match(/^Q(\d+)H$/);
  if (hourly) return Math.max(1, Math.round(24 / Number(hourly[1])));
  return 1;
}

export function calculateOrderQuantity(
  dosage: number,
  days: number,
  frequency: DoctorOrderEntryOption | undefined,
  conversionRatio = 1
) {
  const total = Math.max(0, dosage) * Math.max(1, days) * administrationsPerDay(frequency);
  const ratio = conversionRatio > 0 ? conversionRatio : 1;
  return Math.ceil((total / ratio) * 1000) / 1000;
}

export function flattenDoctorOrder(record: DoctorRecord) {
  return {...record, ...record.fields} as DoctorRecord & Record<string, unknown>;
}
