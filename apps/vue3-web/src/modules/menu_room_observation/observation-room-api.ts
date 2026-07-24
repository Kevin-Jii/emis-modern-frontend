import type {AuthUser} from '@emis/shared-store';
import type {BedCardRecord} from '@emis/ui-vue';

export type ObservationRoomApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
  user?: AuthUser | null;
};

export type ObservationPatient = Record<string, unknown> & BedCardRecord & {
  patientId?: string | number;
  emgSeq?: string | number;
  cstNam?: string;
  cstSexCodName?: string;
  cstAge?: string | number;
  cstAgeCodeNam?: string;
  emgDepCodName?: string;
  emgDat?: string;
  rgDate?: string;
  lgBedNam?: string;
  frlgBedNam?: string;
  lqBedNam?: string;
  fssBedNam?: string;
  cstDspCodName?: string;
  wsNum?: string | number;
};

export type ObservationBed = ObservationPatient & {
  bedid?: string | number;
  bedNum?: string | number;
  type?: string | number;
  patientVersion?: number;
  version?: number;
};

export type ObservationBedInput = {
  bedNum: string;
  bedPlace: string;
  type: string;
  orderNum: number;
  version?: number;
};

export type ObservationPatientQuery = {
  pageNum: number;
  pageSize: number;
  startTime?: string;
  endTime?: string;
  cstNam?: string;
  vstCad?: string;
  cstDspCod?: string;
  emgDepCod?: string;
  usingBed?: boolean;
  noWriteWs?: boolean;
  shenqianStatus?: string;
  emgFkCode?: string;
};

export type ObservationPatientPage = {
  rows: ObservationPatient[];
  total: number;
};

export class ObservationRoomApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'ObservationRoomApiError';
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
  page?: {total?: number};
  total?: number;
};

function projectUrl(context: ObservationRoomApiContext, path: string) {
  if (!context.projectId.trim()) {
    throw new ObservationRoomApiError('当前菜单未提供项目 ID，无法访问留观病区数据', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/room-observation${path}`;
}

async function requestJson<T>(
  context: ObservationRoomApiContext,
  path: string,
  options: {
    method?: string;
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
  } = {}
): Promise<ApiEnvelope<T>> {
  const target = new URL(projectUrl(context, path), window.location.origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') target.searchParams.set(key, String(value));
  });
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  let response: Response;
  try {
    response = await fetch(target, {
      method: options.method || 'GET',
      credentials: 'include',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
  } catch (error) {
    throw new ObservationRoomApiError(error instanceof Error ? error.message : '留观病区接口请求失败', 0);
  }
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new ObservationRoomApiError(`留观病区接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new ObservationRoomApiError(
      payload.message || payload.msg || `留观病区接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload;
}

function recordsFrom(value: unknown): ObservationPatient[] {
  if (Array.isArray(value)) return value as ObservationPatient[];
  if (!value || typeof value !== 'object') return [];
  const source = value as {rows?: unknown; list?: unknown; records?: unknown; beds?: unknown};
  const records = source.rows ?? source.list ?? source.records ?? source.beds;
  return Array.isArray(records) ? records as ObservationPatient[] : [];
}

function pageFrom(result: ApiEnvelope<unknown>): ObservationPatientPage {
  const rows = recordsFrom(result.data);
  const data = result.data && typeof result.data === 'object' && !Array.isArray(result.data)
    ? result.data as {total?: unknown}
    : undefined;
  const total = Number(data?.total ?? result.page?.total ?? result.total ?? rows.length);
  return {rows, total: Number.isFinite(total) ? total : rows.length};
}

function queryValues(query: ObservationPatientQuery) {
  return {
    pageNum: query.pageNum,
    pageSize: query.pageSize,
    startTime: query.startTime,
    endTime: query.endTime,
    cstNam: query.cstNam,
    vstCad: query.vstCad,
    cstDspCod: query.cstDspCod,
    emgDepCod: query.emgDepCod,
    usingBed: query.usingBed ? '1' : undefined,
    noWriteWs: query.noWriteWs ? '1' : undefined,
    shenqianStatus: query.shenqianStatus,
    emgFkCode: query.emgFkCode
  };
}

export async function listObservationPatients(context: ObservationRoomApiContext, query: ObservationPatientQuery) {
  return pageFrom(await requestJson<unknown>(context, '/patients', {query: queryValues(query)}));
}

export async function listObservationBeds(context: ObservationRoomApiContext, inBed = '2') {
  const result = await requestJson<unknown>(context, '/beds', {query: {inBed}});
  return recordsFrom(result.data) as ObservationBed[];
}

export async function createObservationBed(context: ObservationRoomApiContext, input: ObservationBedInput) {
  const result = await requestJson<ObservationBed>(context, '/beds', {method: 'POST', body: input});
  return result.data as ObservationBed;
}

export async function updateObservationBed(
  context: ObservationRoomApiContext,
  bedid: string | number,
  input: ObservationBedInput
) {
  const result = await requestJson<ObservationBed>(context, `/beds/${encodeURIComponent(String(bedid))}`, {
    method: 'PUT',
    body: input
  });
  return result.data as ObservationBed;
}

export async function deleteObservationBed(
  context: ObservationRoomApiContext,
  bedid: string | number,
  version: number
) {
  if (version <= 0) {
    throw new ObservationRoomApiError('床位缺少有效 version，请刷新后重试', 400, 'VERSION_REQUIRED');
  }
  await requestJson(context, `/beds/${encodeURIComponent(String(bedid))}`, {
    method: 'DELETE',
    query: {version}
  });
}

export async function listWaitingPatients(context: ObservationRoomApiContext, pageNum = 1, pageSize = 50) {
  return pageFrom(await requestJson<unknown>(context, '/waiting-patients', {query: {pageNum, pageSize}}));
}

export async function moveObservationPatient(
  context: ObservationRoomApiContext,
  oldBedId: string | number,
  newBedId: string | number,
  emgSeq: string | number,
  oldBedVersion: number,
  newBedVersion: number
) {
  if (oldBedVersion <= 0 || newBedVersion <= 0) {
    throw new ObservationRoomApiError('床位缺少有效 version，请刷新后重试', 400, 'VERSION_REQUIRED');
  }
  await requestJson(context, `/beds/${encodeURIComponent(String(newBedId))}/assignment`, {
    method: 'PUT',
    body: {oldBedId, newBedId, emgSeq, oldBedVersion, newBedVersion}
  });
}

export async function clearObservationBed(
  context: ObservationRoomApiContext,
  bedid: string | number,
  emgSeq: string | number,
  version: number
) {
  if (version <= 0) {
    throw new ObservationRoomApiError('床位缺少有效 version，请刷新后重试', 400, 'VERSION_REQUIRED');
  }
  await requestJson(context, `/beds/${encodeURIComponent(String(bedid))}/assignment`, {
    method: 'DELETE',
    body: {bedId: bedid, emgSeq, version}
  });
}
