import {
  PersonnelMaintainApiError,
  type PersonnelMaintainApiContext,
  type PersonnelPermissions
} from './personnel-maintain-api';

export type PersonnelMorningMeeting = {
  id: number;
  projectId: number;
  meetingDate: string;
  sourceReference: string;
  emgSeq: number;
  vstCad: string;
  bedNum: string;
  bedPlace: string;
  cstNam: string;
  cstSex: string;
  cstAge: string;
  ryDate: string;
  rqDate: string;
  hzzd: string;
  preDgnCod: string;
  ycxm: string;
  bqbh: string;
  jjcs: string;
  zdnr: string;
  version: number;
  createTime: string;
  updateTime: string;
};

export type PersonnelMorningMeetingInput = {
  id: number;
  meetingDate: string;
  sourceReference: string;
  emgSeq: number;
  vstCad: string;
  bedNum: string;
  bedPlace: string;
  cstNam: string;
  cstSex: string;
  cstAge: string;
  ryDate: string;
  rqDate: string;
  hzzd: string;
  preDgnCod: string;
  ycxm: string;
  bqbh: string;
  jjcs: string;
  zdnr: string;
  version: number;
};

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
    throw new PersonnelMaintainApiError('未配置项目 ID，无法请求晨会交接数据', 400, 'PROJECT_REQUIRED');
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
    throw new PersonnelMaintainApiError(`晨会交接接口返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new PersonnelMaintainApiError(
      payload.message || payload.msg || `晨会交接接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function permissions(data: {permissions?: PersonnelPermissions} | undefined): PersonnelPermissions {
  return {
    query: Boolean(data?.permissions?.query),
    create: Boolean(data?.permissions?.create),
    update: Boolean(data?.permissions?.update),
    delete: Boolean(data?.permissions?.delete)
  };
}

export function emptyMorningMeetingInput(meetingDate: string): PersonnelMorningMeetingInput {
  return {
    id: 0,
    meetingDate,
    sourceReference: '',
    emgSeq: 0,
    vstCad: '',
    bedNum: '',
    bedPlace: '',
    cstNam: '',
    cstSex: '',
    cstAge: '',
    ryDate: '',
    rqDate: '',
    hzzd: '',
    preDgnCod: '',
    ycxm: '',
    bqbh: '',
    jjcs: '',
    zdnr: '',
    version: 0
  };
}

/** GET /personnel/chjj-inf-by-time. */
export async function listPersonnelMorningMeetings(
  context: PersonnelMaintainApiContext,
  query: {beginDate?: string; cstNam?: string; bedPlace?: string; pageNum: number; pageSize: number}
) {
  const data = await requestJson<{
    rows?: PersonnelMorningMeeting[];
    total?: number;
    pageNum?: number;
    pageSize?: number;
    permissions?: PersonnelPermissions;
  }>(resourceUrl(context, '/personnel/chjj-inf-by-time'), context, {method: 'GET', query});
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || query.pageNum),
    pageSize: Number(data?.pageSize || query.pageSize),
    permissions: permissions(data)
  };
}

/** POST /personnel/save-morning-meeting-api. */
export function savePersonnelMorningMeeting(context: PersonnelMaintainApiContext, input: PersonnelMorningMeetingInput) {
  return requestJson<PersonnelMorningMeeting>(resourceUrl(context, '/personnel/save-morning-meeting-api'), context, {
    method: 'POST',
    body: input
  });
}

/** DELETE /personnel/delete-morning-meeting-api. */
export async function deletePersonnelMorningMeeting(context: PersonnelMaintainApiContext, id: number, version: number) {
  await requestJson<void>(resourceUrl(context, '/personnel/delete-morning-meeting-api'), context, {
    method: 'DELETE',
    query: {id, version}
  });
}

/** GET HIS 在床导入。未配置外部系统时返回真实错误。 */
export function importPersonnelMorningMeetingPatients(
  context: PersonnelMaintainApiContext,
  query: {bedPlace?: string} = {}
) {
  return requestJson<unknown>(resourceUrl(context, '/personnel/import-in-bed-emg'), context, {
    method: 'GET',
    query
  });
}

/** GET HIS/LIS/PACS 临床信息。未配置外部系统时返回真实错误。 */
export function loadPersonnelMorningMeetingClinicalInfo(
  context: PersonnelMaintainApiContext,
  emgSeq: number
) {
  return requestJson<unknown>(resourceUrl(context, '/personnel/jian-cha-or-tsqk-info-by-emg-seq'), context, {
    method: 'GET',
    query: {emgSeq}
  });
}
