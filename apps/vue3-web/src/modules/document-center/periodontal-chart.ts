import {periodontalToothVisual} from './periodontal-tooth-visual';

export type PeriodontalSurfaceCode = 'P' | 'L' | 'B' | 'D' | 'O' | 'M';
export type PeriodontalChartType = 'periodontal' | 'permanent-dentition';
export type PeriodontalChartMode = PeriodontalChartType;
export type PeriodontalSiteCode = 'DB' | 'B' | 'MB' | 'DO' | 'O' | 'MO';
export type PeriodontalToothStatus = 'present' | 'missing';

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

export const PERIODONTAL_FACIAL_SITES = ['DB', 'B', 'MB'] as const satisfies readonly PeriodontalSiteCode[];
export const PERIODONTAL_ORAL_SITES = ['DO', 'O', 'MO'] as const satisfies readonly PeriodontalSiteCode[];
export const PERIODONTAL_SITE_CODES = [...PERIODONTAL_FACIAL_SITES, ...PERIODONTAL_ORAL_SITES] as const;

export type PeriodontalSiteMeasurement = {
  gingivalMargin: number;
  probingDepth: number;
  bleeding: boolean;
  plaque: boolean;
};

export type PeriodontalFurcation = {
  facial: number;
  oral: number;
};

export type PeriodontalToothEntry = {
  tooth: PeriodontalToothCode;
  selected: boolean;
  surfaces: PeriodontalSurfaceCode[];
  status: PeriodontalToothStatus;
  implant: boolean;
  mobility: number;
  furcation: PeriodontalFurcation;
  note: string;
  sites: Record<PeriodontalSiteCode, PeriodontalSiteMeasurement>;
};

export type PeriodontalToothInput = Partial<Omit<PeriodontalToothEntry, 'tooth' | 'furcation' | 'sites'>> & {
  furcation?: Partial<PeriodontalFurcation>;
  sites?: Partial<Record<PeriodontalSiteCode, Partial<PeriodontalSiteMeasurement>>>;
};

export type PeriodontalChartPayload = {
  schemaVersion: 1;
  type: 'periodontal-chart';
  chartType?: PeriodontalChartType;
  teeth: PeriodontalToothEntry[];
};

export type PeriodontalChartSummary = {
  toothCount: number;
  siteCount: number;
  averageProbingDepth: number;
  averageAttachmentLevel: number;
  bleedingPercentage: number;
  plaquePercentage: number;
  deepestPocket: number;
  pocketSiteCount: number;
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

function normalizedInteger(value: unknown, minimum: number, maximum: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(minimum, Math.min(maximum, Math.round(parsed)));
}

function normalizedBoolean(value: unknown) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

function normalizedNote(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 160) : '';
}

export function createEmptyPeriodontalSites(): Record<PeriodontalSiteCode, PeriodontalSiteMeasurement> {
  return Object.fromEntries(PERIODONTAL_SITE_CODES.map(code => [code, {
    gingivalMargin: 0,
    probingDepth: 0,
    bleeding: false,
    plaque: false
  }])) as Record<PeriodontalSiteCode, PeriodontalSiteMeasurement>;
}

function normalizedSiteMeasurement(value: unknown): PeriodontalSiteMeasurement {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return {
    gingivalMargin: normalizedInteger(record.gingivalMargin ?? record.gm, -20, 20),
    probingDepth: normalizedInteger(record.probingDepth ?? record.pd, 0, 20),
    bleeding: normalizedBoolean(record.bleeding ?? record.bop),
    plaque: normalizedBoolean(record.plaque ?? record.pi)
  };
}

