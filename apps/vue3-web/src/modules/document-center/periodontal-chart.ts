import {periodontalToothVisual} from './periodontal-tooth-visual';

export type PeriodontalSurfaceCode = 'P' | 'L' | 'B' | 'D' | 'O' | 'M';
export type PeriodontalChartType = 'periodontal' | 'permanent-dentition';
export type PeriodontalChartMode = PeriodontalChartType;

export const PERIODONTAL_UPPER_TEETH = [
  '18', '17', '16', '15', '14', '13', '12', '11', '21', '22', '23', '24', '25', '26', '27', '28'
] as const;
export const PERIODONTAL_LOWER_TEETH = [
  '48', '47', '46', '45', '44', '43', '42', '41', '31', '32', '33', '34', '35', '36', '37', '38'
] as const;
export const PERIODONTAL_TEETH = [...PERIODONTAL_UPPER_TEETH, ...PERIODONTAL_LOWER_TEETH] as const;
export type PeriodontalToothCode = typeof PERIODONTAL_TEETH[number];

export const PERIODONTAL_SURFACES: ReadonlyArray<{code: PeriodontalSurfaceCode; label: string}> = [
  {code: 'P', label: '腭侧'},
  {code: 'L', label: '舌侧'},
  {code: 'B', label: '颊侧'},
  {code: 'D', label: '远中'},
  {code: 'O', label: '咬合'},
  {code: 'M', label: '近中'}
];

export type PeriodontalChartPayload = {
  schemaVersion: 1;
  type: 'periodontal-chart';
  chartType?: PeriodontalChartType;
  teeth: Array<{tooth: PeriodontalToothCode; selected: boolean; surfaces: PeriodontalSurfaceCode[]}>;
};

const SURFACE_CODES = new Set<PeriodontalSurfaceCode>(PERIODONTAL_SURFACES.map(item => item.code));

function normalizedChartType(value: unknown): PeriodontalChartType {
  return value === 'permanent-dentition' ? 'permanent-dentition' : 'periodontal';
}

function normalizedSurfaces(value: unknown) {
  if (!Array.isArray(value)) return [];
  return PERIODONTAL_SURFACES
    .map(item => item.code)
    .filter(code => value.includes(code) && SURFACE_CODES.has(code));
}

export function createPeriodontalChartPayload(
  selections: Partial<Record<PeriodontalToothCode, readonly PeriodontalSurfaceCode[]>>,
  selectedTeeth: readonly PeriodontalToothCode[] = [],
  chartType: PeriodontalChartType = 'periodontal'
): PeriodontalChartPayload {
  const selected = new Set(selectedTeeth);
  return {
    schemaVersion: 1,
    type: 'periodontal-chart',
    chartType: normalizedChartType(chartType),
    teeth: PERIODONTAL_TEETH.map(tooth => {
      const surfaces = normalizedSurfaces(selections[tooth]);
      return {tooth, selected: selected.has(tooth), surfaces};
    })
  };
}

export function encodePeriodontalChartPayload(payload: PeriodontalChartPayload) {
  const json = JSON.stringify(payload);
  try {
    return encodeURIComponent(json);
  } catch {
    return encodeURIComponent(json.replace(/[\uD800-\uDFFF]/g, '\uFFFD'));
  }
}

export function decodePeriodontalChartPayload(encoded: string): PeriodontalChartPayload {
  let source: unknown;
  try {
    source = JSON.parse(decodeURIComponent(encoded));
  } catch {
    source = undefined;
  }
  const record = source && typeof source === 'object' ? source as Record<string, unknown> : {};
  const chartType = normalizedChartType(record.chartType ?? record.mode ?? record.type);
  const entries = Array.isArray(record.teeth) ? record.teeth : [];
  const selections: Partial<Record<PeriodontalToothCode, readonly PeriodontalSurfaceCode[]>> = {};
  const selectedTeeth: PeriodontalToothCode[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const tooth = String(item.tooth || '') as PeriodontalToothCode;
    if (!PERIODONTAL_TEETH.includes(tooth)) continue;
    const surfaces = normalizedSurfaces(item.surfaces);
    selections[tooth] = surfaces;
    if (item.selected === true || (typeof item.selected !== 'boolean' && surfaces.length > 0)) selectedTeeth.push(tooth);
  }
  return createPeriodontalChartPayload(selections, selectedTeeth, chartType);
}

