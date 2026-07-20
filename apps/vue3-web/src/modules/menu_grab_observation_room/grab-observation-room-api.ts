import type {AuthUser} from '@emis/shared-store';

export type GrabObservationRoomApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
  user?: AuthUser | null;
};

export type GrabPatient = Record<string, unknown> & {
  emgSeq?: string | number;
  emgDepCod?: string;
  emgDepCodName?: string;
  cstAge?: string;
  cstAgeCodeNam?: string;
};

export type GrabPatientListQuery = {
  pageNum: number;
  pageSize: number;
  startTime?: string;
  endTime?: string;
  condition?: string;
  cstNam?: string;
  vstCad?: string;
  cstDspCod?: string;
  emgDepCod?: string;
  emgFkCode?: string;
  usingBed?: boolean;
  noWriteWs?: boolean;
};

export type GrabPatientListResult = {rows: GrabPatient[]; total: number};

export class GrabObservationRoomApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'GrabObservationRoomApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

type ApiEnvelope = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: unknown;
  page?: {total?: number};
  total?: number;
};

function legacyEndpoint(context: GrabObservationRoomApiContext) {
  const base = context.apiBaseUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');
  return `${base}/emis/emg/getLqEmgListByPageAndConditons.json`;
}

function responseRows(payload: ApiEnvelope): GrabPatient[] {
  if (Array.isArray(payload.data)) return payload.data as GrabPatient[];
  if (!payload.data || typeof payload.data !== 'object') return [];
  const data = payload.data as {rows?: unknown; list?: unknown};
  const rows = data.rows ?? data.list;
  return Array.isArray(rows) ? rows as GrabPatient[] : [];
}

function responseTotal(payload: ApiEnvelope) {
  if (payload.page?.total !== undefined) return Number(payload.page.total);
  if (payload.total !== undefined) return Number(payload.total);
  if (payload.data && typeof payload.data === 'object') {
    const data = payload.data as {total?: unknown};
    if (data.total !== undefined) return Number(data.total);
  }
  return 0;
}

/**
 * 查询抢救与留观患者。
 * 旧版页面使用 POST /emis/emg/getLqEmgListByPageAndConditons.json；Go 服务
 * 保留该真实兼容入口并把 projectId 映射到项目患者查询，接口仍由 Bearer
 * Token 和 PATIENT 查询权限保护。不要把此请求改成本地数据或前端假分页。
 */
export async function listGrabPatients(
  context: GrabObservationRoomApiContext,
  query: GrabPatientListQuery
): Promise<GrabPatientListResult> {
  if (!context.projectId) {
    throw new GrabObservationRoomApiError('当前菜单未提供项目 ID，无法查询抢救与留观患者', 400);
  }

  const payload: Record<string, string | number> = {
    projectId: context.projectId,
    pageNum: query.pageNum,
    pageSize: query.pageSize,
    startTime: query.startTime || '',
    endTime: query.endTime || '',
    condition: query.condition || '',
    cstNam: query.cstNam || '',
    vstCad: query.vstCad || '',
    cstDspCod: query.cstDspCod || '',
    emgDepCod: query.emgDepCod || '',
    emgFkCode: query.emgFkCode || '',
    usingBed: query.usingBed ? '1' : '',
    noWriteWs: query.noWriteWs ? '1' : ''
  };
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  let response: Response;
  try {
    response = await fetch(new URL(legacyEndpoint(context), window.location.origin), {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify(payload)
    });
  } catch (error) {
    throw new GrabObservationRoomApiError(error instanceof Error ? error.message : '抢救与留观患者请求失败', 0);
  }

  let result: ApiEnvelope;
  try {
    result = await response.json() as ApiEnvelope;
  } catch {
    throw new GrabObservationRoomApiError(`接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (result.code !== undefined && result.code !== 200)) {
    throw new GrabObservationRoomApiError(
      result.message || result.msg || `接口请求失败（HTTP ${response.status}）`,
      response.status,
      result.errorCode || ''
    );
  }

  return {rows: responseRows(result), total: responseTotal(result)};
}