function normalizedToothEntry(
  tooth: PeriodontalToothCode,
  value: unknown,
  fallbackSelected = false,
  fallbackSurfaces: readonly PeriodontalSurfaceCode[] = []
): PeriodontalToothEntry {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const furcationRecord = record.furcation && typeof record.furcation === 'object'
    ? record.furcation as Record<string, unknown>
    : {};
  const siteRecord = record.sites && typeof record.sites === 'object'
    ? record.sites as Record<string, unknown>
    : {};
  const sites = createEmptyPeriodontalSites();
  for (const code of PERIODONTAL_SITE_CODES) sites[code] = normalizedSiteMeasurement(siteRecord[code]);
  const status = record.status === 'missing' || record.present === false ? 'missing' : 'present';
  return {
    tooth,
    selected: typeof record.selected === 'boolean' ? record.selected : fallbackSelected,
    surfaces: normalizedSurfaces(record.surfaces ?? fallbackSurfaces),
    status,
    implant: status === 'present' && normalizedBoolean(record.implant),
    mobility: normalizedInteger(record.mobility, 0, 3),
    furcation: {
      facial: normalizedInteger(furcationRecord.facial ?? furcationRecord.buccal, 0, 3),
      oral: normalizedInteger(furcationRecord.oral ?? furcationRecord.palatal ?? furcationRecord.lingual, 0, 3)
    },
    note: normalizedNote(record.note),
    sites
  };
}

export function createPeriodontalChartPayload(
  selections: Partial<Record<PeriodontalToothCode, readonly PeriodontalSurfaceCode[]>> = {},
  selectedTeeth: readonly PeriodontalToothCode[] = [],
  chartType: PeriodontalChartType = 'periodontal',
  clinicalTeeth: Partial<Record<PeriodontalToothCode, PeriodontalToothInput>> = {}
): PeriodontalChartPayload {
  const selected = new Set(selectedTeeth);
  return {
    schemaVersion: 1,
    type: 'periodontal-chart',
    chartType: normalizedChartType(chartType),
    teeth: PERIODONTAL_TEETH.map(tooth => normalizedToothEntry(
      tooth,
      clinicalTeeth[tooth],
      selected.has(tooth),
      normalizedSurfaces(selections[tooth])
    ))
  };
}

export function createEmptyPeriodontalChartPayload(chartType: PeriodontalChartType = 'periodontal') {
  return createPeriodontalChartPayload({}, [], chartType);
}

export function clonePeriodontalChartPayload(payload: PeriodontalChartPayload) {
  const selections: Partial<Record<PeriodontalToothCode, PeriodontalSurfaceCode[]>> = {};
  const selectedTeeth: PeriodontalToothCode[] = [];
  const clinicalTeeth: Partial<Record<PeriodontalToothCode, PeriodontalToothInput>> = {};
  for (const entry of payload.teeth) {
    selections[entry.tooth] = [...entry.surfaces];
    if (entry.selected) selectedTeeth.push(entry.tooth);
    clinicalTeeth[entry.tooth] = {
      status: entry.status,
      implant: entry.implant,
      mobility: entry.mobility,
      furcation: {...entry.furcation},
      note: entry.note,
      sites: Object.fromEntries(PERIODONTAL_SITE_CODES.map(code => [code, {...entry.sites[code]}]))
    };
  }
  return createPeriodontalChartPayload(selections, selectedTeeth, normalizedChartType(payload.chartType), clinicalTeeth);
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
  const clinicalTeeth: Partial<Record<PeriodontalToothCode, PeriodontalToothInput>> = {};
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const tooth = String(item.tooth || '') as PeriodontalToothCode;
    if (!PERIODONTAL_TEETH.includes(tooth)) continue;
    const surfaces = normalizedSurfaces(item.surfaces);
    selections[tooth] = surfaces;
    if (item.selected === true || (typeof item.selected !== 'boolean' && surfaces.length > 0)) selectedTeeth.push(tooth);
    clinicalTeeth[tooth] = item as PeriodontalToothInput;
  }
  return createPeriodontalChartPayload(selections, selectedTeeth, chartType, clinicalTeeth);
}

export function periodontalAttachmentLevel(site: PeriodontalSiteMeasurement) {
  return site.probingDepth - site.gingivalMargin;
}

function roundedMetric(value: number) {
  return Math.round(value * 10) / 10;
}

