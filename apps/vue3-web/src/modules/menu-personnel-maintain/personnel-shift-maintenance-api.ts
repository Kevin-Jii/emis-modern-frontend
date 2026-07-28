import {
  PersonnelMaintainApiError,
  type PersonnelMaintainApiContext,
  type PersonnelPermissions
} from './personnel-maintain-api';

export type PersonnelShift = {
  banciId: number;
  projectId: number;
  banciName: string;
  startBsz: string;
  endBsz: string;
  bancisd: string;
  banshizhi: string;
  qjColor: string;
  bjColor: string;
  typefaceSize: number;
  bold: boolean;
  useflag: 0 | 1;
  sortNum: number;
  version: number;
  createTime: string;
  updateTime: string;
};

export type PersonnelShiftPage = {
  rows: PersonnelShift[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: PersonnelPermissions;
};

export type PersonnelShiftCreateInput = Pick<PersonnelShift,
  'banciName' | 'startBsz' | 'endBsz' | 'qjColor' | 'bjColor' | 'typefaceSize' | 'bold' | 'useflag'>;

export type PersonnelShiftUpdateInput = PersonnelShiftCreateInput & Pick<PersonnelShift, 'banciId' | 'version'>;

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

function resourceUrl(context: PersonnelMaintainApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId.trim()) {
    throw new PersonnelMaintainApiError('未配置项目 ID，无法请求班次数据', 400, 'PROJECT_REQUIRED');
  }
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  url: string,
  context: PersonnelMaintainApiContext,
  options: {method: string; query?: Record<string, unknown>; body?: unknown}
): Promise<T> {
  const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const target = new URL(url, origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') target.searchParams.set(key, String(value));
  });
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(target, {
    method: options.method,
    credentials: 'include',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  if (response.status === 204) return undefined as T;

  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new PersonnelMaintainApiError(`班次维护接口返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new PersonnelMaintainApiError(
      payload.message || payload.msg || `班次维护接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function normalizedPermissions(value: PersonnelShiftPage | undefined): PersonnelPermissions {
  return {
    query: Boolean(value?.permissions?.query),
    create: Boolean(value?.permissions?.create),
    update: Boolean(value?.permissions?.update),
    delete: Boolean(value?.permissions?.delete)
  };
}

/** GET /api/v1/projects/{projectId}/personnel/jizhen-paiban-list. */
export async function listPersonnelShifts(
  context: PersonnelMaintainApiContext,
  query: {banciName?: string; useflag?: 0 | 1; pageNum: number; pageSize: number}
) {
  const data = await requestJson<PersonnelShiftPage>(
    resourceUrl(context, '/personnel/jizhen-paiban-list'), context, {method: 'GET', query}
  );
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || query.pageNum),
    pageSize: Number(data?.pageSize || query.pageSize),
    permissions: normalizedPermissions(data)
  };
}

/** POST /api/v1/projects/{projectId}/personnel/banci. */
export function createPersonnelShift(context: PersonnelMaintainApiContext, input: PersonnelShiftCreateInput) {
  return requestJson<PersonnelShift>(resourceUrl(context, '/personnel/banci'), context, {
    method: 'POST',
    body: input
  });
}

/** PUT /api/v1/projects/{projectId}/personnel/banci. */
export function updatePersonnelShift(context: PersonnelMaintainApiContext, input: PersonnelShiftUpdateInput) {
  return requestJson<PersonnelShift>(resourceUrl(context, '/personnel/banci'), context, {
    method: 'PUT',
    body: input
  });
}

/** PUT /api/v1/projects/{projectId}/personnel/banci-use-flag. */
export function setPersonnelShiftState(
  context: PersonnelMaintainApiContext,
  input: Pick<PersonnelShift, 'banciId' | 'useflag' | 'version'>
) {
  return requestJson<PersonnelShift>(resourceUrl(context, '/personnel/banci-use-flag'), context, {
    method: 'PUT',
    body: input
  });
}

/** PUT /api/v1/projects/{projectId}/personnel/banci-sort-num. */
export async function reorderPersonnelShifts(
  context: PersonnelMaintainApiContext,
  first: Pick<PersonnelShift, 'banciId' | 'version'>,
  second: Pick<PersonnelShift, 'banciId' | 'version'>
) {
  await requestJson<void>(resourceUrl(context, '/personnel/banci-sort-num'), context, {
    method: 'PUT',
    body: {
      banciId1: first.banciId,
      banciId2: second.banciId,
      version1: first.version,
      version2: second.version
    }
  });
}

/** DELETE /api/v1/projects/{projectId}/personnel/banci?banciId=...&version=.... */
export async function deletePersonnelShift(
  context: PersonnelMaintainApiContext,
  banciId: number,
  version: number
) {
  await requestJson<void>(resourceUrl(context, '/personnel/banci'), context, {
    method: 'DELETE',
    query: {banciId, version}
  });
}

export function personnelShiftDurationMinutes(startTime: string, endTime: string) {
  const pattern = /^((?:[01]\d|2[0-3])):([0-5]\d)$/;
  const start = pattern.exec(startTime);
  const end = pattern.exec(endTime);
  if (!start || !end) return 0;
  const startMinutes = Number(start[1]) * 60 + Number(start[2]);
  const endMinutes = Number(end[1]) * 60 + Number(end[2]);
  if (startMinutes === endMinutes) return 0;
  return endMinutes > startMinutes ? endMinutes - startMinutes : 24 * 60 - startMinutes + endMinutes;
}

export function formatPersonnelShiftDuration(startTime: string, endTime: string) {
  const minutes = personnelShiftDurationMinutes(startTime, endTime);
  if (!minutes) return '';
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (!remainingMinutes) return `${hours}小时`;
  if (!hours) return `${remainingMinutes}分钟`;
  return `${hours}小时${remainingMinutes}分钟`;
}
