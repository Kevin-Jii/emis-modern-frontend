export type EmergencyApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
  hospitalRdn?: string;
};

export type EmergencySummary = {
  currDay?: {CURRDAY?: number | string};
  currDaylq?: {CURRDAYLQ?: number | string};
  currMonth?: {CURRMONTH?: number | string};
  currMonthlq?: {CURRMONTHLQ?: number | string};
};

export type EmergencyChartRow = {
  name?: string;
  code?: string | number;
  jzsl?: number | string;
};

export type EmergencyTodayStats = {
  ghfenzhenrs?: number | string;
  ghzongrs?: number | string;
  fenzhenlv?: number | string;
  drliuguanrs?: number | string;
  drchuguan?: number | string;
  drzhiliusj?: number | string;
  drliuqiangrs?: number | string;
  lqzhiliusj?: number | string;
  drCzCount?: number | string;
  [key: string]: unknown;
};

export class EmergencyApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'EmergencyApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

function resourceUrl(context: EmergencyApiContext, resource: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId) {
    throw new EmergencyApiError('未配置项目 ID，无法请求急诊首页数据', 400);
  }
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/frist/${resource}`;
}

async function requestJson<T>(
  url: string,
  context: EmergencyApiContext,
  query: Record<string, string | undefined> = {}
): Promise<T> {
  const target = new URL(url, window.location.origin);
  Object.entries(query).forEach(([key, value]) => {
    if (value) target.searchParams.set(key, value);
  });

  const headers: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(target, {method: 'GET', credentials: 'include', headers});

  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new EmergencyApiError(`急诊统计接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new EmergencyApiError(
      payload.message || payload.msg || `急诊统计接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return (payload.data === undefined ? payload as unknown as T : payload.data) as T;
}

function dateQuery(context: EmergencyApiContext, starttime?: string, endtime?: string) {
  return {
    starttime,
    endtime,
    hospitalrdn: context.hospitalRdn
  };
}

/** GET /api/v1/projects/{projectId}/frist/hui-zong-data; summary has the legacy CURR* fields. */
export function getEmergencySummary(context: EmergencyApiContext) {
  return requestJson<EmergencySummary>(resourceUrl(context, 'hui-zong-data'), context);
}

/** GET /api/v1/projects/{projectId}/frist/current-day-jzk-hz-jz-tj; rows are grouped by time slot. */
export function getCurrentDayVisits(context: EmergencyApiContext, starttime: string, endtime: string) {
  return requestJson<EmergencyChartRow[]>(
    resourceUrl(context, 'current-day-jzk-hz-jz-tj'),
    context,
    dateQuery(context, starttime, endtime)
  );
}

/** GET /api/v1/projects/{projectId}/frist/zjyyfzfjtj; monthly triage-level distribution for the homepage. */
export function getMonthlyTriageLevels(context: EmergencyApiContext, starttime: string, endtime: string) {
  return requestJson<EmergencyChartRow[]>(
    resourceUrl(context, 'zjyyfzfjtj'),
    context,
    dateQuery(context, starttime, endtime)
  );
}

/** GET /api/v1/projects/{projectId}/frist/jrfzfjtj; today's triage-level distribution for the big screen. */
export function getTodayTriageLevels(context: EmergencyApiContext, starttime: string, endtime: string) {
  return requestJson<EmergencyChartRow[]>(
    resourceUrl(context, 'jrfzfjtj'),
    context,
    dateQuery(context, starttime, endtime)
  );
}

/** GET /api/v1/projects/{projectId}/frist/current-month-jz-qs-tj; monthly trend for the homepage. */
export function getMonthlyVisits(context: EmergencyApiContext, starttime: string, endtime: string) {
  return requestJson<EmergencyChartRow[]>(
    resourceUrl(context, 'current-month-jz-qs-tj'),
    context,
    dateQuery(context, starttime, endtime)
  );
}

/** GET /api/v1/projects/{projectId}/frist/current-day24-hours-jz-qs-tj; hourly trend for the big screen. */
export function getTodayHourlyVisits(context: EmergencyApiContext, starttime: string, endtime: string) {
  return requestJson<EmergencyChartRow[]>(
    resourceUrl(context, 'current-day24-hours-jz-qs-tj'),
    context,
    dateQuery(context, starttime, endtime)
  );
}

/** GET /api/v1/projects/{projectId}/frist/today-gh-and-liu-guan; legacy response contains operational counters. */
export function getTodayEmergencyStats(context: EmergencyApiContext) {
  return requestJson<EmergencyTodayStats>(
    resourceUrl(context, 'today-gh-and-liu-guan'),
    context,
    {hospitalrdn: context.hospitalRdn}
  );
}