export function periodontalChartSummary(payload: PeriodontalChartPayload): PeriodontalChartSummary {
  const presentTeeth = payload.teeth.filter(entry => entry.status === 'present');
  const sites = presentTeeth.flatMap(entry => PERIODONTAL_SITE_CODES.map(code => entry.sites[code]));
  const siteCount = sites.length;
  const probingTotal = sites.reduce((total, site) => total + site.probingDepth, 0);
  const attachmentTotal = sites.reduce((total, site) => total + periodontalAttachmentLevel(site), 0);
  const bleedingCount = sites.filter(site => site.bleeding).length;
  const plaqueCount = sites.filter(site => site.plaque).length;
  return {
    toothCount: presentTeeth.length,
    siteCount,
    averageProbingDepth: siteCount ? roundedMetric(probingTotal / siteCount) : 0,
    averageAttachmentLevel: siteCount ? roundedMetric(attachmentTotal / siteCount) : 0,
    bleedingPercentage: siteCount ? roundedMetric(bleedingCount * 100 / siteCount) : 0,
    plaquePercentage: siteCount ? roundedMetric(plaqueCount * 100 / siteCount) : 0,
    deepestPocket: sites.reduce((maximum, site) => Math.max(maximum, site.probingDepth), 0),
    pocketSiteCount: sites.filter(site => site.probingDepth >= 4).length
  };
}

export function periodontalSiteShortLabel(tooth: PeriodontalToothCode, site: PeriodontalSiteCode) {
  const upper = tooth[0] === '1' || tooth[0] === '2';
  if (site === 'DO') return upper ? 'DP' : 'DL';
  if (site === 'O') return upper ? 'P' : 'L';
  if (site === 'MO') return upper ? 'MP' : 'ML';
  return site;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character] || character);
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

function clinicalToothHeader(entry: PeriodontalToothEntry) {
  const visual = periodontalToothVisual(entry.tooth);
  const transform = visual.isUpper ? ' transform="translate(40 64) rotate(180)"' : '';
  const missing = entry.status === 'missing';
  const fill = entry.implant ? '#dcecff' : '#ffffff';
  const stroke = missing ? '#a0aab0' : entry.implant ? '#2f6da3' : '#61727c';
  const details = visual.detailPaths.map(path => `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="1"/>`).join('');
  return `<div data-tooth="${entry.tooth}" data-tooth-kind="${visual.kind}" data-tooth-status="${entry.status}" style="position:relative;text-align:center;opacity:${missing ? '.38' : '1'}">
    <svg aria-hidden="true" viewBox="0 0 40 64" width="26" height="38" style="display:block;margin:0 auto;overflow:visible"><g${transform}><path d="${visual.bodyPath}" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round"/>${details}</g></svg>
    <strong style="display:block;font-size:7px;line-height:8px">${entry.tooth}</strong>
    ${missing ? '<b style="position:absolute;inset:12px 0 auto;color:#9f2e35;font-size:15px;line-height:1">×</b>' : ''}
  </div>`;
}

function clinicalCell(values: readonly (number | string)[], options: {alert?: readonly boolean[]; title?: string} = {}) {
  return `<span${options.title ? ` title="${escapeHtml(options.title)}"` : ''} style="display:grid;grid-template-columns:repeat(${values.length},minmax(0,1fr));align-items:center;min-height:12px">${values.map((value, index) => `<b style="display:block;color:${options.alert?.[index] ? '#b4232d' : '#334650'};font-size:6px;font-weight:${options.alert?.[index] ? '800' : '600'};line-height:10px;text-align:center">${value}</b>`).join('')}</span>`;
}

function markerCell(values: readonly boolean[], color: string) {
  return `<span style="display:grid;grid-template-columns:repeat(${values.length},minmax(0,1fr));align-items:center;min-height:12px">${values.map(value => `<i style="display:block;width:4px;height:4px;margin:auto;border:1px solid ${value ? color : '#c3ccd1'};border-radius:50%;background:${value ? color : 'transparent'}"></i>`).join('')}</span>`;
}

