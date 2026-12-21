import { periodontalToothVisual } from "./periodontal-tooth-visual";

export type PeriodontalSurfaceCode = "P" | "L" | "B" | "D" | "O" | "M";
export type PeriodontalChartType = "periodontal" | "permanent-dentition";
export type PeriodontalChartMode = PeriodontalChartType;
export type PeriodontalSiteCode = "DB" | "B" | "MB" | "DO" | "O" | "MO";
export type PeriodontalToothStatus = "present" | "missing";

export const PERIODONTAL_SHEET_WIDTH_PX = 1100;
export const DEFAULT_PERIODONTAL_CONTENT_WIDTH_MM = 178;

export type RenderPeriodontalChartOptions = {
  contentWidthMm?: number;
};

function normalizedPeriodontalContentWidthMm(contentWidthMm: number) {
  return (
    Number.isFinite(contentWidthMm) && contentWidthMm > 0
      ? contentWidthMm
      : DEFAULT_PERIODONTAL_CONTENT_WIDTH_MM
  );
}

export function periodontalChartScaleForContentWidth(contentWidthMm: number) {
  const normalizedContentWidthMm =
    normalizedPeriodontalContentWidthMm(contentWidthMm);
  return Math.min(
    1,
    (normalizedContentWidthMm * 96) / 25.4 / PERIODONTAL_SHEET_WIDTH_PX,
  );
}

export const PERIODONTAL_UPPER_TEETH = [
  "18",
  "17",
  "16",
  "15",
  "14",
  "13",
  "12",
  "11",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
  "27",
  "28",
] as const;
export const PERIODONTAL_LOWER_TEETH = [
  "48",
  "47",
  "46",
  "45",
  "44",
  "43",
  "42",
  "41",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
] as const;
export const PERIODONTAL_TEETH = [
  ...PERIODONTAL_UPPER_TEETH,
  ...PERIODONTAL_LOWER_TEETH,
] as const;
export type PeriodontalToothCode = (typeof PERIODONTAL_TEETH)[number];

export const PERIODONTAL_SURFACES: ReadonlyArray<{
  code: PeriodontalSurfaceCode;
  label: string;
}> = [
  { code: "P", label: "腭侧" },
  { code: "L", label: "舌侧" },
  { code: "B", label: "颊侧" },
  { code: "D", label: "远中" },
  { code: "O", label: "咬合" },
  { code: "M", label: "近中" },
];

export const PERIODONTAL_FACIAL_SITES = [
  "DB",
  "B",
  "MB",
] as const satisfies readonly PeriodontalSiteCode[];
export const PERIODONTAL_ORAL_SITES = [
  "DO",
  "O",
  "MO",
] as const satisfies readonly PeriodontalSiteCode[];
export const PERIODONTAL_SITE_CODES = [
  ...PERIODONTAL_FACIAL_SITES,
  ...PERIODONTAL_ORAL_SITES,
] as const;

export type PeriodontalPlotView =
  | "upper-facial"
  | "upper-oral"
  | "lower-oral"
  | "lower-facial";

export const PERIODONTAL_CHART_ASSET_BASE = "/assets/periodontal";
export const PERIODONTAL_PLOT_WIDTH = 790;
export const PERIODONTAL_PLOT_HEIGHT = 162;
export const PERIODONTAL_PLOT_DISPLAY_WIDTH = 787;
export const PERIODONTAL_PLOT_DISPLAY_HEIGHT = 162.5;
export const PERIODONTAL_PLOT_SCALE = 6.45;

export const PERIODONTAL_TOOTH_WIDTHS: Record<PeriodontalToothCode, number> = {
  18: 55.5,
  17: 54,
  16: 57,
  15: 44,
  14: 42,
  13: 42,
  12: 43,
  11: 46,
  21: 46,
  22: 43,
  23: 42,
  24: 42,
  25: 44,
  26: 57,
  27: 54,
  28: 55.5,
  48: 63.5,
  47: 61,
  46: 59,
  45: 42,
  44: 40,
  43: 41,
  42: 41,
  41: 38.5,
  31: 38.5,
  32: 41,
  33: 41,
  34: 40,
  35: 42,
  36: 59,
  37: 61,
  38: 63.5,
};

type PeriodontalPlotCoordinates = Partial<
  Record<"DB" | "B" | "MB" | "DO" | "O" | "MO", number>
>;

export const PERIODONTAL_TOOTH_X_COORDINATES: Record<
  PeriodontalToothCode,
  PeriodontalPlotCoordinates
> = {
  11: { DB: 345, B: 361, MB: 377, DO: 344, O: 359.5, MO: 375 },
  12: { MB: 329, B: 317, DB: 305, MO: 329, O: 316, DO: 303 },
  13: { MB: 287, B: 274, DB: 261, MO: 290, O: 276.5, DO: 263 },
  14: { MB: 245, B: 233, DB: 221, MO: 246, O: 233.5, DO: 221 },
  15: { MB: 206, B: 193, DB: 180, MO: 204, O: 191, DO: 178 },
  16: { MB: 168, B: 141, DB: 114, MO: 162, O: 139, DO: 116 },
  17: { MB: 103, B: 83, DB: 63, MO: 100, O: 80.5, DO: 61 },
  18: { MB: 49, B: 30.5, DB: 12, MO: 48, O: 28, DO: 8 },
  21: { DB: 446, B: 430.5, MB: 415, DO: 448, O: 432.5, MO: 417 },
  22: { MB: 463, B: 475, DB: 487, MO: 463, O: 476, DO: 489 },
  23: { MB: 504, B: 518, DB: 532, MO: 502, O: 516, DO: 530 },
  24: { MB: 546, B: 559, DB: 572, MO: 546, O: 558.5, DO: 571 },
  25: { MB: 586, B: 599, DB: 612, MO: 588, O: 601, DO: 614 },
  26: { MB: 624, B: 651, DB: 678, MO: 629, O: 653, DO: 677 },
  27: { MB: 689, B: 708.5, DB: 728, MO: 693, O: 712.5, DO: 732 },
  28: { MB: 743, B: 761.5, DB: 780, MO: 745, O: 764.5, DO: 784 },
  31: { DB: 431, B: 421.5, MB: 412, DO: 432, O: 423.5, MO: 415 },
  32: { MB: 445, B: 455, DB: 465, MO: 450, O: 459, DO: 468 },
  33: { MB: 483, B: 493.5, DB: 504, MO: 484, O: 494, DO: 504 },
  34: { MB: 522, B: 531.5, DB: 541, MO: 521, O: 532.5, DO: 544 },
  35: { MB: 562, B: 571.5, DB: 581, MO: 562, O: 573.5, DO: 585 },
  36: { MB: 604, B: 628.5, DB: 653, MO: 604, O: 626.5, DO: 649 },
  37: { MB: 669, B: 692.5, DB: 716, MO: 664, O: 688, DO: 712 },
  38: { MB: 733, B: 755.5, DB: 778, MO: 729, O: 753.5, DO: 778 },
  41: { DB: 360, B: 369.5, MB: 379, DO: 359, O: 368.5, MO: 378 },
  42: { MB: 346, B: 336.5, DB: 327, MO: 342, O: 333, DO: 324 },
  43: { MB: 309, B: 298, DB: 287, MO: 307, O: 297, DO: 287 },
  44: { MB: 270, B: 260, DB: 250, MO: 270, O: 259, DO: 248 },
  45: { MB: 230, B: 219.5, DB: 209, MO: 230, O: 218, DO: 206 },
  46: { MB: 186, B: 162.5, DB: 139, MO: 186, O: 164, DO: 142 },
  47: { MB: 123, B: 99, DB: 75, MO: 127, O: 103, DO: 79 },
  48: { MB: 59, B: 36, DB: 13, MO: 63, O: 38.5, DO: 14 },
};

