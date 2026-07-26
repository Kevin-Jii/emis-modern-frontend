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

export type ObservationVitalSign = Record<string, unknown> & {
  fields?: Record<string, unknown>;
  recordedAt?: string;
  temperature?: string | number;
  pulse?: string | number;
  heartRate?: string | number;
  systolicPressure?: string | number;
  diastolicPressure?: string | number;
  oxygenSaturation?: string | number;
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

function projectApiUrl(context: ObservationRoomApiContext, path: string) {
  if (!context.projectId.trim()) {
    throw new ObservationRoomApiError('当前菜单未提供项目 ID，无法访问项目数据', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

function projectUrl(context: ObservationRoomApiContext, path: string) {
  return projectApiUrl(context, `/room-observation${path}`);
}

async function requestJson<T>(
  context: ObservationRoomApiContext,
  path: string,
  options: {
    method?: string;
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
  } = {},
  scope: 'room-observation' | 'project' = 'room-observation'
): Promise<ApiEnvelope<T>> {
  const target = new URL(
    scope === 'project' ? projectApiUrl(context, path) : projectUrl(context, path),
    window.location.origin
  );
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

function recordsFrom<T = ObservationPatient>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== 'object') return [];
  const source = value as {rows?: unknown; list?: unknown; records?: unknown; beds?: unknown};
  const records = source.rows ?? source.list ?? source.records ?? source.beds;
  return Array.isArray(records) ? records as T[] : [];
}

function recordValue(record: ObservationVitalSign, ...keys: string[]) {
  const sources = [record, record.fields]
    .filter((value): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value)));
  for (const source of sources) {
    for (const key of keys) {
      const matchedKey = Object.keys(source).find(candidate => candidate.toLocaleLowerCase() === key.toLocaleLowerCase());
      const value = matchedKey ? source[matchedKey] : undefined;
      if (value !== undefined && value !== null && String(value).trim()) return String(value).trim();
    }
  }
  return '';
}

function vitalRecordedAt(record: ObservationVitalSign) {
  return recordValue(
    record,
    'recordedAt', 'occurredAt', 'recordTime', 'recorded_at', 'measurementTime', 'measureTime',
    'hlDate', 'recordDate', 'createTime', 'createdAt'
  );
}

function vitalTimestamp(record: ObservationVitalSign) {
  const value = vitalRecordedAt(record);
  if (!value) return Number.NEGATIVE_INFINITY;
  if (/^\d{10,13}$/.test(value)) {
    const timestamp = Number(value);
    return value.length === 10 ? timestamp * 1000 : timestamp;
  }
  const timestamp = Date.parse(value.replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T'));
  return Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY;
}

export function latestObservationVitalSign(records: ObservationVitalSign[]) {
  return records.reduce<ObservationVitalSign | undefined>((latest, record) => {
    if (!latest) return record;
    return vitalTimestamp(record) > vitalTimestamp(latest) ? record : latest;
  }, undefined);
}

export function observationBedWithLatestVitalSign(
  bed: ObservationBed,
  vitalSign: ObservationVitalSign | undefined
): ObservationBed {
  return {
    ...bed,
    latestVitalLoaded: true,
    latestVitalRecordedAt: vitalSign ? vitalRecordedAt(vitalSign) : '',
    latestHeartRate: vitalSign
      ? recordValue(vitalSign, 'heartRate', 'heart_rate', 'hrtRte', 'pulse', 'maibo', 'cstMaibo')
      : '',
    latestOxygenSaturation: vitalSign
      ? recordValue(vitalSign, 'oxygenSaturation', 'oxygen', 'oxyNbr', 'spo2', 'xy', 'cstXy')
      : '',
    latestSystolicPressure: vitalSign
      ? recordValue(vitalSign, 'systolicPressure', 'systolic', 'sbpupNbr', 'cstSsy')
      : '',
    latestDiastolicPressure: vitalSign
      ? recordValue(vitalSign, 'diastolicPressure', 'diastolic', 'sbpdownNbr', 'cstSzy')
      : '',
    latestTemperature: vitalSign
      ? recordValue(vitalSign, 'temperature', 'tmpNbr', 'tiwen', 'cstTemp')
      : ''
  };
}

function pageFrom(result: ApiEnvelope<unknown>): ObservationPatientPage {
  const rows = recordsFrom(result.data);
  const data = result.data && typeof result.data === 'object' && !Array.isArray(result.data)
    ? result.data as {total?: unknown}
    : undefined;
  const total = Number(data?.total ?? result.page?.total ?? result.total ?? rows.length);
  return {rows, total: Number.isFinite(total) ? total : rows.length};
}

// 患者列表和待分配列表共用同一组服务端筛选参数，避免页面显示了条件却没有真正提交。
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

export async function listLatestObservationVitalSign(
  context: ObservationRoomApiContext,
  emgSeq: string | number
) {
  const sequence = String(emgSeq).trim();
  if (!/^\d+$/.test(sequence) || /^0+$/.test(sequence)) {
    throw new ObservationRoomApiError('当前患者缺少有效 emgSeq，无法加载最近体温单', 400, 'EMG_SEQ_REQUIRED');
  }
  const result = await requestJson<unknown>(
    context,
    `/patients/${encodeURIComponent(sequence)}/temperature`,
    {},
    'project'
  );
  return latestObservationVitalSign(recordsFrom<ObservationVitalSign>(result.data));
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

export async function listWaitingPatients(context: ObservationRoomApiContext, query: ObservationPatientQuery) {
  return pageFrom(await requestJson<unknown>(context, '/waiting-patients', {query: queryValues(query)}));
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
