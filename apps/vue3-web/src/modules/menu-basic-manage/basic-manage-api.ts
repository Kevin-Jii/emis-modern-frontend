export type BasicManageApiContext = {
  apiBaseUrl: string;
  accessToken?: string;
};

export type AdminResourcePermission = {
  key: string;
  label: string;
  readOnly: boolean;
  permissions: {
    read: boolean;
    create: boolean;
    update: boolean;
    delete: boolean;
  };
};

export type DictionaryType = {
  dict_id: number;
  dict_name: string;
  dict_type: string;
  status: string;
  remark?: string;
};

export type DictionaryItem = {
  dict_code: number;
  dict_sort: number;
  dict_label: string;
  dict_value: string;
  dict_type: string;
  status: string;
  remark?: string;
};

export type DictionaryTypeInput = {
  dictName: string;
  dictType: string;
  status: string;
  remark: string;
};

export type DictionaryItemInput = {
  dictSort: number;
  dictLabel: string;
  dictValue: string;
  dictType: string;
  status: string;
  remark: string;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
  total?: number;
};

export class BasicManageApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'BasicManageApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

function resourceUrl(context: BasicManageApiContext, resource: string, id?: string | number) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  const suffix = id === undefined ? resource : `${resource}/${encodeURIComponent(String(id))}`;
  return `${base}/v1/admin/${suffix}`;
}

async function requestJson<T>(
  url: string,
  context: BasicManageApiContext,
  options: {method: string; body?: unknown}
): Promise<T> {
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  const response = await fetch(new URL(url, window.location.origin), {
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
    throw new BasicManageApiError(`接口请求失败（HTTP ${response.status}）`, response.status);
  }

  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new BasicManageApiError(
      payload.message || payload.msg || `接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function listFromResponse<T>(data: T[] | undefined) {
  return Array.isArray(data) ? data : [];
}

/**
 * 查询当前用户对管理资源的实际操作能力。
 * Method/Path: GET /api/v1/admin/resources；权限由后端按当前登录人计算。
 */
export async function getAdminResourcePermissions(context: BasicManageApiContext) {
  const data = await requestJson<AdminResourcePermission[]>(resourceUrl(context, 'resources'), context, {method: 'GET'});
  return listFromResponse(data);
}

/**
 * 查询一个管理资源的全部记录。
 * Method/Path: GET /api/v1/admin/{resource}；当前后端返回 data 数组和 total，不在前端补造分页数据。
 */
export async function listAdminResource<T>(context: BasicManageApiContext, resource: string) {
  const data = await requestJson<T[]>(resourceUrl(context, resource), context, {method: 'GET'});
  return listFromResponse(data);
}

/**
 * 创建字典类型或字典数据。
 * Method/Path: POST /api/v1/admin/{resource}；字段名沿用 Go 管理资源契约的 camelCase DTO。
 */
export async function createAdminResource<T>(context: BasicManageApiContext, resource: string, body: unknown) {
  return requestJson<T>(resourceUrl(context, resource), context, {method: 'POST', body});
}

/**
 * 作废字典类型或字典数据。
 * Method/Path: DELETE /api/v1/admin/{resource}/{id}；字典数据的资源 ID 是 dict_code。
 */
export async function deleteAdminResource(context: BasicManageApiContext, resource: string, id: string | number) {
  await requestJson<void>(resourceUrl(context, resource, id), context, {method: 'DELETE'});
}