export const PERIODONTAL_PLOT_CONFIG: Record<
  PeriodontalPlotView,
  {
    image: string;
    zeroLine: number;
    direction: -1 | 1;
    implantSurface: "b" | "p" | "l";
  }
> = {
  "upper-facial": {
    image: `${PERIODONTAL_CHART_ASSET_BASE}/ok-teeth-01.jpg`,
    zeroLine: 106,
    direction: -1,
    implantSurface: "b",
  },
  "upper-oral": {
    image: `${PERIODONTAL_CHART_ASSET_BASE}/ok-teeth-02.jpg`,
    zeroLine: 53,
    direction: 1,
    implantSurface: "p",
  },
  "lower-oral": {
    image: `${PERIODONTAL_CHART_ASSET_BASE}/uk-teeth-01.jpg`,
    zeroLine: 108,
    direction: -1,
    implantSurface: "l",
  },
  "lower-facial": {
    image: `${PERIODONTAL_CHART_ASSET_BASE}/uk-teeth-02.jpg`,
    zeroLine: 61,
    direction: 1,
    implantSurface: "b",
  },
};

export const PERIODONTAL_IMPLANT_COORDINATES: Record<
  string,
  { x: number; y: number }
> = {
  "18b": { x: 26, y: 57 },
  "18p": { x: 26, y: 105 },
  "17b": { x: 82.7, y: 57 },
  "17p": { x: 82.7, y: 105 },
  "16b": { x: 140.1, y: 57 },
  "16p": { x: 140.4, y: 105 },
  "15b": { x: 191.1, y: 57 },
  "15p": { x: 191.1, y: 105 },
  "14b": { x: 233, y: 57 },
  "14p": { x: 233, y: 105 },
  "13b": { x: 275.3, y: 57 },
  "13p": { x: 275.3, y: 105 },
  "12b": { x: 314.4, y: 57 },
  "12p": { x: 314.5, y: 105.8 },
  "11b": { x: 363.9, y: 57 },
  "11p": { x: 363.9, y: 106 },
  "21b": { x: 424.9, y: 57 },
  "21p": { x: 424.9, y: 106 },
  "22b": { x: 473.6, y: 57 },
  "22p": { x: 473.4, y: 105.8 },
  "23b": { x: 512.7, y: 57 },
  "23p": { x: 512.7, y: 105 },
  "24b": { x: 555, y: 57 },
  "24p": { x: 554.4, y: 105 },
  "25b": { x: 596, y: 57 },
  "25p": { x: 596, y: 105 },
  "26b": { x: 646.8, y: 57 },
  "26p": { x: 646.8, y: 105 },
  "27b": { x: 704.8, y: 57 },
  "27p": { x: 704.8, y: 105 },
  "28b": { x: 762, y: 57 },
  "28p": { x: 761.8, y: 105 },
  "48b": { x: 36, y: 112 },
  "48l": { x: 38.4, y: 54 },
  "47b": { x: 98.9, y: 112 },
  "47l": { x: 103.4, y: 54 },
  "46b": { x: 162.5, y: 112 },
  "46l": { x: 165.4, y: 54 },
  "45b": { x: 217.4, y: 112 },
  "45l": { x: 217.5, y: 54 },
  "44b": { x: 257, y: 112 },
  "44l": { x: 258.9, y: 54 },
  "43b": { x: 294.9, y: 112 },
  "43l": { x: 296.6, y: 54 },
  "42b": { x: 333, y: 112 },
  "42l": { x: 331.9, y: 54 },
  "41b": { x: 373.2, y: 112 },
  "41l": { x: 371.9, y: 54 },
  "31b": { x: 415, y: 112 },
  "31l": { x: 415.9, y: 54 },
  "32b": { x: 454.5, y: 112 },
  "32l": { x: 455, y: 54 },
  "33b": { x: 492, y: 112 },
  "33l": { x: 491, y: 54 },
  "34b": { x: 530, y: 112 },
  "34l": { x: 529, y: 54 },
  "35b": { x: 570.9, y: 112 },
  "35l": { x: 570.9, y: 54 },
  "36b": { x: 625, y: 112 },
  "36l": { x: 623, y: 54 },
  "37b": { x: 689.4, y: 112 },
  "37l": { x: 684.9, y: 54 },
  "38b": { x: 759.9, y: 112 },
  "38l": { x: 757.5, y: 54 },
};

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

export type PeriodontalToothInput = Partial<
  Omit<PeriodontalToothEntry, "tooth" | "furcation" | "sites">
> & {
  furcation?: Partial<PeriodontalFurcation>;
  sites?: Partial<
    Record<PeriodontalSiteCode, Partial<PeriodontalSiteMeasurement>>
  >;
};

