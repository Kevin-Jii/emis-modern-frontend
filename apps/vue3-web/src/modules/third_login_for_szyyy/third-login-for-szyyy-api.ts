import {
  THIRD_LOGIN_FOR_SZYYY_MODULE,
  type ThirdLoginForSzyyyAvailability,
  type ThirdLoginForSzyyyEntry
} from './third-login-for-szyyy-contract';

export type ThirdLoginForSzyyyApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

type ApiPayload = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: ThirdLoginForSzyyyAvailability;
};

export class ThirdLoginForSzyyyApiError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly availability?: ThirdLoginForSzyyyAvailability;

  constructor(message: string, status: number, errorCode = '', availability?: ThirdLoginForSzyyyAvailability) {
    super(message);
    this.name = 'ThirdLoginForSzyyyApiError';
    this.status = status;
    this.errorCode = errorCode;
    this.availability = availability;
  }
}

function endpoint(context: ThirdLoginForSzyyyApiContext) {
  const projectId = context.projectId.trim();
  if (!projectId) throw new ThirdLoginForSzyyyApiError('未配置项目 ID，无法请求第三方登录入口', 400, 'VALIDATION_ERROR');
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(projectId)}${THIRD_LOGIN_FOR_SZYYY_MODULE.apiPath}`;
}

/** POST /api/v1/projects/{projectId}/third-login-for-szyyy/entry. */
export async function checkThirdLoginForSzyyy(
  context: ThirdLoginForSzyyyApiContext,
  entry: ThirdLoginForSzyyyEntry
) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  const response = await fetch(endpoint(context), {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(entry)
  });
  let payload: ApiPayload;
  try {
    payload = await response.json() as ApiPayload;
  } catch {
    throw new ThirdLoginForSzyyyApiError(`第三方登录接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  const errorCode = payload.errorCode || '';
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    if (response.status === 501) {
      throw new ThirdLoginForSzyyyApiError(
        payload.message || payload.msg || '第三方登录能力暂未就绪',
        response.status,
        errorCode,
        payload.data
      );
    }
    throw new ThirdLoginForSzyyyApiError(
      payload.message || payload.msg || `第三方登录接口请求失败（HTTP ${response.status}）`,
      response.status,
      errorCode,
      payload.data
    );
  }
  return payload.data;
}
