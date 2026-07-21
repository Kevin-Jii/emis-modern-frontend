import {
  NOT_THIRD_LOGIN_MODULE,
  type NotThirdLoginApiContext,
  type NotThirdLoginAvailability
} from './not-third-login-contract';

type ApiPayload = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: NotThirdLoginAvailability;
};

export class NotThirdLoginApiError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly availability?: NotThirdLoginAvailability;

  constructor(message: string, status: number, errorCode = '', availability?: NotThirdLoginAvailability) {
    super(message);
    this.name = 'NotThirdLoginApiError';
    this.status = status;
    this.errorCode = errorCode;
    this.availability = availability;
  }
}

function endpoint(context: NotThirdLoginApiContext) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId.trim()) {
    throw new NotThirdLoginApiError('未配置项目 ID，无法请求第三方登录入口', 400, 'VALIDATION_ERROR');
  }
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${NOT_THIRD_LOGIN_MODULE.apiPath}`;
}

function errorMessage(payload: ApiPayload, status: number) {
  return payload.message || payload.msg || `第三方登录入口请求失败（HTTP ${status}）`;
}

/** POST /api/v1/projects/{projectId}/not-third-login/entry. */
export async function resolveNotThirdLogin(context: NotThirdLoginApiContext) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  const response = await fetch(endpoint(context), {
    method: 'POST',
    credentials: 'include',
    headers,
    body: '{}'
  });

  let payload: ApiPayload;
  try {
    payload = await response.json() as ApiPayload;
  } catch {
    throw new NotThirdLoginApiError(
      `第三方登录入口返回了无法识别的响应（HTTP ${response.status}）`,
      response.status
    );
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new NotThirdLoginApiError(
      errorMessage(payload, response.status),
      response.status,
      payload.errorCode || '',
      payload.data
    );
  }
  return payload;
}
