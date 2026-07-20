export type GradeformsMode = 'braden' | 'rating' | 'sys-assess';

export type GradeformsApiContext = {
  apiBaseUrl: string;
  accessToken?: string;
};

export type GradeRecord = Record<string, unknown>;

export type GradeRecordPage = {
  rows: GradeRecord[];
  total: number;
};

export class GradeformsApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GradeformsApiError';
    this.status = status;
  }
}

type LegacyResponse = {
  code?: number;
  message?: string;
  msg?: string;
  data?: unknown;
  page?: {total?: number};
};

const LIST_PATHS: Record<GradeformsMode, string> = {
  braden: '/emis/pfcx/getBradenListByEmgSeq.json',
  rating: '/emis/pfcx/getZcddlist',
  'sys-assess': '/emis/xtpg/getEmisXtpgListByEmgSeq.json'
};

const DELETE_PATHS: Record<GradeformsMode, string> = {
  braden: '/emis/pfcx/delSYBradenBySeq',
  rating: '/emis/pfcx/delSYZCDDScore.json',
  'sys-assess': '/emis/xtpg/deleteEmisXtpgByXtpgSeq.json'
};

function legacyUrl(context: GradeformsApiContext, path: string) {
  const configuredBase = context.apiBaseUrl.trim();
  const origin = configuredBase.startsWith('http')
    ? new URL(configuredBase).origin
    : window.location.origin;
  return `${origin}${path}`;
}

async function requestLegacy(
  context: GradeformsApiContext,
  path: string,
  payload: Record<string, unknown>
): Promise<LegacyResponse> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  const response = await fetch(legacyUrl(context, path), {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(payload)
  });

  let result: LegacyResponse;
  try {
    result = await response.json() as LegacyResponse;
  } catch {
    throw new GradeformsApiError(`评分评估接口请求失败（HTTP ${response.status}）`, response.status);
  }

  if (!response.ok || (result.code !== undefined && result.code !== 200)) {
    throw new GradeformsApiError(
      result.message || result.msg || `评分评估接口请求失败（HTTP ${response.status}）`,
      response.status
    );
  }
  return result;
}

function responseRows(value: unknown): GradeRecord[] {
  if (Array.isArray(value)) return value.filter(isRecord);
  if (!value || typeof value !== 'object') return [];
  const source = value as Record<string, unknown>;
  const rows = source.rows ?? source.list ?? source.records;
  return Array.isArray(rows) ? rows.filter(isRecord) : [];
}

function isRecord(value: unknown): value is GradeRecord {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

/**
 * 查询旧版 gradeForms 三个菜单共用的患者评估记录接口。
 * emgSeq 来自患者详情上下文，路径和 POST 字段保持 legacy API 契约。
 */
export async function listGradeRecords(
  context: GradeformsApiContext,
  mode: GradeformsMode,
  emgSeq: string
): Promise<GradeRecordPage> {
  const response = await requestLegacy(context, LIST_PATHS[mode], {emgSeq});
  const rows = responseRows(response.data);
  const source = response.data && typeof response.data === 'object' && !Array.isArray(response.data)
    ? response.data as Record<string, unknown>
    : undefined;
  const total = Number(response.page?.total ?? source?.total ?? rows.length);
  return {rows, total: Number.isFinite(total) ? total : rows.length};
}

/**
 * 删除记录时沿用旧版各页面的主键字段：Braden/系统评估使用 xtpgSeq，跌倒评分使用 pgId。
 */
export async function deleteGradeRecord(
  context: GradeformsApiContext,
  mode: GradeformsMode,
  record: GradeRecord
) {
  const key = mode === 'rating' ? 'pgId' : 'xtpgSeq';
  const value = record[key];
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new GradeformsApiError('记录缺少可删除的主键，未发送删除请求', 400);
  }
  await requestLegacy(context, DELETE_PATHS[mode], {[key]: value});
}
