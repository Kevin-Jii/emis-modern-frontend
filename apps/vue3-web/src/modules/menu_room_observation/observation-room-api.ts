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

type LegacyEnvelope = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: unknown;
  page?: {total?: number};
  total?: number;
};

function legacyUrl(context: ObservationRoomApiContext, path: string) {
  const configuredBase = context.apiBaseUrl.trim();
  const origin = configuredBase.startsWith('http')
    ? new URL(configuredBase).origin
    : window.location.origin;
  return `${origin}${path}`;
}

async function requestLegacy(
  context: ObservationRoomApiContext,
  path: string,
  payload: Record<string, string | number>
): Promise<LegacyEnvelope> {
  if (!context.projectId) {
    throw new ObservationRoomApiError('当前菜单未提供项目 ID，无法访问留观病区数据', 400);
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  let response: Response;
  try {
    response = await fetch(legacyUrl(context, path), {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({...payload, projectId: context.projectId})
    });
  } catch (error) {
    throw new ObservationRoomApiError(
      error instanceof Error ? error.message : '留观病区接口请求失败',
      0
    );
  }

  let result: LegacyEnvelope;
  try {
    result = await response.json() as LegacyEnvelope;
  } catch {
    throw new ObservationRoomApiError(`留观病区接口请求失败（HTTP ${response.status}）`, response.status);
  }

  if (!response.ok || (result.code !== undefined && result.code !== 200)) {
    throw new ObservationRoomApiError(
      result.message || result.msg || `留观病区接口请求失败（HTTP ${response.status}）`,
      response.status,
      result.errorCode || ''
    );
  }
  return result;
}

function recordsFrom(value: unknown): ObservationPatient[] {
  if (Array.isArray(value)) return value as ObservationPatient[];
  if (!value || typeof value !== 'object') return [];
  const source = value as {rows?: unknown; list?: unknown; records?: unknown; beds?: unknown};
  const records = source.rows ?? source.list ?? source.records ?? source.beds;
  return Array.isArray(records) ? records as ObservationPatient[] : [];
}

function totalFrom(result: LegacyEnvelope, rows: ObservationPatient[]) {
  if (result.page?.total !== undefined) return Number(result.page.total);
  if (result.total !== undefined) return Number(result.total);
  if (result.data && typeof result.data === 'object') {
    const data = result.data as {total?: unknown; page?: {total?: unknown}};
    if (data.total !== undefined) return Number(data.total);
    if (data.page?.total !== undefined) return Number(data.page.total);
  }
  return rows.length;
}

/**
 * 查询留观病区患者。旧版使用 pageLgLqPatient，Go 服务保留该兼容入口，
 * 并通过项目权限和患者数据范围过滤结果；页面不得在前端补齐或假分页。
 */
export async function listObservationPatients(
  context: ObservationRoomApiContext,
  query: ObservationPatientQuery
): Promise<ObservationPatientPage> {
  const result = await requestLegacy(context, '/emis/emg/pageLgLqPatient.json', {
    pageNum: query.pageNum,
    pageSize: query.pageSize,
    startTime: query.startTime || '',
    endTime: query.endTime || '',
    cstNam: query.cstNam || '',
    vstCad: query.vstCad || '',
    cstDspCod: query.cstDspCod || '',
    emgDepCod: query.emgDepCod || '',
    usingBed: query.usingBed ? '1' : '',
    noWriteWs: query.noWriteWs ? '1' : '',
    shenqianStatus: query.shenqianStatus || '',
    emgFkCode: query.emgFkCode || ''
  });
  const rows = recordsFrom(result.data);
  return {rows, total: totalFrom(result, rows)};
}

/** 查询旧版留观床位一览。床位接口当前由 Go 兼容层负责权限校验。 */
export async function listObservationBeds(
  context: ObservationRoomApiContext,
  inBed = '2'
): Promise<ObservationBed[]> {
  const result = await requestLegacy(context, '/emis/bed/getEmidBedEmgInfo.json', {inBed});
  return recordsFrom(result.data) as ObservationBed[];
}

/** 查询留观/留抢待分配患者，沿用旧版 getWaitBedList 的分页契约。 */
export async function listWaitingPatients(
  context: ObservationRoomApiContext,
  pageNum = 1,
  pageSize = 50
): Promise<ObservationPatientPage> {
  const result = await requestLegacy(context, '/emis/emg/getWaitBedList.json', {pageNum, pageSize});
  const rows = recordsFrom(result.data);
  return {rows, total: totalFrom(result, rows)};
}

/** 换床由后端事务完成，成功后调用方应重新查询床位。 */
export async function moveObservationPatient(
  context: ObservationRoomApiContext,
  oldBedId: string | number,
  newBedId: string | number,
  emgSeq: string | number
) {
  await requestLegacy(context, '/emis/bed/changeEmgBed.json', {oldBedId, newBedId, emgSeq});
}

/** 清空床位由后端完成患者与床位关系更新。 */
export async function clearObservationBed(
  context: ObservationRoomApiContext,
  bedid: string | number
) {
  await requestLegacy(context, '/emis/bed/updateBedEmgSeqIsNull.json', {bedid});
}
