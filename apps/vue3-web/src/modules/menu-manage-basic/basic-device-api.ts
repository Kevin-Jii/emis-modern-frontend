import type {EquipmentDevice} from '../equipment/equipment-api';

export type BasicDeviceApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type BasicDeviceInput = {
  deviceTypeCode: string;
  deviceNumber: string;
  orderNumber: number;
  version?: number;
};

export type BasicDevicePage = {
  rows: EquipmentDevice[];
  total: number;
  pageNum: number;
  pageSize: number;
};

export type BasicDeviceTypeOption = {
  infocode: string;
  info: string;
};

export class BasicDeviceApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'BasicDeviceApiError';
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

function resourceUrl(context: BasicDeviceApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId) throw new BasicDeviceApiError('未配置项目 ID，无法请求设备台账', 400);
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  url: string,
  context: BasicDeviceApiContext,
  options: {method: string; query?: Record<string, unknown>; body?: unknown}
): Promise<T> {
  const target = new URL(url, window.location.origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') target.searchParams.set(key, String(value));
  });
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(target, {
    method: options.method,
    credentials: 'include',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  if (response.status === 204) return undefined as T;

  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new BasicDeviceApiError(`设备台账接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new BasicDeviceApiError(
      payload.message || payload.msg || `设备台账接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function normalizePage(data: BasicDevicePage | undefined): BasicDevicePage {
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || 1),
    pageSize: Number(data?.pageSize || 500)
  };
}

/** 查询项目设备台账。GET 同时支持 BASIC_DEVICE 与 PRE_TRIAGE_LEASE 的查询权限。 */
export async function listBasicDevices(
  context: BasicDeviceApiContext,
  query: {deviceTypeCode?: string; deviceState?: string}
) {
  const data = await requestJson<BasicDevicePage>(
    resourceUrl(context, '/equipment/devices'),
    context,
    {method: 'GET', query: {...query, pageNum: 1, pageSize: 500}}
  );
  return normalizePage(data);
}

/** 查询项目字典中的设备类型。设备写入由后端再次校验该编码。 */
export async function listBasicDeviceTypes(context: BasicDeviceApiContext) {
  const data = await requestJson<{itemsByType?: Record<string, BasicDeviceTypeOption[]>}>(
    resourceUrl(context, '/dictionaries/items'),
    context,
    {method: 'GET', query: {typeCodes: 'LEASE_DEVICE_TYPE'}}
  );
  return Array.isArray(data?.itemsByType?.LEASE_DEVICE_TYPE) ? data.itemsByType.LEASE_DEVICE_TYPE : [];
}

/** 新建设备台账。projectId、状态、归属和审计字段由后端生成。 */
export async function createBasicDevice(context: BasicDeviceApiContext, input: BasicDeviceInput) {
  return requestJson<EquipmentDevice>(resourceUrl(context, '/equipment/devices'), context, {method: 'POST', body: input});
}

/** 使用设备 version 更新台账，避免覆盖其他用户刚提交的变更。 */
export async function updateBasicDevice(context: BasicDeviceApiContext, id: number, input: BasicDeviceInput) {
  return requestJson<EquipmentDevice>(resourceUrl(context, `/equipment/devices/${id}`), context, {method: 'PUT', body: input});
}

/** 删除可用设备台账。借出或维修中的设备由后端拒绝删除。 */
export async function deleteBasicDevice(context: BasicDeviceApiContext, id: number, version: number) {
  await requestJson<void>(resourceUrl(context, `/equipment/devices/${id}`), context, {method: 'DELETE', query: {version}});
}