function clinicalMetricRow(
  label: string,
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, PeriodontalToothEntry>,
  render: (entry: PeriodontalToothEntry) => string,
  band = false
) {
  const background = band ? '#f4f8fa' : '#ffffff';
  return `<tr style="background:${background}"><th scope="row" style="width:62px;padding:2px 4px;border:1px solid #dbe2e6;color:#536873;font-size:6px;font-weight:700;text-align:left;white-space:nowrap">${label}</th>${teeth.map(tooth => `<td style="padding:1px;border:1px solid #dbe2e6">${render(entries.get(tooth)!)}</td>`).join('')}</tr>`;
}

function clinicalPlot(
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, PeriodontalToothEntry>
) {
  const width = 768;
  const height = 92;
  const baseline = 24;
  const scale = 3;
  const toothWidth = width / teeth.length;
  const clampY = (value: number) => Math.max(5, Math.min(height - 5, value));
  const paths = (kind: 'gingival' | 'attachment') => {
    const segments: string[] = [];
    let points: string[] = [];
    const flush = () => {
      if (points.length > 1) segments.push(`<polyline points="${points.join(' ')}" fill="none" stroke="${kind === 'gingival' ? '#19806f' : '#256c9e'}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`);
      points = [];
    };
    teeth.forEach((tooth, toothIndex) => {
      const entry = entries.get(tooth)!;
      if (entry.status === 'missing') {
        flush();
        return;
      }
      PERIODONTAL_SITE_CODES.forEach((siteCode, siteIndex) => {
        const site = entry.sites[siteCode];
        const x = toothIndex * toothWidth + (siteIndex + .5) * toothWidth / PERIODONTAL_SITE_CODES.length;
        const value = kind === 'gingival' ? site.gingivalMargin : periodontalAttachmentLevel(site);
        const y = kind === 'gingival' ? baseline - value * scale : baseline + value * scale;
        points.push(`${x.toFixed(1)},${clampY(y).toFixed(1)}`);
      });
    });
    flush();
    return segments.join('');
  };
  const alerts = teeth.flatMap((tooth, toothIndex) => {
    const entry = entries.get(tooth)!;
    if (entry.status === 'missing') return [];
    return PERIODONTAL_SITE_CODES.flatMap((siteCode, siteIndex) => {
      const site = entry.sites[siteCode];
      if (site.probingDepth < 4) return [];
      const x = toothIndex * toothWidth + (siteIndex + .5) * toothWidth / PERIODONTAL_SITE_CODES.length;
      const y = clampY(baseline + periodontalAttachmentLevel(site) * scale);
      return [`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${site.probingDepth >= 6 ? '2.2' : '1.7'}" fill="${site.probingDepth >= 6 ? '#bb2631' : '#d87816'}"/>`];
    });
  }).join('');
  const missingBands = teeth.map((tooth, index) => entries.get(tooth)!.status === 'missing'
    ? `<rect x="${(index * toothWidth).toFixed(1)}" y="0" width="${toothWidth.toFixed(1)}" height="${height}" fill="#eef1f3"/>`
    : '').join('');
  const guides = [0, 4, 8, 12, 16, 20].map(value => {
    const y = clampY(baseline + value * scale);
    return `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${value === 0 ? '#84939b' : '#e3e8eb'}" stroke-width="${value === 0 ? '1.1' : '.7'}"/>`;
  }).join('');
  return `<svg data-periodontal-plot="true" viewBox="0 0 ${width} ${height}" width="100%" height="92" preserveAspectRatio="none" style="display:block;background:#fff">${missingBands}${guides}${paths('gingival')}${paths('attachment')}${alerts}</svg>`;
}