export type PeriodontalChartPayload = {
  schemaVersion: 1;
  type: "periodontal-chart";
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

const SURFACE_CODES = new Set<PeriodontalSurfaceCode>(
  PERIODONTAL_SURFACES.map((item) => item.code),
);

function normalizedChartType(value: unknown): PeriodontalChartType {
  return value === "permanent-dentition"
    ? "permanent-dentition"
    : "periodontal";
}

function normalizedSurfaces(value: unknown) {
  if (!Array.isArray(value)) return [];
  return PERIODONTAL_SURFACES.map((item) => item.code).filter(
    (code) => value.includes(code) && SURFACE_CODES.has(code),
  );
}

function normalizedInteger(value: unknown, minimum: number, maximum: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(minimum, Math.min(maximum, Math.round(parsed)));
}

function normalizedBoolean(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function normalizedNote(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 160) : "";
}

export function createEmptyPeriodontalSites(): Record<
  PeriodontalSiteCode,
  PeriodontalSiteMeasurement
> {
  return Object.fromEntries(
    PERIODONTAL_SITE_CODES.map((code) => [
      code,
      {
        gingivalMargin: 0,
        probingDepth: 0,
        bleeding: false,
        plaque: false,
      },
    ]),
  ) as Record<PeriodontalSiteCode, PeriodontalSiteMeasurement>;
}

function normalizedSiteMeasurement(value: unknown): PeriodontalSiteMeasurement {
  const record =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  return {
    gingivalMargin: normalizedInteger(
      record.gingivalMargin ?? record.gm,
      -20,
      20,
    ),
    probingDepth: normalizedInteger(record.probingDepth ?? record.pd, 0, 20),
    bleeding: normalizedBoolean(record.bleeding ?? record.bop),
    plaque: normalizedBoolean(record.plaque ?? record.pi),
  };
}

function normalizedToothEntry(
  tooth: PeriodontalToothCode,
  value: unknown,
  fallbackSelected = false,
  fallbackSurfaces: readonly PeriodontalSurfaceCode[] = [],
): PeriodontalToothEntry {
  const record =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const furcationRecord =
    record.furcation && typeof record.furcation === "object"
      ? (record.furcation as Record<string, unknown>)
      : {};
  const siteRecord =
    record.sites && typeof record.sites === "object"
      ? (record.sites as Record<string, unknown>)
      : {};
  const sites = createEmptyPeriodontalSites();
  for (const code of PERIODONTAL_SITE_CODES)
    sites[code] = normalizedSiteMeasurement(siteRecord[code]);
  const status =
    record.status === "missing" || record.present === false
      ? "missing"
      : "present";
  return {
    tooth,
    selected:
      typeof record.selected === "boolean" ? record.selected : fallbackSelected,
    surfaces: normalizedSurfaces(record.surfaces ?? fallbackSurfaces),
    status,
    implant: status === "present" && normalizedBoolean(record.implant),
    mobility: normalizedInteger(record.mobility, 0, 3),
    furcation: {
      facial: normalizedInteger(
        furcationRecord.facial ?? furcationRecord.buccal,
        0,
        3,
      ),
      oral: normalizedInteger(
        furcationRecord.oral ??
          furcationRecord.palatal ??
          furcationRecord.lingual,
        0,
        3,
      ),
    },
    note: normalizedNote(record.note),
    sites,
  };
}

export function createPeriodontalChartPayload(
  selections: Partial<
    Record<PeriodontalToothCode, readonly PeriodontalSurfaceCode[]>
  > = {},
  selectedTeeth: readonly PeriodontalToothCode[] = [],
  chartType: PeriodontalChartType = "periodontal",
  clinicalTeeth: Partial<
    Record<PeriodontalToothCode, PeriodontalToothInput>
  > = {},
): PeriodontalChartPayload {
  const selected = new Set(selectedTeeth);
  return {
    schemaVersion: 1,
    type: "periodontal-chart",
    chartType: normalizedChartType(chartType),
    teeth: PERIODONTAL_TEETH.map((tooth) =>
      normalizedToothEntry(
        tooth,
        clinicalTeeth[tooth],
        selected.has(tooth),
        normalizedSurfaces(selections[tooth]),
      ),
    ),
  };
}

export function createEmptyPeriodontalChartPayload(
  chartType: PeriodontalChartType = "periodontal",
) {
  return createPeriodontalChartPayload({}, [], chartType);
}

export function clonePeriodontalChartPayload(payload: PeriodontalChartPayload) {
  const selections: Partial<
    Record<PeriodontalToothCode, PeriodontalSurfaceCode[]>
  > = {};
  const selectedTeeth: PeriodontalToothCode[] = [];
  const clinicalTeeth: Partial<
    Record<PeriodontalToothCode, PeriodontalToothInput>
  > = {};
  for (const entry of payload.teeth) {
    selections[entry.tooth] = [...entry.surfaces];
    if (entry.selected) selectedTeeth.push(entry.tooth);
    clinicalTeeth[entry.tooth] = {
      status: entry.status,
      implant: entry.implant,
      mobility: entry.mobility,
      furcation: { ...entry.furcation },
      note: entry.note,
      sites: Object.fromEntries(
        PERIODONTAL_SITE_CODES.map((code) => [code, { ...entry.sites[code] }]),
      ),
    };
  }
  return createPeriodontalChartPayload(
    selections,
    selectedTeeth,
    normalizedChartType(payload.chartType),
    clinicalTeeth,
  );
}

export function encodePeriodontalChartPayload(
  payload: PeriodontalChartPayload,
) {
  const json = JSON.stringify(payload);
  try {
    return encodeURIComponent(json);
  } catch {
    return encodeURIComponent(json.replace(/[\uD800-\uDFFF]/g, "\uFFFD"));
  }
}

export function decodePeriodontalChartPayload(
  encoded: string,
): PeriodontalChartPayload {
  let source: unknown;
  try {
    source = JSON.parse(decodeURIComponent(encoded));
  } catch {
    source = undefined;
  }
  const record =
    source && typeof source === "object"
      ? (source as Record<string, unknown>)
      : {};
  const chartType = normalizedChartType(
    record.chartType ?? record.mode ?? record.type,
  );
  const entries = Array.isArray(record.teeth) ? record.teeth : [];
  const selections: Partial<
    Record<PeriodontalToothCode, readonly PeriodontalSurfaceCode[]>
  > = {};
  const selectedTeeth: PeriodontalToothCode[] = [];
  const clinicalTeeth: Partial<
    Record<PeriodontalToothCode, PeriodontalToothInput>
  > = {};
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const tooth = String(item.tooth || "") as PeriodontalToothCode;
    if (!PERIODONTAL_TEETH.includes(tooth)) continue;
    const surfaces = normalizedSurfaces(item.surfaces);
    selections[tooth] = surfaces;
    if (
      item.selected === true ||
      (typeof item.selected !== "boolean" && surfaces.length > 0)
    )
      selectedTeeth.push(tooth);
    clinicalTeeth[tooth] = item as PeriodontalToothInput;
  }
  return createPeriodontalChartPayload(
    selections,
    selectedTeeth,
    chartType,
    clinicalTeeth,
  );
}

export function periodontalAttachmentLevel(site: PeriodontalSiteMeasurement) {
  return site.probingDepth - site.gingivalMargin;
}

function roundedMetric(value: number) {
  return Math.round(value * 10) / 10;
}

export function periodontalChartSummary(
  payload: PeriodontalChartPayload,
): PeriodontalChartSummary {
  const presentTeeth = payload.teeth.filter(
    (entry) => entry.status === "present",
  );
  const sites = presentTeeth.flatMap((entry) =>
    PERIODONTAL_SITE_CODES.map((code) => entry.sites[code]),
  );
  const siteCount = sites.length;
  const probingTotal = sites.reduce(
    (total, site) => total + site.probingDepth,
    0,
  );
  const attachmentTotal = sites.reduce(
    (total, site) => total + periodontalAttachmentLevel(site),
    0,
  );
  const bleedingCount = sites.filter((site) => site.bleeding).length;
  const plaqueCount = sites.filter((site) => site.plaque).length;
  return {
    toothCount: presentTeeth.length,
    siteCount,
    averageProbingDepth: siteCount
      ? roundedMetric(probingTotal / siteCount)
      : 0,
    averageAttachmentLevel: siteCount
      ? roundedMetric(attachmentTotal / siteCount)
      : 0,
    bleedingPercentage: siteCount
      ? roundedMetric((bleedingCount * 100) / siteCount)
      : 0,
    plaquePercentage: siteCount
      ? roundedMetric((plaqueCount * 100) / siteCount)
      : 0,
    deepestPocket: sites.reduce(
      (maximum, site) => Math.max(maximum, site.probingDepth),
      0,
    ),
    pocketSiteCount: sites.filter((site) => site.probingDepth >= 4).length,
  };
}

export function periodontalSiteShortLabel(
  tooth: PeriodontalToothCode,
  site: PeriodontalSiteCode,
) {
  const upper = tooth[0] === "1" || tooth[0] === "2";
  if (site === "DO") return upper ? "DP" : "DL";
  if (site === "O") return upper ? "P" : "L";
  if (site === "MO") return upper ? "MP" : "ML";
  return site;
}

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] || character,
  );
}

function clinicalToothHeader(entry: PeriodontalToothEntry) {
  const visual = periodontalToothVisual(entry.tooth);
  const transform = visual.isUpper
    ? ' transform="translate(40 64) rotate(180)"'
    : "";
  const missing = entry.status === "missing";
  const fill = entry.implant ? "#dcecff" : "#ffffff";
  const stroke = missing ? "#a0aab0" : entry.implant ? "#2f6da3" : "#61727c";
  const details = visual.detailPaths
    .map(
      (path) =>
        `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="1"/>`,
    )
    .join("");
  return `<div data-tooth="${entry.tooth}" data-tooth-kind="${visual.kind}" data-tooth-status="${entry.status}" style="position:relative;text-align:center;opacity:${missing ? ".38" : "1"}">
    <svg aria-hidden="true" viewBox="0 0 40 64" width="26" height="38" style="display:block;margin:0 auto;overflow:visible"><g${transform}><path d="${visual.bodyPath}" fill="${fill}" stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round"/>${details}</g></svg>
    <strong style="display:block;font-size:7px;line-height:8px">${entry.tooth}</strong>
    ${missing ? '<b style="position:absolute;inset:12px 0 auto;color:#9f2e35;font-size:15px;line-height:1">×</b>' : ""}
  </div>`;
}

function clinicalCell(
  values: readonly (number | string)[],
  options: { alert?: readonly boolean[]; title?: string } = {},
) {
  return `<span${options.title ? ` title="${escapeHtml(options.title)}"` : ""} style="display:grid;grid-template-columns:repeat(${values.length},minmax(0,1fr));align-items:center;min-height:12px">${values.map((value, index) => `<b style="display:block;color:${options.alert?.[index] ? "#b4232d" : "#334650"};font-size:6px;font-weight:${options.alert?.[index] ? "800" : "600"};line-height:10px;text-align:center">${value}</b>`).join("")}</span>`;
}