function printableTooth(
  tooth: PeriodontalToothCode,
  entry: {selected: boolean; surfaces: ReadonlySet<PeriodontalSurfaceCode>}
) {
  const visual = periodontalToothVisual(tooth);
  const transform = visual.isUpper ? ' transform="translate(40 64) rotate(180)"' : '';
  const selected = entry.selected;
  const fill = selected ? '#cfe8ef' : '#ffffff';
  const stroke = selected ? '#116f99' : '#6e7d86';
  const details = visual.detailPaths.map(path => (
    `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="1.15" stroke-linecap="round"/>`
  )).join('');
  const surfaces = PERIODONTAL_SURFACES
    .filter(surface => entry.surfaces.has(surface.code))
    .map(surface => `<span data-tooth="${tooth}" data-surface="${surface.code}" style="display:block;min-width:0;color:#0d668e;font-size:7px;font-weight:700;text-align:center">${surface.code}</span>`)
    .join('');

  return `<div data-tooth="${tooth}" data-selected="${selected}" data-tooth-kind="${visual.kind}" style="min-width:0;padding:1px 1px 2px;text-align:center;${selected ? 'background-color:#f0f8fa;' : ''}">
    <svg aria-hidden="true" viewBox="0 0 40 64" width="34" height="52" style="display:block;width:100%;max-width:34px;height:52px;margin:0 auto;overflow:visible">
      <g${transform}><path d="${visual.bodyPath}" fill="${fill}" stroke="${stroke}" stroke-width="1.35" stroke-linejoin="round"/>${details}</g>
    </svg>
    <strong style="display:block;color:#334650;font-size:9px;line-height:11px">${tooth}</strong>
    <span style="display:grid;min-height:14px;grid-template-columns:repeat(3,minmax(0,1fr));align-content:center;line-height:7px;white-space:normal">${surfaces || '&nbsp;'}</span>
  </div>`;
}

function printableArchDiagram(
  label: string,
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, {selected: boolean; surfaces: ReadonlySet<PeriodontalSurfaceCode>}>,
  quadrants: {right: string; left: string}
) {
  const quadrantsHtml = [teeth.slice(0, 8), teeth.slice(8)].map((quadrant, index) => {
    const teethHtml = quadrant.map(tooth => printableTooth(tooth, entries.get(tooth) || {
      selected: false,
      surfaces: new Set<PeriodontalSurfaceCode>()
    })).join('');
    return `<div style="display:grid;min-width:0;grid-template-columns:repeat(8,minmax(0,1fr));${index === 1 ? 'border-left:2px solid #52636e;' : ''}">${teethHtml}</div>`;
  }).join('');

  return `<section aria-label="${label}" style="margin:0 0 7px;break-inside:avoid">
    <div style="display:flex;align-items:center;justify-content:space-between;margin:0 0 2px;color:#52636e;font-size:9px;line-height:12px">
      <strong style="color:#273b47;font-size:10px">${label}</strong>
      <span>患者右侧 · ${quadrants.right}｜中线｜${quadrants.left} · 患者左侧</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border-top:1px solid #c8d2d7;border-bottom:1px solid #c8d2d7;background-color:#fbfcfd">${quadrantsHtml}</div>
  </section>`;
}

export function renderPeriodontalChartHtml(payload: PeriodontalChartPayload) {
  const chartType = normalizedChartType(payload.chartType);
  const normalized = createPeriodontalChartPayload(
    Object.fromEntries(payload.teeth.map(item => [item.tooth, item.surfaces])),
    payload.teeth.filter(item => item.selected).map(item => item.tooth),
    chartType
  );
  const encoded = encodePeriodontalChartPayload(normalized);
  const entries = new Map(normalized.teeth.map(item => [item.tooth, {
    selected: item.selected,
    surfaces: new Set(item.surfaces)
  }] as const));
  const legend = PERIODONTAL_SURFACES.map(surface => `<span style="white-space:nowrap"><b>${surface.code}</b>${surface.label}</span>`).join('　');
  const title = chartType === 'permanent-dentition' ? '恒牙牙位图' : '牙周图';
  return `<figure data-periodontal-chart="${encoded}" data-periodontal-chart-type="${chartType}" data-schema-version="1" class="document-periodontal-chart" contenteditable="false" style="width:100%;max-width:100%;margin:10px 0;break-inside:auto;color:#1f2f39;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif"><figcaption style="margin:0 0 5px;break-after:avoid;font-size:13px;font-weight:700;text-align:center">${title}</figcaption>${printableArchDiagram('上颌', PERIODONTAL_UPPER_TEETH, entries, {right: '第 1 象限', left: '第 2 象限'})}${printableArchDiagram('下颌', PERIODONTAL_LOWER_TEETH, entries, {right: '第 4 象限', left: '第 3 象限'})}<div style="margin-top:3px;break-before:avoid;color:#647781;font-size:8px;line-height:11px;text-align:center">牙面：${legend}</div></figure>`;
}
