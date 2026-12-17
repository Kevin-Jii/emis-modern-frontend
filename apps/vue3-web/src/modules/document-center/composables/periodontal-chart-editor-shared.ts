import {
  PERIODONTAL_TOOTH_WIDTHS,
  periodontalAttachmentLevel,
  type PeriodontalSiteCode,
  type PeriodontalToothCode,
  type PeriodontalToothEntry
} from '../periodontal-chart';

export type NumberField = 'gingivalMargin' | 'probingDepth';

export type MarkerField = 'bleeding' | 'plaque';

export type ChartSide = 'facial' | 'oral';

export type ChartRow = {
  key: string;
  label: string;
  kind: 'tooth' | 'mobility' | 'implant' | 'furcation' | 'marker' | 'number' | 'attachment' | 'note';
  side?: ChartSide;
  field?: NumberField | MarkerField;
};

export const upperTopRows = [
  { key: 'tooth', label: '', kind: 'tooth' },
  { key: 'mobility', label: '松动度', kind: 'mobility' },
  { key: 'implant', label: '种植体', kind: 'implant' },
  { key: 'furcation-facial', label: '根分叉', kind: 'furcation', side: 'facial' },
  { key: 'bop-facial', label: '探诊出血', kind: 'marker', side: 'facial', field: 'bleeding' },
  { key: 'plaque-facial', label: '菌斑', kind: 'marker', side: 'facial', field: 'plaque' },
  { key: 'gm-facial', label: '龈缘', kind: 'number', side: 'facial', field: 'gingivalMargin' },
  { key: 'pd-facial', label: '探诊深度', kind: 'number', side: 'facial', field: 'probingDepth' },
  { key: 'al-facial', label: '附着水平', kind: 'attachment', side: 'facial' }
] as const satisfies readonly ChartRow[];

export const upperBottomRows = [
  { key: 'gm-oral', label: '龈缘', kind: 'number', side: 'oral', field: 'gingivalMargin' },
  { key: 'pd-oral', label: '探诊深度', kind: 'number', side: 'oral', field: 'probingDepth' },
  { key: 'al-oral', label: '附着水平', kind: 'attachment', side: 'oral' },
  { key: 'plaque-oral', label: '菌斑', kind: 'marker', side: 'oral', field: 'plaque' },
  { key: 'bop-oral', label: '探诊出血', kind: 'marker', side: 'oral', field: 'bleeding' },
  { key: 'furcation-oral', label: '根分叉', kind: 'furcation', side: 'oral' },
  { key: 'note', label: '备注', kind: 'note' }
] as const satisfies readonly ChartRow[];

export const lowerTopRows = [
  { key: 'note', label: '备注', kind: 'note' },
  { key: 'furcation-oral', label: '根分叉', kind: 'furcation', side: 'oral' },
  { key: 'bop-oral', label: '探诊出血', kind: 'marker', side: 'oral', field: 'bleeding' },
  { key: 'plaque-oral', label: '菌斑', kind: 'marker', side: 'oral', field: 'plaque' },
  { key: 'gm-oral', label: '龈缘', kind: 'number', side: 'oral', field: 'gingivalMargin' },
  { key: 'pd-oral', label: '探诊深度', kind: 'number', side: 'oral', field: 'probingDepth' },
  { key: 'al-oral', label: '附着水平', kind: 'attachment', side: 'oral' }
] as const satisfies readonly ChartRow[];

export const lowerBottomRows = [
  { key: 'gm-facial', label: '龈缘', kind: 'number', side: 'facial', field: 'gingivalMargin' },
  { key: 'pd-facial', label: '探诊深度', kind: 'number', side: 'facial', field: 'probingDepth' },
  { key: 'al-facial', label: '附着水平', kind: 'attachment', side: 'facial' },
  { key: 'plaque-facial', label: '菌斑', kind: 'marker', side: 'facial', field: 'plaque' },
  { key: 'bop-facial', label: '探诊出血', kind: 'marker', side: 'facial', field: 'bleeding' },
  { key: 'furcation-facial', label: '根分叉', kind: 'furcation', side: 'facial' },
  { key: 'implant', label: '种植体', kind: 'implant' },
  { key: 'mobility', label: '松动度', kind: 'mobility' },
  { key: 'tooth', label: '', kind: 'tooth' }
] as const satisfies readonly ChartRow[];

export function quadrants(teeth: readonly PeriodontalToothCode[]) {
  return [teeth.slice(0, 8), teeth.slice(8)] as const;
}

export function quadrantStyle(teeth: readonly PeriodontalToothCode[]) {
  return { gridTemplateColumns: teeth.map(tooth => `${PERIODONTAL_TOOTH_WIDTHS[tooth]}px`).join(' ') };
}

export function sitesFor(tooth: PeriodontalToothCode, side: ChartSide): readonly PeriodontalSiteCode[] {
  const patientRight = tooth[0] === '1' || tooth[0] === '4';
  if (side === 'facial') return patientRight ? ['DB', 'B', 'MB'] : ['MB', 'B', 'DB'];
  return patientRight ? ['DO', 'O', 'MO'] : ['MO', 'O', 'DO'];
}

export function boundedInteger(value: unknown, minimum: number, maximum: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(minimum, Math.min(maximum, Math.round(parsed)));
}

export function eventNumber(event: Event, minimum: number, maximum: number) {
  return boundedInteger((event.target as HTMLInputElement).value, minimum, maximum);
}

export function isFurcationEligible(tooth: PeriodontalToothCode) {
  const position = Number(tooth[1]);
  const upper = tooth[0] === '1' || tooth[0] === '2';
  return position >= 6 || (upper && position === 4);
}

export function attachmentValue(entry: PeriodontalToothEntry, site: PeriodontalSiteCode) {
  return periodontalAttachmentLevel(entry.sites[site]);
}