function markerCell(values: readonly boolean[], color: string) {
  return `<span style="display:grid;grid-template-columns:repeat(${values.length},minmax(0,1fr));align-items:center;min-height:12px">${values.map((value) => `<i style="display:block;width:4px;height:4px;margin:auto;border:1px solid ${value ? color : "#c3ccd1"};border-radius:50%;background:${value ? color : "transparent"}"></i>`).join("")}</span>`;
}

function clinicalMetricRow(
  label: string,
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, PeriodontalToothEntry>,
  render: (entry: PeriodontalToothEntry) => string,
  band = false,
) {
  const background = band ? "#f4f8fa" : "#ffffff";
  return `<tr style="background:${background}"><th scope="row" style="width:62px;padding:2px 4px;border:1px solid #dbe2e6;color:#536873;font-size:6px;font-weight:700;text-align:left;white-space:nowrap">${label}</th>${teeth.map((tooth) => `<td style="padding:1px;border:1px solid #dbe2e6">${render(entries.get(tooth)!)}</td>`).join("")}</tr>`;
}

function clinicalPlot(
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, PeriodontalToothEntry>,
) {
  const width = 768;
  const height = 92;
  const baseline = 24;
  const scale = 3;
  const toothWidth = width / teeth.length;
  const clampY = (value: number) => Math.max(5, Math.min(height - 5, value));
  const paths = (kind: "gingival" | "attachment") => {
    const segments: string[] = [];
    let points: string[] = [];
    const flush = () => {
      if (points.length > 1)
        segments.push(
          `<polyline points="${points.join(" ")}" fill="none" stroke="${kind === "gingival" ? "#19806f" : "#256c9e"}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
        );
      points = [];
    };
    teeth.forEach((tooth, toothIndex) => {
      const entry = entries.get(tooth)!;
      if (entry.status === "missing") {
        flush();
        return;
      }
      PERIODONTAL_SITE_CODES.forEach((siteCode, siteIndex) => {
        const site = entry.sites[siteCode];
        const x =
          toothIndex * toothWidth +
          ((siteIndex + 0.5) * toothWidth) / PERIODONTAL_SITE_CODES.length;
        const value =
          kind === "gingival"
            ? site.gingivalMargin
            : periodontalAttachmentLevel(site);
        const y =
          kind === "gingival"
            ? baseline - value * scale
            : baseline + value * scale;
        points.push(`${x.toFixed(1)},${clampY(y).toFixed(1)}`);
      });
    });
    flush();
    return segments.join("");
  };
  const alerts = teeth
    .flatMap((tooth, toothIndex) => {
      const entry = entries.get(tooth)!;
      if (entry.status === "missing") return [];
      return PERIODONTAL_SITE_CODES.flatMap((siteCode, siteIndex) => {
        const site = entry.sites[siteCode];
        if (site.probingDepth < 4) return [];
        const x =
          toothIndex * toothWidth +
          ((siteIndex + 0.5) * toothWidth) / PERIODONTAL_SITE_CODES.length;
        const y = clampY(baseline + periodontalAttachmentLevel(site) * scale);
        return [
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${site.probingDepth >= 6 ? "2.2" : "1.7"}" fill="${site.probingDepth >= 6 ? "#bb2631" : "#d87816"}"/>`,
        ];
      });
    })
    .join("");
  const missingBands = teeth
    .map((tooth, index) =>
      entries.get(tooth)!.status === "missing"
        ? `<rect x="${(index * toothWidth).toFixed(1)}" y="0" width="${toothWidth.toFixed(1)}" height="${height}" fill="#eef1f3"/>`
        : "",
    )
    .join("");
  const guides = [0, 4, 8, 12, 16, 20]
    .map((value) => {
      const y = clampY(baseline + value * scale);
      return `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${value === 0 ? "#84939b" : "#e3e8eb"}" stroke-width="${value === 0 ? "1.1" : ".7"}"/>`;
    })
    .join("");
  return `<svg data-periodontal-plot="true" viewBox="0 0 ${width} ${height}" width="100%" height="92" preserveAspectRatio="none" style="display:block;background:#fff">${missingBands}${guides}${paths("gingival")}${paths("attachment")}${alerts}</svg>`;
}

function printableClinicalArch(
  label: string,
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, PeriodontalToothEntry>,
  quadrants: { right: string; left: string },
) {
  const facial = PERIODONTAL_FACIAL_SITES;
  const oral = PERIODONTAL_ORAL_SITES;
  const numbers = (
    entry: PeriodontalToothEntry,
    sites: readonly PeriodontalSiteCode[],
    field: "gingivalMargin" | "probingDepth",
  ) =>
    clinicalCell(
      sites.map((site) => entry.sites[site][field]),
      {
        alert: sites.map(
          (site) =>
            field === "probingDepth" && entry.sites[site].probingDepth >= 4,
        ),
        title: sites
          .map((site) => periodontalSiteShortLabel(entry.tooth, site))
          .join(" / "),
      },
    );
  const attachment = (
    entry: PeriodontalToothEntry,
    sites: readonly PeriodontalSiteCode[],
  ) =>
    clinicalCell(
      sites.map((site) => periodontalAttachmentLevel(entry.sites[site])),
      {
        alert: sites.map(
          (site) => periodontalAttachmentLevel(entry.sites[site]) >= 4,
        ),
      },
    );
  const tableRows = [
    clinicalMetricRow(
      "状态",
      teeth,
      entries,
      (entry) =>
        clinicalCell([
          entry.status === "missing" ? "缺" : entry.implant ? "种" : "牙",
          `M${entry.mobility}`,
          `F${Math.max(entry.furcation.facial, entry.furcation.oral)}`,
        ]),
      true,
    ),
    clinicalMetricRow("龈缘 · 颊", teeth, entries, (entry) =>
      numbers(entry, facial, "gingivalMargin"),
    ),
    clinicalMetricRow(
      "探诊深度 · 颊",
      teeth,
      entries,
      (entry) => numbers(entry, facial, "probingDepth"),
      true,
    ),
    clinicalMetricRow("附着水平 · 颊", teeth, entries, (entry) =>
      attachment(entry, facial),
    ),
    clinicalMetricRow(
      "探诊出血 · 颊",
      teeth,
      entries,
      (entry) =>
        markerCell(
          facial.map((site) => entry.sites[site].bleeding),
          "#c8323e",
        ),
      true,
    ),
    clinicalMetricRow("菌斑 · 颊", teeth, entries, (entry) =>
      markerCell(
        facial.map((site) => entry.sites[site].plaque),
        "#273941",
      ),
    ),
    clinicalMetricRow(
      `龈缘 · ${label === "上颌" ? "腭" : "舌"}`,
      teeth,
      entries,
      (entry) => numbers(entry, oral, "gingivalMargin"),
      true,
    ),
    clinicalMetricRow(
      `探诊深度 · ${label === "上颌" ? "腭" : "舌"}`,
      teeth,
      entries,
      (entry) => numbers(entry, oral, "probingDepth"),
    ),
    clinicalMetricRow(
      `附着水平 · ${label === "上颌" ? "腭" : "舌"}`,
      teeth,
      entries,
      (entry) => attachment(entry, oral),
      true,
    ),
    clinicalMetricRow(
      `探诊出血 · ${label === "上颌" ? "腭" : "舌"}`,
      teeth,
      entries,
      (entry) =>
        markerCell(
          oral.map((site) => entry.sites[site].bleeding),
          "#c8323e",
        ),
    ),
    clinicalMetricRow(
      `菌斑 · ${label === "上颌" ? "腭" : "舌"}`,
      teeth,
      entries,
      (entry) =>
        markerCell(
          oral.map((site) => entry.sites[site].plaque),
          "#273941",
        ),
      true,
    ),
    clinicalMetricRow(
      "备注",
      teeth,
      entries,
      (entry) =>
        `<span title="${escapeHtml(entry.note)}" style="display:block;min-height:10px;overflow:hidden;color:#657781;font-size:6px;line-height:10px;text-align:center;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(entry.note) || "&nbsp;"}</span>`,
    ),
  ].join("");
  return `<section aria-label="${label}" style="margin:0 0 8px;break-inside:avoid">
    <div style="display:flex;align-items:center;justify-content:space-between;margin:0 0 2px;color:#52636e;font-size:7px;line-height:10px"><strong style="color:#273b47;font-size:9px">${label}</strong><span>患者右侧 · ${quadrants.right}｜中线｜${quadrants.left} · 患者左侧</span></div>
    <div style="margin:0 0 2px;border:1px solid #dbe2e6">${clinicalPlot(teeth, entries)}</div>
    <table data-periodontal-arch="${label}" style="width:100%;border-collapse:collapse;table-layout:fixed;font-family:inherit"><thead><tr><th style="width:62px;padding:2px;border:1px solid #dbe2e6;background:#edf3f6;color:#536873;font-size:6px;text-align:left">牙位</th>${teeth.map((tooth) => `<th style="padding:1px;border:1px solid #dbe2e6;background:#edf3f6">${clinicalToothHeader(entries.get(tooth)!)}</th>`).join("")}</tr></thead><tbody>${tableRows}</tbody></table>
  </section>`;
}