function printableClinicalArch(
  label: string,
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, PeriodontalToothEntry>,
  quadrants: {right: string; left: string}
) {
  const facial = PERIODONTAL_FACIAL_SITES;
  const oral = PERIODONTAL_ORAL_SITES;
  const numbers = (entry: PeriodontalToothEntry, sites: readonly PeriodontalSiteCode[], field: 'gingivalMargin' | 'probingDepth') => (
    clinicalCell(sites.map(site => entry.sites[site][field]), {
      alert: sites.map(site => field === 'probingDepth' && entry.sites[site].probingDepth >= 4),
      title: sites.map(site => periodontalSiteShortLabel(entry.tooth, site)).join(' / ')
    })
  );
  const attachment = (entry: PeriodontalToothEntry, sites: readonly PeriodontalSiteCode[]) => clinicalCell(
    sites.map(site => periodontalAttachmentLevel(entry.sites[site])),
    {alert: sites.map(site => periodontalAttachmentLevel(entry.sites[site]) >= 4)}
  );
  const tableRows = [
    clinicalMetricRow('状态', teeth, entries, entry => clinicalCell([
      entry.status === 'missing' ? '缺' : entry.implant ? '种' : '牙',
      `M${entry.mobility}`,
      `F${Math.max(entry.furcation.facial, entry.furcation.oral)}`
    ]), true),
    clinicalMetricRow('龈缘 · 颊', teeth, entries, entry => numbers(entry, facial, 'gingivalMargin')),
    clinicalMetricRow('探诊深度 · 颊', teeth, entries, entry => numbers(entry, facial, 'probingDepth'), true),
    clinicalMetricRow('附着水平 · 颊', teeth, entries, entry => attachment(entry, facial)),
    clinicalMetricRow('探诊出血 · 颊', teeth, entries, entry => markerCell(facial.map(site => entry.sites[site].bleeding), '#c8323e'), true),
    clinicalMetricRow('菌斑 · 颊', teeth, entries, entry => markerCell(facial.map(site => entry.sites[site].plaque), '#273941')),
    clinicalMetricRow(`龈缘 · ${label === '上颌' ? '腭' : '舌'}`, teeth, entries, entry => numbers(entry, oral, 'gingivalMargin'), true),
    clinicalMetricRow(`探诊深度 · ${label === '上颌' ? '腭' : '舌'}`, teeth, entries, entry => numbers(entry, oral, 'probingDepth')),
    clinicalMetricRow(`附着水平 · ${label === '上颌' ? '腭' : '舌'}`, teeth, entries, entry => attachment(entry, oral), true),
    clinicalMetricRow(`探诊出血 · ${label === '上颌' ? '腭' : '舌'}`, teeth, entries, entry => markerCell(oral.map(site => entry.sites[site].bleeding), '#c8323e')),
    clinicalMetricRow(`菌斑 · ${label === '上颌' ? '腭' : '舌'}`, teeth, entries, entry => markerCell(oral.map(site => entry.sites[site].plaque), '#273941'), true),
    clinicalMetricRow('备注', teeth, entries, entry => `<span title="${escapeHtml(entry.note)}" style="display:block;min-height:10px;overflow:hidden;color:#657781;font-size:6px;line-height:10px;text-align:center;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(entry.note) || '&nbsp;'}</span>`)
  ].join('');
  return `<section aria-label="${label}" style="margin:0 0 8px;break-inside:avoid">
    <div style="display:flex;align-items:center;justify-content:space-between;margin:0 0 2px;color:#52636e;font-size:7px;line-height:10px"><strong style="color:#273b47;font-size:9px">${label}</strong><span>患者右侧 · ${quadrants.right}｜中线｜${quadrants.left} · 患者左侧</span></div>
    <div style="margin:0 0 2px;border:1px solid #dbe2e6">${clinicalPlot(teeth, entries)}</div>
    <table data-periodontal-arch="${label}" style="width:100%;border-collapse:collapse;table-layout:fixed;font-family:inherit"><thead><tr><th style="width:62px;padding:2px;border:1px solid #dbe2e6;background:#edf3f6;color:#536873;font-size:6px;text-align:left">牙位</th>${teeth.map(tooth => `<th style="padding:1px;border:1px solid #dbe2e6;background:#edf3f6">${clinicalToothHeader(entries.get(tooth)!)}</th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table>
  </section>`;
}

function renderPermanentDentitionHtml(payload: PeriodontalChartPayload) {
  const normalized = createPeriodontalChartPayload(
    Object.fromEntries(payload.teeth.map(item => [item.tooth, item.surfaces])),
    payload.teeth.filter(item => item.selected).map(item => item.tooth),
    'permanent-dentition',
    Object.fromEntries(payload.teeth.map(item => [item.tooth, item]))
  );
  const encoded = encodePeriodontalChartPayload(normalized);
  const entries = new Map(normalized.teeth.map(item => [item.tooth, {
    selected: item.selected,
    surfaces: new Set(item.surfaces)
  }] as const));
  const legend = PERIODONTAL_SURFACES.map(surface => `<span style="white-space:nowrap"><b>${surface.code}</b>${surface.label}</span>`).join('　');
  return `<figure data-periodontal-chart="${encoded}" data-periodontal-chart-type="permanent-dentition" data-schema-version="1" class="document-periodontal-chart" contenteditable="false" style="width:100%;max-width:100%;margin:10px 0;break-inside:auto;color:#1f2f39;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif"><figcaption style="margin:0 0 5px;break-after:avoid;font-size:13px;font-weight:700;text-align:center">恒牙牙位图</figcaption>${printableArchDiagram('上颌', PERIODONTAL_UPPER_TEETH, entries, {right: '第 1 象限', left: '第 2 象限'})}${printableArchDiagram('下颌', PERIODONTAL_LOWER_TEETH, entries, {right: '第 4 象限', left: '第 3 象限'})}<div style="margin-top:3px;break-before:avoid;color:#647781;font-size:8px;line-height:11px;text-align:center">牙面：${legend}</div></figure>`;
}

export function renderPeriodontalChartHtml(payload: PeriodontalChartPayload) {
  if (normalizedChartType(payload.chartType) === 'permanent-dentition') return renderPermanentDentitionHtml(payload);
  const normalized = clonePeriodontalChartPayload({...payload, chartType: 'periodontal'});
  const encoded = encodePeriodontalChartPayload(normalized);
  const entries = new Map(normalized.teeth.map(entry => [entry.tooth, entry] as const));
  const summary = periodontalChartSummary(normalized);
  return `<figure data-periodontal-chart="${encoded}" data-periodontal-chart-type="periodontal" data-schema-version="1" class="document-periodontal-chart" contenteditable="false" style="width:100%;max-width:100%;margin:10px 0;break-inside:auto;color:#1f2f39;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif"><figcaption style="margin:0 0 4px;break-after:avoid;font-size:13px;font-weight:700;text-align:center">牙周检查表</figcaption><div data-periodontal-summary="true" style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));margin:0 0 5px;border:1px solid #d7e0e4;background:#f5f8fa;color:#566a75;font-size:6px;line-height:11px;text-align:center"><span>现存牙 <b>${summary.toothCount}</b></span><span>平均探诊深度 <b>${summary.averageProbingDepth.toFixed(1)} mm</b></span><span>平均附着水平 <b>${summary.averageAttachmentLevel.toFixed(1)} mm</b></span><span>BOP <b>${summary.bleedingPercentage.toFixed(1)}%</b></span><span>PI <b>${summary.plaquePercentage.toFixed(1)}%</b></span><span>最深袋 <b>${summary.deepestPocket} mm</b></span></div><div style="display:flex;justify-content:flex-end;gap:10px;margin:0 0 2px;color:#60727b;font-size:6px"><span><i style="display:inline-block;width:12px;border-top:2px solid #19806f;vertical-align:middle"></i> 龈缘</span><span><i style="display:inline-block;width:12px;border-top:2px solid #256c9e;vertical-align:middle"></i> 附着水平</span><span><i style="display:inline-block;width:5px;height:5px;border-radius:50%;background:#bb2631;vertical-align:middle"></i> ≥6 mm</span></div>${printableClinicalArch('上颌', PERIODONTAL_UPPER_TEETH, entries, {right: '第 1 象限', left: '第 2 象限'})}${printableClinicalArch('下颌', PERIODONTAL_LOWER_TEETH, entries, {right: '第 4 象限', left: '第 3 象限'})}</figure>`;
}
