import {
  NOT_MENU_PERMISSION_MODULE,
  type NotMenuPermissionApiContext,
  type NotMenuPermissionAvailability
} from './not-menu-permission-contract';

type ApiPayload = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: NotMenuPermissionAvailability;
};

export class NotMenuPermissionApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'NotMenuPermissionApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

function endpoint(context: NotMenuPermissionApiContext) {
  return `${context.apiBaseUrl.replace(/\/$/, '')}${NOT_MENU_PERMISSION_MODULE.apiPath}`;
}

function headers(context: NotMenuPermissionApiContext) {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

function messageOf(payload: ApiPayload, status: number) {
  return payload.message || payload.msg || `权限中转接口请求失败（HTTP ${status}）`;
}

export async function getNotMenuPermissionAvailability(context: NotMenuPermissionApiContext) {
  const response = await fetch(endpoint(context), {
    method: 'GET',
    credentials: 'include',
    headers: headers(context)
  });

  let payload: ApiPayload;
  try {
    payload = await response.json() as ApiPayload;
  } catch {
    throw new NotMenuPermissionApiError(`权限中转接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }

  if (!response.ok && response.status !== 501) {
    throw new NotMenuPermissionApiError(messageOf(payload, response.status), response.status, payload.errorCode);
  }

  return {
    httpStatus: response.status,
    availability: payload.data,
    errorCode: payload.errorCode || payload.data?.errorCode || ''
  };
}