type PeriodontalSheetSide = "facial" | "oral";
type PeriodontalSheetRow = {
  key: string;
  label: string;
  kind:
    | "tooth"
    | "mobility"
    | "implant"
    | "furcation"
    | "marker"
    | "number"
    | "attachment"
    | "note";
  side?: PeriodontalSheetSide;
  field?: "gingivalMargin" | "probingDepth" | "bleeding" | "plaque";
};

const PERIODONTAL_UPPER_TOP_ROWS: readonly PeriodontalSheetRow[] = [
  { key: "tooth", label: "", kind: "tooth" },
  { key: "mobility", label: "松动度", kind: "mobility" },
  { key: "implant", label: "种植体", kind: "implant" },
  {
    key: "furcation-facial",
    label: "根分叉",
    kind: "furcation",
    side: "facial",
  },
  {
    key: "bop-facial",
    label: "探诊出血",
    kind: "marker",
    side: "facial",
    field: "bleeding",
  },
  {
    key: "plaque-facial",
    label: "菌斑",
    kind: "marker",
    side: "facial",
    field: "plaque",
  },
  {
    key: "gm-facial",
    label: "龈缘",
    kind: "number",
    side: "facial",
    field: "gingivalMargin",
  },
  {
    key: "pd-facial",
    label: "探诊深度",
    kind: "number",
    side: "facial",
    field: "probingDepth",
  },
  { key: "al-facial", label: "附着水平", kind: "attachment", side: "facial" },
];

const PERIODONTAL_UPPER_BOTTOM_ROWS: readonly PeriodontalSheetRow[] = [
  {
    key: "gm-oral",
    label: "龈缘",
    kind: "number",
    side: "oral",
    field: "gingivalMargin",
  },
  {
    key: "pd-oral",
    label: "探诊深度",
    kind: "number",
    side: "oral",
    field: "probingDepth",
  },
  { key: "al-oral", label: "附着水平", kind: "attachment", side: "oral" },
  {
    key: "plaque-oral",
    label: "菌斑",
    kind: "marker",
    side: "oral",
    field: "plaque",
  },
  {
    key: "bop-oral",
    label: "探诊出血",
    kind: "marker",
    side: "oral",
    field: "bleeding",
  },
  { key: "furcation-oral", label: "根分叉", kind: "furcation", side: "oral" },
  { key: "note", label: "备注", kind: "note" },
];

const PERIODONTAL_LOWER_TOP_ROWS: readonly PeriodontalSheetRow[] = [
  { key: "note", label: "备注", kind: "note" },
  { key: "furcation-oral", label: "根分叉", kind: "furcation", side: "oral" },
  {
    key: "bop-oral",
    label: "探诊出血",
    kind: "marker",
    side: "oral",
    field: "bleeding",
  },
  {
    key: "plaque-oral",
    label: "菌斑",
    kind: "marker",
    side: "oral",
    field: "plaque",
  },
  {
    key: "gm-oral",
    label: "龈缘",
    kind: "number",
    side: "oral",
    field: "gingivalMargin",
  },
  {
    key: "pd-oral",
    label: "探诊深度",
    kind: "number",
    side: "oral",
    field: "probingDepth",
  },
  { key: "al-oral", label: "附着水平", kind: "attachment", side: "oral" },
];

const PERIODONTAL_LOWER_BOTTOM_ROWS: readonly PeriodontalSheetRow[] = [
  {
    key: "gm-facial",
    label: "龈缘",
    kind: "number",
    side: "facial",
    field: "gingivalMargin",
  },
  {
    key: "pd-facial",
    label: "探诊深度",
    kind: "number",
    side: "facial",
    field: "probingDepth",
  },
  { key: "al-facial", label: "附着水平", kind: "attachment", side: "facial" },
  {
    key: "plaque-facial",
    label: "菌斑",
    kind: "marker",
    side: "facial",
    field: "plaque",
  },
  {
    key: "bop-facial",
    label: "探诊出血",
    kind: "marker",
    side: "facial",
    field: "bleeding",
  },
  {
    key: "furcation-facial",
    label: "根分叉",
    kind: "furcation",
    side: "facial",
  },
  { key: "implant", label: "种植体", kind: "implant" },
  { key: "mobility", label: "松动度", kind: "mobility" },
  { key: "tooth", label: "", kind: "tooth" },
];

function periodontalSheetSites(
  tooth: PeriodontalToothCode,
  side: PeriodontalSheetSide,
): readonly PeriodontalSiteCode[] {
  const patientRight = tooth[0] === "1" || tooth[0] === "4";
  if (side === "facial")
    return patientRight ? ["DB", "B", "MB"] : ["MB", "B", "DB"];
  return patientRight ? ["DO", "O", "MO"] : ["MO", "O", "DO"];
}

function periodontalFurcationEligible(tooth: PeriodontalToothCode) {
  const position = Number(tooth[1]);
  const upper = tooth[0] === "1" || tooth[0] === "2";
  return position >= 6 || (upper && position === 4);
}

