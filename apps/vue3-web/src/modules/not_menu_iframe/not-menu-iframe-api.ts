export type NotMenuIframeApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type NotMenuIframeAvailability = {
  projectId: number;
  moduleCode: 'NOT_MENU_IFRAME' | string;
  sourcePrefix: 'not-menu-iframe' | string;
  tableName: 'emis_not_menu_iframe' | string;
  status: 'UNAVAILABLE' | string;
  reason: string;
  targetUrl?: string;
};

type ApiResponse<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

export class NotMenuIframeApiError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly data?: NotMenuIframeAvailability;

  constructor(message: string, status: number, errorCode = '', data?: NotMenuIframeAvailability) {
    super(message);
    this.name = 'NotMenuIframeApiError';
    this.status = status;
    this.errorCode = errorCode;
    this.data = data;
  }
}

function projectUrl(context: NotMenuIframeApiContext) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId.trim()) throw new NotMenuIframeApiError('未配置项目 ID，无法加载嵌入页面', 400, 'VALIDATION_ERROR');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/not-menu-iframe`;
}

export async function getNotMenuIframeAvailability(context: NotMenuIframeApiContext) {
  const response = await fetch(projectUrl(context), {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(context.accessToken ? {Authorization: `Bearer ${context.accessToken}`} : {})
    }
  });

  let payload: ApiResponse<NotMenuIframeAvailability>;
  try {
    payload = await response.json() as ApiResponse<NotMenuIframeAvailability>;
  } catch {
    throw new NotMenuIframeApiError(`嵌入页面接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new NotMenuIframeApiError(
      payload.message || payload.msg || `嵌入页面接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || '',
      payload.data
    );
  }
  return payload.data ?? null;
}
