export type GradeformsMode = 'braden' | 'rating' | 'sys-assess';

export type GradeformsApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
  origin?: string;
  fetcher?: typeof globalThis.fetch;
};

export type GradeRecord = Record<string, unknown>;

export type GradeRecordPage = {
  rows: GradeRecord[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: GradeRecordPermissions;
};

export type GradeRecordPermissions = {
  query: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
};

export type GradeRecordListOptions = {
  assessmentKind?: string;
  pageNum?: number;
  pageSize?: number;
};

export type GradeformDictionaryItem = {
  infocode?: string | number;
  info?: string;
  remark?: string | number;
};

export class GradeformsApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'GradeformsApiError';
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

function projectUrl(context: GradeformsApiContext, mode: GradeformsMode, recordId?: unknown) {
  if (!context.projectId.trim()) {
    throw new GradeformsApiError('未配置项目 ID，无法请求评分评估记录', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  const collection = `${base}/v1/projects/${encodeURIComponent(context.projectId)}/gradeforms/${mode}`;
  return recordId === undefined ? collection : `${collection}/${encodeURIComponent(String(recordId))}`;
}

function requestHeaders(context: GradeformsApiContext) {
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  return headers;
}

function requestUrl(context: GradeformsApiContext, value: string) {
  try {
    return new URL(value);
  } catch {
    const runtimeOrigin = context.origin
      || (typeof globalThis.location === 'object' ? globalThis.location.origin : '');
    if (!runtimeOrigin) {
      throw new GradeformsApiError(
        '评分插件使用相对 API 地址时必须提供 origin',
        500,
        'PLUGIN_ORIGIN_REQUIRED'
      );
    }
    return new URL(value, runtimeOrigin);
  }
}

function requestFetch(context: GradeformsApiContext) {
  const fetcher = context.fetcher || globalThis.fetch;
  if (typeof fetcher !== 'function') {
    throw new GradeformsApiError('当前宿主没有提供 fetch 实现', 500, 'PLUGIN_FETCH_REQUIRED');
  }
  return fetcher;
}

async function requestJson<T>(context: GradeformsApiContext, url: string | URL, init: RequestInit = {}): Promise<T> {
  const response = await requestFetch(context)(url, {
    credentials: 'include',
    ...init,
    headers: {...requestHeaders(context), ...(init.headers || {})}
  });
  if (response.status === 204) return undefined as T;

  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new GradeformsApiError(`评分评估接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new GradeformsApiError(
      payload.message || payload.msg || `评分评估接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function isRecord(value: unknown): value is GradeRecord {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export async function listGradeRecords(
  context: GradeformsApiContext,
  mode: GradeformsMode,
  emgSeq: string,
  options: GradeRecordListOptions = {}
): Promise<GradeRecordPage> {
  const target = requestUrl(context, projectUrl(context, mode));
  target.searchParams.set('emgSeq', emgSeq);
  target.searchParams.set('pageNum', String(options.pageNum || 1));
  target.searchParams.set('pageSize', String(options.pageSize || 100));
  if (options.assessmentKind) target.searchParams.set('assessmentKind', options.assessmentKind);
  const data = await requestJson<unknown>(context, target);
  const source = isRecord(data) ? data : {};
  const rows = Array.isArray(source.rows) ? source.rows.filter(isRecord) : [];
  const total = Number(source.total ?? rows.length);
  const pageNum = Number(source.pageNum ?? options.pageNum ?? 1);
  const pageSize = Number(source.pageSize ?? options.pageSize ?? 100);
  const permissionSource = isRecord(source.permissions) ? source.permissions : {};
  return {
    rows,
    total: Number.isFinite(total) ? total : rows.length,
    pageNum: Number.isFinite(pageNum) ? pageNum : 1,
    pageSize: Number.isFinite(pageSize) ? pageSize : 100,
    permissions: {
      query: permissionSource.query === true,
      create: permissionSource.create === true,
      update: permissionSource.update === true,
      delete: permissionSource.delete === true
    }
  };
}

export async function getGradeRecord(
  context: GradeformsApiContext,
  mode: GradeformsMode,
  recordId: string | number
) {
  return requestJson<GradeRecord>(context, projectUrl(context, mode, recordId));
}

export async function getGradeformDictionaries(context: GradeformsApiContext, typeCodes: string[]) {
  if (!typeCodes.length) return {};
  const base = context.apiBaseUrl.replace(/\/$/, '');
  const target = requestUrl(
    context,
    `${base}/v1/projects/${encodeURIComponent(context.projectId)}/dictionaries/items`
  );
  target.searchParams.set('typeCodes', typeCodes.join(','));
  const data = await requestJson<unknown>(context, target);
  const source = isRecord(data) && isRecord(data.itemsByType) ? data.itemsByType : {};
  const result: Record<string, GradeformDictionaryItem[]> = {};
  for (const typeCode of typeCodes) {
    const items = source[typeCode];
    result[typeCode] = Array.isArray(items) ? items.filter(isRecord) as GradeformDictionaryItem[] : [];
  }
  return result;
}

export async function createGradeRecord(
  context: GradeformsApiContext,
  mode: GradeformsMode,
  emgSeq: string,
  fields: Record<string, unknown>
) {
  return requestJson<GradeRecord>(context, projectUrl(context, mode), {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({emgSeq, fields})
  });
}

export async function updateGradeRecord(
  context: GradeformsApiContext,
  mode: GradeformsMode,
  recordId: string | number,
  emgSeq: string,
  version: number,
  fields: Record<string, unknown>
) {
  return requestJson<GradeRecord>(context, projectUrl(context, mode, recordId), {
    method: 'PUT',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({recordId, emgSeq, version, fields})
  });
}

export async function deleteGradeRecord(
  context: GradeformsApiContext,
  mode: GradeformsMode,
  record: GradeRecord
) {
  const recordId = record.recordId ?? record.id ?? (mode === 'rating' ? record.pgId : record.xtpgSeq);
  const version = Number(record.version);
  if (recordId === undefined || recordId === null || String(recordId).trim() === '') {
    throw new GradeformsApiError('记录缺少可删除的主键，未发送删除请求', 400, 'RECORD_ID_REQUIRED');
  }
  if (!Number.isInteger(version) || version <= 0) {
    throw new GradeformsApiError('记录缺少有效 version，请刷新后重试', 400, 'VERSION_REQUIRED');
  }
  const target = requestUrl(context, projectUrl(context, mode, recordId));
  target.searchParams.set('version', String(version));
  await requestJson<void>(context, target, {method: 'DELETE'});
}

export class GradeformsClient {
  constructor(readonly context: GradeformsApiContext) {}

  list(mode: GradeformsMode, emgSeq: string, options?: GradeRecordListOptions) {
    return listGradeRecords(this.context, mode, emgSeq, options);
  }

  get(mode: GradeformsMode, recordId: string | number) {
    return getGradeRecord(this.context, mode, recordId);
  }

  dictionaries(typeCodes: string[]) {
    return getGradeformDictionaries(this.context, typeCodes);
  }

  create(mode: GradeformsMode, emgSeq: string, fields: Record<string, unknown>) {
    return createGradeRecord(this.context, mode, emgSeq, fields);
  }

  update(
    mode: GradeformsMode,
    recordId: string | number,
    emgSeq: string,
    version: number,
    fields: Record<string, unknown>
  ) {
    return updateGradeRecord(this.context, mode, recordId, emgSeq, version, fields);
  }

  delete(mode: GradeformsMode, record: GradeRecord) {
    return deleteGradeRecord(this.context, mode, record);
  }
}