function periodontalSheetCell(
  row: PeriodontalSheetRow,
  entry: PeriodontalToothEntry,
) {
  const hidden =
    entry.status === "missing" && row.kind !== "tooth"
      ? "visibility:hidden;"
      : "";
  const cellStyle = `display:flex;height:20px;box-sizing:border-box;align-items:center;justify-content:center;overflow:hidden;padding:2.4px;border:.9px solid #101010;background:#fff;${hidden}`;
  let content = "";
  if (row.kind === "tooth") {
    content = `<div data-tooth="${entry.tooth}" data-tooth-status="${entry.status}" style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;background:#ececec;font-family:'Arial Narrow',Arial,sans-serif;font-size:14px;font-weight:700;opacity:${entry.status === "missing" ? ".45" : "1"}">${entry.tooth}</div>`;
  } else if (row.kind === "mobility") {
    content = `<span style="font-family:'Arial Narrow',Arial,sans-serif;font-size:14px">${entry.mobility}</span>`;
  } else if (row.kind === "implant") {
    content = `<span style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;background:#ececec"><i style="display:block;width:20px;height:100%;border-radius:2px;background:${entry.implant ? "#101010" : "transparent"}"></i></span>`;
  } else if (
    row.kind === "furcation" &&
    row.side &&
    periodontalFurcationEligible(entry.tooth) &&
    !entry.implant
  ) {
    const grade = entry.furcation[row.side === "facial" ? "facial" : "oral"];
    const gradeStyle =
      grade === 1
        ? "border:2px solid #101010;"
        : grade === 2
          ? "border:2px solid #101010;background:linear-gradient(90deg,#101010 50%,transparent 50%);"
          : grade === 3
            ? "background:#101010;"
            : "";
    content = `<span style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;background:#ececec"><i style="display:block;width:10px;height:10px;box-sizing:border-box;border-radius:50%;${gradeStyle}"></i></span>`;
  } else if (
    row.kind === "marker" &&
    row.side &&
    (row.field === "bleeding" || row.field === "plaque")
  ) {
    const color = row.field === "bleeding" ? "#f66" : "#09f";
    content = `<span style="display:grid;width:100%;height:18px;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px">${periodontalSheetSites(
      entry.tooth,
      row.side,
    )
      .map(
        (site) =>
          `<i style="display:flex;height:18px;align-items:center;justify-content:center;background:#ececec"><b style="display:${entry.sites[site][row.field as "bleeding" | "plaque"] ? "block" : "none"};width:80%;height:100%;border-radius:20% / 150%;background:${color}"></b></i>`,
      )
      .join("")}</span>`;
  } else if (
    row.kind === "number" &&
    row.side &&
    (row.field === "gingivalMargin" || row.field === "probingDepth")
  ) {
    content = `<span style="display:grid;width:100%;height:18px;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px">${periodontalSheetSites(
      entry.tooth,
      row.side,
    )
      .map((site) => {
        const value =
          entry.sites[site][row.field as "gingivalMargin" | "probingDepth"];
        return `<b style="display:flex;height:18px;align-items:center;justify-content:center;color:${row.field === "probingDepth" && value >= 5 ? "#f00" : "#101010"};font-family:'Arial Narrow',Arial,sans-serif;font-size:14px;font-weight:400">${value}</b>`;
      })
      .join("")}</span>`;
  } else if (row.kind === "attachment" && row.side) {
    content = `<span style="display:grid;width:100%;height:18px;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px">${periodontalSheetSites(
      entry.tooth,
      row.side,
    )
      .map((site) => {
        const value = periodontalAttachmentLevel(entry.sites[site]);
        return `<b style="display:flex;height:18px;align-items:center;justify-content:center;background:#f1f1f1;color:${value >= 5 ? "#f00" : "#101010"};font-family:'Arial Narrow',Arial,sans-serif;font-size:14px;font-weight:400">${value}</b>`;
      })
      .join("")}</span>`;
  } else if (row.kind === "note") {
    content = `<span title="${escapeHtml(entry.note)}" style="display:block;width:100%;overflow:hidden;font-family:'Arial Narrow',Arial,sans-serif;font-size:11px;line-height:18px;text-align:center;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(entry.note) || "&nbsp;"}</span>`;
  }
  return `<div style="${cellStyle}">${content}</div>`;
}

function periodontalSheetRow(
  row: PeriodontalSheetRow,
  order: string,
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, PeriodontalToothEntry>,
  gap: number,
) {
  const lowerJaw = order.startsWith("lower");
  const labelPadding = lowerJaw ? 31 : 32;
  const labelGap = lowerJaw ? 8 : 5;
  const quadrants = [teeth.slice(0, 8), teeth.slice(8)];
  const quadrantHtml = quadrants
    .map(
      (quadrant) =>
        `<div style="display:grid;grid-template-columns:${quadrant.map((tooth) => `${PERIODONTAL_TOOTH_WIDTHS[tooth]}px`).join(" ")}">${quadrant.map((tooth) => periodontalSheetCell(row, entries.get(tooth)!)).join("")}</div>`,
    )
    .join("");
  return `<div data-row-order="${order}" style="display:grid;min-height:20px;grid-template-columns:130px max-content;justify-content:start;padding-left:${labelPadding}px;column-gap:${labelGap}px"><div style="display:flex;height:20px;box-sizing:border-box;align-items:center;justify-content:flex-end;padding:2.4px 5px 2.4px 0;color:#101010;font-family:'Arial Narrow',Arial,sans-serif;font-size:14px;line-height:1;text-align:right;transform:scaleX(.85);transform-origin:right center">${row.label}</div><div style="display:flex;align-items:stretch;gap:${gap}px">${quadrantHtml}</div></div>`;
}

function periodontalPlotHtml(
  view: PeriodontalPlotView,
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, PeriodontalToothEntry>,
) {
  const config = PERIODONTAL_PLOT_CONFIG[view];
  const oral = view === "upper-oral" || view === "lower-oral";
  const pointSets = teeth.flatMap((tooth) => {
    const entry = entries.get(tooth)!;
    if (entry.status === "missing") return [];
    const sites = periodontalSheetSites(tooth, oral ? "oral" : "facial");
    const values = sites.map((site) => {
      const measurement = entry.sites[site];
      const x = PERIODONTAL_TOOTH_X_COORDINATES[tooth][site] || 0;
      const gingivalY =
        config.zeroLine -
        config.direction * measurement.gingivalMargin * PERIODONTAL_PLOT_SCALE;
      return {
        gingival: { x, y: gingivalY },
        pocket: {
          x,
          y:
            gingivalY +
            config.direction *
              measurement.probingDepth *
              PERIODONTAL_PLOT_SCALE,
        },
      };
    });
    return [
      {
        tooth,
        gingival: values.map((value) => value.gingival),
        pocket: values.map((value) => value.pocket),
      },
    ];
  });
  const pointString = (points: readonly { x: number; y: number }[]) =>
    points.map((point) => `${point.x},${point.y}`).join(" ");
  const shapes = pointSets
    .map((shape) => {
      const polygon = [...shape.gingival, ...shape.pocket.slice().reverse()];
      return `<polygon data-tooth="${shape.tooth}" points="${pointString(polygon)}" fill="#000080" fill-opacity=".5" stroke="none"></polygon><polyline data-tooth="${shape.tooth}" points="${pointString(shape.pocket)}" fill="none" stroke="#0000ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline><polyline data-tooth="${shape.tooth}" points="${pointString(shape.gingival)}" fill="none" stroke="#ff0000" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline>`;
    })
    .join("");
  const bridges = teeth
    .slice(0, -1)
    .flatMap((tooth, index) => {
      const nextTooth = teeth[index + 1];
      if (
        (tooth === "11" && nextTooth === "21") ||
        (tooth === "41" && nextTooth === "31")
      )
        return [];
      const current = pointSets.find((shape) => shape.tooth === tooth);
      const next = pointSets.find((shape) => shape.tooth === nextTooth);
      if (!current || !next) return [];
      const gingival = [current.gingival[2], next.gingival[0]];
      const pocket = [current.pocket[2], next.pocket[0]];
      const polygon = [...gingival, ...pocket.slice().reverse()];
      return [
        `<polygon points="${pointString(polygon)}" fill="#000080" fill-opacity=".5" stroke="none"></polygon><polyline points="${pointString(pocket)}" fill="none" stroke="#0000ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline><polyline points="${pointString(gingival)}" fill="none" stroke="#ff0000" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline>`,
      ];
    })
    .join("");
  const guides = Array.from({ length: 17 }, (_, index) => {
    const y =
      config.zeroLine + index * PERIODONTAL_PLOT_SCALE * config.direction;
    return `<line x1="0" y1="${y}" x2="${PERIODONTAL_PLOT_WIDTH}" y2="${y}" stroke="#101010" stroke-width="1.25"></line>`;
  }).join("");
  const missing = teeth
    .map((tooth) => {
      const entry = entries.get(tooth)!;
      if (entry.status !== "missing") return "";
      const coords = Object.values(
        PERIODONTAL_TOOTH_X_COORDINATES[tooth],
      ).filter((value): value is number => typeof value === "number");
      const center =
        coords.reduce((total, value) => total + value, 0) / coords.length;
      const width = PERIODONTAL_TOOTH_WIDTHS[tooth];
      const x = center - width / 2;
      return `<g data-missing-tooth="${tooth}"><rect x="${x}" y="0" width="${width}" height="${PERIODONTAL_PLOT_HEIGHT}" fill="#fff" fill-opacity=".82"></rect><line x1="${x}" y1="0" x2="${x + width}" y2="${PERIODONTAL_PLOT_HEIGHT}" stroke="#101010" stroke-width="1.5" stroke-linecap="round"></line></g>`;
    })
    .join("");
  const implants = teeth
    .map((tooth) => {
      const entry = entries.get(tooth)!;
      if (!entry.implant || entry.status === "missing") return "";
      const key = `${tooth}${config.implantSurface}`;
      const coordinate = PERIODONTAL_IMPLANT_COORDINATES[key];
      if (!coordinate) return "";
      return `<img src="${PERIODONTAL_CHART_ASSET_BASE}/implants/${key}.png" alt="" style="position:absolute;left:${coordinate.x}px;top:${coordinate.y}px;transform:translate(-50%,-50%)">`;
    })
    .join("");
  return `<div data-periodontal-plot="${view}" style="position:relative;width:${PERIODONTAL_PLOT_DISPLAY_WIDTH}px;height:${PERIODONTAL_PLOT_DISPLAY_HEIGHT}px;overflow:hidden;flex:none;background:#fff"><img src="${config.image}" alt="" style="position:absolute;z-index:1;top:0;left:-9px;width:102.5%;height:102.5%;object-fit:contain"><div aria-hidden="true" style="position:absolute;z-index:3;top:50%;left:0;width:100%;aspect-ratio:790 / 162;transform:translateY(-50%);pointer-events:none">${implants}</div><svg width="100%" height="100%" viewBox="0 0 ${PERIODONTAL_PLOT_WIDTH} ${PERIODONTAL_PLOT_HEIGHT}" style="position:absolute;z-index:5;inset:0;display:block">${guides}${bridges}${shapes}${missing}</svg></div>`;
}

