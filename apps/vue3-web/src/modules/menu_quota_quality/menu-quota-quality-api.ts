export type QualityApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type QualityQuery = Record<string, string | number | undefined>;

export type QualitySearchOption = {
  xuhao?: string | number;
  tishimc?: string;
  ziduanmc?: string;
  tiaojianlx?: string;
  morenzhi?: string | number | null;
  selectValue?: Array<{INFO?: string | number; INFOCODE?: string | number}>;
  [key: string]: unknown;
};

export type QualityChartParameter = {
  xszType?: string;
  xszKey?: string;
  xszShowname?: string;
  [key: string]: unknown;
};

export type QualityChartDefinition = {
  tubiaomc?: string;
  tubiaolx?: string | number;
  rptTuBiaoParmList?: QualityChartParameter[];
  [key: string]: unknown;
};

export type QualityReportPage = {
  daochubz?: string | number;
  liebiaobz?: string | number;
  fenyebz?: string | number;
  rptChaXunTjList?: QualitySearchOption[];
  rptTuBiaoxxes?: QualityChartDefinition[];
  [key: string]: unknown;
};

export type QualityRow = Record<string, unknown>;

export type QualityTableResult = {
  rows: QualityRow[];
  total: number;
};

type ApiResponse<T> = {
  code?: number;
  message?: string;
  msg?: string;
  data?: T;
};

export class QualityApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'QualityApiError';
    this.status = status;
  }
}

function projectUrl(context: QualityApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId.trim()) {
    throw new QualityApiError('未配置项目 ID，无法请求指标质量数据', 400);
  }
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

function requestHeaders(context: QualityApiContext) {
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  return headers;
}

function responseMessage(payload: ApiResponse<unknown>, fallback: string) {
  return payload.message || payload.msg || fallback;
}

async function requestJson<T>(
  context: QualityApiContext,
  path: string,
  query: Record<string, string | number | boolean | undefined>
): Promise<T> {
  const search = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const url = `${projectUrl(context, path)}${search.toString() ? `?${search.toString()}` : ''}`;
  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: requestHeaders(context)
  });

  let payload: ApiResponse<T>;
  try {
    payload = await response.json() as ApiResponse<T>;
  } catch {
    throw new QualityApiError(`指标质量接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok) throw new QualityApiError(responseMessage(payload, `指标质量接口请求失败（HTTP ${response.status}）`), response.status);
  if (payload.code !== undefined && payload.code !== 200) {
    throw new QualityApiError(responseMessage(payload, `指标质量接口返回 code ${payload.code}`), response.status);
  }
  return payload.data as T;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function asRows(value: unknown): QualityRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter(item => item && typeof item === 'object' && !Array.isArray(item)) as QualityRow[];
}

/**
 * 初始化指标质量页面。接口路径是由旧版 POST 报表接口分析出的项目级 REST 契约，
 * baobiaobh 由认证菜单的 QUALITY_INDICATOR 编码或 URL 覆盖值提供。
 */
export async function initQualityReport(context: QualityApiContext, reportCode: string) {
  const data = await requestJson<QualityReportPage>(context, '/quality/init-report-page', {baobiaobh: reportCode});
  return {
    ...(asRecord(data) as QualityReportPage),
    rptChaXunTjList: Array.isArray(data?.rptChaXunTjList) ? data.rptChaXunTjList : [],
    rptTuBiaoxxes: Array.isArray(data?.rptTuBiaoxxes) ? data.rptTuBiaoxxes : []
  };
}

/** 查询指标质量图表数据，map 保持旧版查询条件 JSON 字符串格式。 */
export async function getQualityChartData(context: QualityApiContext, reportCode: string, query: QualityQuery) {
  const data = await requestJson<unknown>(context, '/quality/report-data', {
    baobiaobh: reportCode,
    map: JSON.stringify(query)
  });
  const source = asRecord(data);
  const nested = asRecord(source.data);
  return (Object.keys(nested).length ? nested : source) as Record<string, unknown>;
}

/**
 * 查询指标质量表格数据。isNeedPage、pageNum 和 pageSize 是旧版分页字段，
 * 即使 REST 接口使用 GET，也不能改成前端本地分页，否则导出和总数会不一致。
 */
export async function getQualityTableData(
  context: QualityApiContext,
  reportCode: string,
  query: QualityQuery,
  page: {isNeedPage: boolean; pageNum: number; pageSize: number}
): Promise<QualityTableResult> {
  const data = await requestJson<unknown>(context, '/quality/report-table-data', {
    baobiaobh: reportCode,
    map: JSON.stringify(query),
    isNeedPage: page.isNeedPage,
    pageNum: page.pageNum,
    pageSize: page.pageSize
  });
  const source = asRecord(data);
  const rows = asRows(source.data ?? data);
  const pageData = asRecord(source.page);
  const total = Number(pageData.total ?? source.total ?? rows.length);
  return {rows, total: Number.isFinite(total) ? total : rows.length};
}
