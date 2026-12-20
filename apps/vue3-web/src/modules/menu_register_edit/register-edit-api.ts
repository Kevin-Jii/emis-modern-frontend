import type {PreTriageDictionaryOption} from '../pre-triage/pre-triage-api';

export type RegisterEditApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type RegisterEditPermissions = {
  query: boolean;
  update: boolean;
  delete: boolean;
};

export type RegisterEditDetail = {
  patientId: number;
  projectId: number;
  emgSeq: number;
  version: number;
  fields: Record<string, unknown>;
  registration?: Record<string, unknown>;
  permissions?: RegisterEditPermissions;
  [group: string]: unknown;
};

export type RegisterEditBed = {
  bedid?: string;
  bedId?: string;
  bedNum?: string;
  bedPlace?: string;
  occupied?: boolean;
  selected?: boolean;
};

export type RegisterEditDepartment = {
  id: number;
  comno: string;
  comcname: string;
};

export type RegisterEditDepartmentPage = {
  rows: RegisterEditDepartment[];
  total: number;
  pageNum: number;
  pageSize: number;
};

export type RegisterEditOutcome = {
  sqlSeq: number;
  emgSeq: number;
  sqlDat: string;
  sqlStaCod: string;
  sqlDepCod: string;
  sqlBed: string;
  sqlInpatientNum: string;
  sqlDes: string;
  sqlNurNam: string;
  sqlRemark: string;
  remark: string;
  version: number;
};

export class RegisterEditApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'RegisterEditApiError';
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
  page?: {total?: number; pageNum?: number; pageSize?: number};
};

function projectApiUrl(context: RegisterEditApiContext, path: string) {
  if (!context.projectId.trim()) {
    throw new RegisterEditApiError('当前菜单未提供项目 ID，无法访问登记编辑数据', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '') || '/api';
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  context: RegisterEditApiContext,
  path: string,
  options: {
    method?: string;
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
  } = {}
): Promise<ApiEnvelope<T>> {
  const target = new URL(projectApiUrl(context, path), window.location.origin);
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
    throw new RegisterEditApiError(error instanceof Error ? error.message : '登记编辑接口请求失败', 0);
  }
  if (response.status === 204) return {code: 200};
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new RegisterEditApiError(`登记编辑接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new RegisterEditApiError(
      payload.message || payload.msg || `登记编辑接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload;
}

function requireEmgSeq(emgSeq: string | number) {
  const sequence = String(emgSeq).trim();
  if (!/^[1-9]\d*$/.test(sequence)) {
    throw new RegisterEditApiError('emgSeq 必须是有效的患者就诊序号', 400, 'EMG_SEQ_REQUIRED');
  }
  return sequence;
}

export async function getRegisterEditDetail(context: RegisterEditApiContext, emgSeq: string | number) {
  const payload = await requestJson<RegisterEditDetail>(context, '/pre-triage/empbyempseq', {
    query: {emgSeq: requireEmgSeq(emgSeq)}
  });
  if (!payload.data) throw new RegisterEditApiError('登记编辑详情为空', 500, 'EMPTY_DETAIL');
  return payload.data;
}

export async function getRegisterEditDictionaries(context: RegisterEditApiContext, typeCode = '') {
  const payload = await requestJson<Record<string, PreTriageDictionaryOption[]>>(
    context,
    '/pre-triage/yyfz-dictionary-info-list',
    {query: {type: typeCode, typeCode}}
  );
  return payload.data || {};
}

export async function getRegisterEditBeds(context: RegisterEditApiContext, emgSeq: string | number, typeCode = '') {
  const payload = await requestJson<RegisterEditBed[]>(context, '/rescue-observation/emis-bed-inf-by-type-code', {
    query: {emgSeq: requireEmgSeq(emgSeq), typeCode}
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function saveRegisterEdit(
  context: RegisterEditApiContext,
  emgSeq: string | number,
  version: number,
  fields: Record<string, unknown>
) {
  const payload = await requestJson<RegisterEditDetail>(context, '/registrations/emg-info', {
    method: 'PUT',
    body: {emgSeq: Number(requireEmgSeq(emgSeq)), version, fields}
  });
  if (!payload.data) throw new RegisterEditApiError('登记编辑保存结果为空', 500, 'EMPTY_DETAIL');
  return payload.data;
}

export async function listRegisterEditDepartments(
  context: RegisterEditApiContext,
  query: {condition?: string; pageNum: number; pageSize: number}
) {
  const payload = await requestJson<RegisterEditDepartment[]>(context, '/registrations/base-org-depart-list-by-page', {
    query
  });
  return {
    rows: Array.isArray(payload.data) ? payload.data : [],
    total: Number(payload.page?.total || 0),
    pageNum: Number(payload.page?.pageNum || query.pageNum),
    pageSize: Number(payload.page?.pageSize || query.pageSize)
  } satisfies RegisterEditDepartmentPage;
}

export async function listRegisterEditOutcomes(context: RegisterEditApiContext, emgSeq: string | number) {
  const payload = await requestJson<RegisterEditOutcome[]>(context, '/registrations/sql-info-by-emg-seq', {
    query: {emgSeq: requireEmgSeq(emgSeq)}
  });
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function updateRegisterEditOutcomeTime(
  context: RegisterEditApiContext,
  input: {sqlSeq: number; emgSeq: number; sqlDat: string; version: number}
) {
  const payload = await requestJson<RegisterEditOutcome>(context, '/registrations/sql-info-by-emg-seq', {
    method: 'PUT',
    body: input
  });
  if (!payload.data) throw new RegisterEditApiError('转归时间更新结果为空', 500, 'EMPTY_OUTCOME');
  return payload.data;
}

export async function deleteRegisterEditOutcome(
  context: RegisterEditApiContext,
  sqlSeq: number,
  version: number
) {
  await requestJson<undefined>(context, '/registrations/sql-info-by-emg-seq', {
    method: 'DELETE',
    query: {sqlSeq, version}
  });
}