function periodontalPlotRow(
  jaw: "upper" | "lower",
  teeth: readonly PeriodontalToothCode[],
  entries: Map<PeriodontalToothCode, PeriodontalToothEntry>,
) {
  const views: readonly PeriodontalPlotView[] =
    jaw === "upper"
      ? ["upper-facial", "upper-oral"]
      : ["lower-oral", "lower-facial"];
  return `<div data-row-order="${jaw}:plots" style="display:grid;min-height:355px;box-sizing:border-box;grid-template-columns:130px max-content;justify-content:start;padding:15px 0 15px 31px;column-gap:5px"><div></div><div style="display:flex;width:${PERIODONTAL_PLOT_DISPLAY_WIDTH}px;height:325px;flex-direction:column">${views.map((view) => periodontalPlotHtml(view, teeth, entries)).join("")}</div></div>`;
}

function periodontalSummaryHtml(summary: PeriodontalChartSummary) {
  return `<div data-periodontal-summary="true" style="position:relative;display:flex;width:789px;height:4.5px;align-items:center;justify-content:center;margin:18px 0 18px 166px;border-radius:5px;background:#101010"><div style="position:absolute;display:flex;width:95%;height:24px;box-sizing:border-box;align-items:center;justify-content:space-evenly;border:2px solid #101010;background:#fff;font-size:14px"><span style="white-space:nowrap">平均探诊深度： <b>${summary.averageProbingDepth.toFixed(1)} mm</b></span><span style="white-space:nowrap">平均附着水平： <b>${summary.averageAttachmentLevel.toFixed(1)} mm</b></span><span style="white-space:nowrap">BOP: <b>${summary.bleedingPercentage.toFixed(0)}%</b></span><span style="white-space:nowrap">PI: <b>${summary.plaquePercentage.toFixed(0)}%</b></span></div></div>`;
}

const PERMANENT_TOOTH_NAMES: Record<string, string> = {
  "1": "中切牙", "2": "侧切牙", "3": "尖牙", "4": "第一前磨牙",
  "5": "第二前磨牙", "6": "第一磨牙", "7": "第二磨牙", "8": "第三磨牙",
};

// 恒牙牙位图打印版式：与 @emis/permanent-dentition 编辑版一致的 FDI 四象限 SVG
// （右上 18~11 | 左上 21~28 / 右下 48~41 | 左下 31~38，医生视角），
// 牙轮廓按切牙/尖牙/前磨牙/磨牙分型，牙面分区 B/P·L/M/D/O，选中牙面与牙号高亮。
// 打印 HTML 只用内联样式与 SVG 属性，不依赖宿主 CSS，后端 PDF 渲染一致。
const PERMANENT_QUADRANTS: ReadonlyArray<{
  id: number;
  label: string;
  teeth: readonly PeriodontalToothCode[];
  upper: boolean;
  patientRight: boolean;
}> = [
  { id: 1, label: "右上", teeth: PERIODONTAL_UPPER_TEETH.slice(0, 8), upper: true, patientRight: true },
  { id: 2, label: "左上", teeth: PERIODONTAL_UPPER_TEETH.slice(8), upper: true, patientRight: false },
  { id: 4, label: "右下", teeth: PERIODONTAL_LOWER_TEETH.slice(0, 8), upper: false, patientRight: true },
  { id: 3, label: "左下", teeth: PERIODONTAL_LOWER_TEETH.slice(8), upper: false, patientRight: false },
];

// 牙齿轮廓（viewBox 0 0 48 76）：牙根在上、牙冠在下（上颌），下颌整体翻转
function permanentToothOutlinePath(position: string) {
  const n = Number(position);
  if (n >= 6)
    return "M14 6 C13 18 13 26 12 34 L10 58 C10 68 16 72 20 66 C22 63 26 63 28 66 C32 72 38 68 38 58 L36 34 C35 26 35 18 34 6 C30 12 28 20 24 24 C20 20 18 12 14 6 Z";
  if (n >= 4)
    return "M19 4 C18 18 17 28 14 38 L12 56 C12 67 19 71 24 65 C29 71 36 67 36 56 L34 38 C31 28 30 18 29 4 C26 10 22 10 19 4 Z";
  if (n === 3)
    return "M21 2 C20 18 18 30 14 42 L13 54 C15 66 21 74 24 74 C27 74 33 66 35 54 L34 42 C30 30 28 18 27 2 C25 7 23 7 21 2 Z";
  return "M20 4 C19 20 16 32 12 44 L11 64 C11 70 37 70 37 64 L36 44 C32 32 29 20 28 4 C25 9 23 9 20 4 Z";
}

// 牙面分区（牙冠区 x 10..38, y 38..68）：中心 O，四边 B/P·L/M/D，近中朝中线
function permanentSurfaceZones(upper: boolean, patientRight: boolean) {
  const inner = upper ? "P" : "L";
  const left = patientRight ? "D" : "M";
  const right = patientRight ? "M" : "D";
  return [
    { code: "B", points: "10,40 38,40 31,47 17,47", lx: 24, ly: 43.5 },
    { code: inner, points: "10,66 38,66 31,59 17,59", lx: 24, ly: 62.5 },
    { code: left, points: "10,40 17,47 17,59 10,66", lx: 13, ly: 53 },
    { code: right, points: "38,40 31,47 31,59 38,66", lx: 35, ly: 53 },
    { code: "O", points: "17,47 31,47 31,59 17,59", lx: 24, ly: 53 },
  ] as const;
}

