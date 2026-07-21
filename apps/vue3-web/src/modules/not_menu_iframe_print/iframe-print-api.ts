export type IframePrintApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type IframePrintCapability = {
  moduleCode: 'NOT_MENU_IFRAME_PRINT';
  sourcePrefix: 'not-menu-iframe-print';
  tableName: 'emis_not_menu_iframe_print';
  status: 'MODULE_UNAVAILABLE';
  payloadSource: 'parent_window_dom';
  serverDataContract: false;
  message: string;
  missingContracts: string[];
  acceptsRemoteUrl: false;
  acceptsHtml: false;
  persistsHtml: false;
};

export class IframePrintApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly capability?: IframePrintCapability;

  constructor(message: string, status: number, code = 'API_ERROR', capability?: IframePrintCapability) {
    super(message);
    this.name = 'IframePrintApiError';
    this.status = status;
    this.code = code;
    this.capability = capability;
  }
}

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

function requestUrl(context: IframePrintApiContext) {
  const base = context.apiBaseUrl.trim().replace(/\/$/, '') || '/api';
  if (!context.projectId.trim()) throw new IframePrintApiError('缺少项目 ID，无法检查打印页面权限', 400, 'VALIDATION_ERROR');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/not-menu-iframe-print/capability`;
}

export async function getIframePrintCapability(context: IframePrintApiContext): Promise<IframePrintCapability> {
  const response = await fetch(requestUrl(context), {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(context.accessToken ? {Authorization: `Bearer ${context.accessToken}`} : {})
    }
  });

  let payload: ApiEnvelope<IframePrintCapability>;
  try {
    payload = await response.json() as ApiEnvelope<IframePrintCapability>;
  } catch {
    throw new IframePrintApiError(`打印页面能力接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== response.status && payload.code !== 200)) {
    throw new IframePrintApiError(
      payload.message || payload.msg || `打印页面能力接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || 'API_ERROR',
      payload.data
    );
  }
  if (!payload.data) throw new IframePrintApiError('打印页面能力接口缺少 data', response.status, 'INVALID_RESPONSE');
  return payload.data;
}
