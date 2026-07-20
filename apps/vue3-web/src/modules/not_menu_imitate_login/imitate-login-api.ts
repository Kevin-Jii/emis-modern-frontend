export type ImitateLoginApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type ImitateLoginEntry = {
  employeeNo: string;
  visitCard: string;
  mode: string;
  systemId: string;
  patientNumber?: string;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

export class ImitateLoginApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'ImitateLoginApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

function entryUrl(context: ImitateLoginApiContext) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId.trim()) {
    throw new ImitateLoginApiError('未配置项目 ID，无法请求模拟登录入口', 400, 'VALIDATION_ERROR');
  }
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/not-menu-imitate-login/entry`;
}

/** POST /api/v1/projects/{projectId}/not-menu-imitate-login/entry. */
export async function resolveImitateLogin(
  context: ImitateLoginApiContext,
  entry: ImitateLoginEntry
) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  const response = await fetch(entryUrl(context), {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(entry)
  });
  let payload: ApiEnvelope<unknown>;
  try {
    payload = await response.json() as ApiEnvelope<unknown>;
  } catch {
    throw new ImitateLoginApiError(
      `模拟登录接口返回了无法识别的响应（HTTP ${response.status}）`,
      response.status
    );
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new ImitateLoginApiError(
      payload.message || payload.msg || `模拟登录接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data;
}