function renderPermanentDentitionHtml(payload: PeriodontalChartPayload) {
  const normalized = createPeriodontalChartPayload(
    Object.fromEntries(payload.teeth.map((item) => [item.tooth, item.surfaces])),
    payload.teeth.filter((item) => item.selected).map((item) => item.tooth),
    "permanent-dentition",
    Object.fromEntries(payload.teeth.map((item) => [item.tooth, item])),
  );
  const encoded = encodePeriodontalChartPayload(normalized);
  const entries = new Map(normalized.teeth.map((item) => [item.tooth, item]));

  const toothCell = (
    tooth: PeriodontalToothCode,
    quadrant: (typeof PERMANENT_QUADRANTS)[number],
  ) => {
    const entry = entries.get(tooth);
    const selected = Boolean(entry?.selected);
    const flip = quadrant.upper ? "" : ` transform="translate(0 76) scale(1 -1)"`;
    const zones = permanentSurfaceZones(quadrant.upper, quadrant.patientRight)
      .map((zone) => {
        const on = Boolean(entry?.surfaces.includes(zone.code));
        const labelFlip = quadrant.upper
          ? ""
          : ` transform="translate(0 ${2 * zone.ly}) scale(1 -1)"`;
        return `<path data-tooth="${tooth}" data-surface="${zone.code}" data-selected="${on}" d="M${zone.points.replaceAll(" ", " L")} Z" fill="${on ? "#409eff" : "rgba(255,255,255,.72)"}" stroke="#c0c4cc" stroke-width="1"/><text x="${zone.lx}" y="${zone.ly}"${labelFlip} font-size="9.5" fill="${on ? "#ffffff" : "#909399"}" font-weight="${on ? "700" : "400"}" text-anchor="middle" dominant-baseline="central">${zone.code}</text>`;
      })
      .join("");
    const svg = `<svg viewBox="0 0 48 76" role="img" aria-label="牙位 ${tooth} ${PERMANENT_TOOTH_NAMES[tooth[1]]}" style="display:block;width:100%;max-width:56px;height:auto;margin:0 auto"><g${flip}><path d="${permanentToothOutlinePath(tooth[1])}" fill="#f4f6f9" stroke="${selected ? "#409eff" : "#a8abb2"}" stroke-width="${selected ? "2.2" : "1.4"}"/>${zones}</g></svg>`;
    const name = `<div style="writing-mode:vertical-rl;letter-spacing:2px;color:#909399;height:58px;margin:0 auto;font-size:12px">${PERMANENT_TOOTH_NAMES[tooth[1]]}</div>`;
    const num = `<div data-tooth="${tooth}" data-surface="num" data-selected="${selected}" style="display:inline-block;min-width:26px;height:22px;line-height:22px;padding:0 4px;border:1px solid ${selected ? "#409eff" : "#dcdfe6"};border-radius:2px;background:${selected ? "#409eff" : "#ffffff"};color:${selected ? "#ffffff" : "#606266"};font-size:12px;font-weight:700;text-align:center">${tooth[1]}</div>`;
    // 上颌牙号朝中线（下），下颌牙号朝中线（上），与编辑版一致
    const inner = quadrant.upper
      ? `${name}${svg}<div style="margin-top:2px">${num}</div>`
      : `<div style="margin-bottom:2px">${num}</div>${svg}${name}`;
    return `<div data-tooth-cell="${tooth}" data-selected="${selected}" style="text-align:center">${inner}</div>`;
  };

  const quadrantHtml = PERMANENT_QUADRANTS.map(
    (quadrant) =>
      `<section aria-label="${quadrant.label}象限"><div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;font-size:12px;font-weight:700;color:#606266"><span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:#ecf5ff;color:#409eff;font-size:11px">${quadrant.id}</span><span>${quadrant.label} · ${quadrant.teeth[0]}~${quadrant.teeth[7]}</span></div><div style="display:grid;grid-template-columns:repeat(8,1fr);gap:2px">${quadrant.teeth.map((tooth) => toothCell(tooth, quadrant)).join("")}</div></section>`,
  ).join("");

  const legend = PERIODONTAL_SURFACES.map(
    (surface) => `<span style="white-space:nowrap"><b>${surface.code}</b>${surface.label}</span>`,
  ).join("　");
  return `<figure data-periodontal-chart="${encoded}" data-periodontal-chart-type="permanent-dentition" data-schema-version="1" class="document-periodontal-chart" contenteditable="false" style="width:100%;max-width:100%;margin:10px 0;break-inside:avoid;color:#1f2f39;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif"><figcaption style="margin:0 0 5px;font-size:13px;font-weight:700;text-align:center">恒牙牙位图</figcaption><div style="position:relative;display:grid;grid-template-columns:1fr 1fr;gap:28px 36px;padding:8px"><div aria-hidden="true" style="position:absolute;left:50%;top:4px;bottom:4px;width:2px;margin-left:-1px;background:#c0c4cc"></div><div aria-hidden="true" style="position:absolute;top:50%;left:4px;right:4px;height:2px;margin-top:-1px;background:#c0c4cc"></div>${quadrantHtml}</div><div style="margin-top:3px;color:#647781;font-size:8px;line-height:11px;text-align:center">牙面：${legend}</div></figure>`;
}

export function renderPeriodontalChartHtml(
  payload: PeriodontalChartPayload,
  options: RenderPeriodontalChartOptions = {},
) {
  if (normalizedChartType(payload.chartType) === "permanent-dentition")
    return renderPermanentDentitionHtml(payload);
  const normalized = clonePeriodontalChartPayload({
    ...payload,
    chartType: "periodontal",
  });
  const encoded = encodePeriodontalChartPayload(normalized);
  const entries = new Map(
    normalized.teeth.map((entry) => [entry.tooth, entry] as const),
  );
  const summary = periodontalChartSummary(normalized);
  const upperTop = PERIODONTAL_UPPER_TOP_ROWS.map((row) =>
    periodontalSheetRow(
      row,
      `upper-top:${row.key}`,
      PERIODONTAL_UPPER_TEETH,
      entries,
      21,
    ),
  ).join("");
  const upperBottom = PERIODONTAL_UPPER_BOTTOM_ROWS.map((row) =>
    periodontalSheetRow(
      row,
      `upper-bottom:${row.key}`,
      PERIODONTAL_UPPER_TEETH,
      entries,
      21,
    ),
  ).join("");
  const lowerTop = PERIODONTAL_LOWER_TOP_ROWS.map((row) =>
    periodontalSheetRow(
      row,
      `lower-top:${row.key}`,
      PERIODONTAL_LOWER_TEETH,
      entries,
      11,
    ),
  ).join("");
  const lowerBottom = PERIODONTAL_LOWER_BOTTOM_ROWS.map((row) =>
    periodontalSheetRow(
      row,
      `lower-bottom:${row.key}`,
      PERIODONTAL_LOWER_TEETH,
      entries,
      11,
    ),
  ).join("");
  const attribution = `<div style="display:flex;width:783px;justify-content:space-between;margin:2px 0 0 169px;color:#333;font-family:Arial,sans-serif;font-size:9px;font-weight:300;letter-spacing:.5px"></div>`;
  const contentWidthMm = normalizedPeriodontalContentWidthMm(
    options.contentWidthMm ?? DEFAULT_PERIODONTAL_CONTENT_WIDTH_MM,
  );
  const fallbackScale = periodontalChartScaleForContentWidth(
    contentWidthMm,
  );
  return `<figure data-periodontal-chart="${encoded}" data-periodontal-chart-type="periodontal" data-periodontal-content-width-mm="${contentWidthMm}" data-schema-version="1" class="document-periodontal-chart" contenteditable="false" style="width:${PERIODONTAL_SHEET_WIDTH_PX}px;max-width:none;margin:10px 0;overflow:visible;zoom:var(--periodontal-chart-scale,${fallbackScale});break-inside:auto;color:#101010;font-family:Arial,'PingFang SC','Microsoft YaHei',sans-serif"><figcaption style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">牙周检查表</figcaption><div data-periodontal-sheet="true" style="width:${PERIODONTAL_SHEET_WIDTH_PX}px;margin:0;background:#fff;user-select:none"><section aria-label="上颌牙周图">${upperTop}${periodontalPlotRow("upper", PERIODONTAL_UPPER_TEETH, entries)}${upperBottom}</section>${periodontalSummaryHtml(summary)}<section aria-label="下颌牙周图">${lowerTop}${periodontalPlotRow("lower", PERIODONTAL_LOWER_TEETH, entries)}${lowerBottom}</section>${attribution}</div></figure>`;
}
