export type ConsultationRegistrationApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type ConsultationRegistrationRow = {
  cstSeq?: string | number;
  cstNam?: string;
  cstZd?: string;
  hzTopic?: string;
  cstDepName?: string;
  vstCad?: string;
  cstTzDat?: string;
};

export type ConsultationRegistrationSignInput = {
  employeeNo: string;
  signTime: string;
  consultationSequenceCsv: string;
  departmentCode: string;
};

export class ConsultationRegistrationApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'ConsultationRegistrationApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

type ApiEnvelope<T = unknown> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

function resourceUrl(context: ConsultationRegistrationApiContext, path: string) {
  if (!context.projectId) throw new ConsultationRegistrationApiError('当前菜单未提供项目 ID，无法访问会诊登记', 400);
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  context: ConsultationRegistrationApiContext,
  path: string,
  options: {method: string; query?: Record<string, string>; body?: unknown}
) {
  const url = new URL(resourceUrl(context, path), window.location.origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method,
      credentials: 'include',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
  } catch (error) {
    throw new ConsultationRegistrationApiError(error instanceof Error ? error.message : '会诊登记请求失败', 0);
  }

  let payload: ApiEnvelope<T> = {};
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new ConsultationRegistrationApiError(`接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new ConsultationRegistrationApiError(
      payload.message || payload.msg || `接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

/** GET /api/v1/projects/{projectId}/consultation-registration/consultants. */
export async function listConsultationRegistrations(
  context: ConsultationRegistrationApiContext,
  employeeNo: string
) {
  const rows = await requestJson<ConsultationRegistrationRow[]>(context, '/consultation-registration/consultants', {
    method: 'GET', query: {empid: employeeNo}
  });
  return Array.isArray(rows) ? rows : [];
}

/** POST /api/v1/projects/{projectId}/consultation-registration/sign. */
export async function signConsultationRegistrations(
  context: ConsultationRegistrationApiContext,
  input: ConsultationRegistrationSignInput
) {
  return requestJson<unknown>(context, '/consultation-registration/sign', {method: 'POST', body: input});
}
