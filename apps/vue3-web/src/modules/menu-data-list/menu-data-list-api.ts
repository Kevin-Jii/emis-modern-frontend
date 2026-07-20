export type MenuDataListApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type MenuDataListCondition = {
  attributeField: string;
  attributeName: string;
  listConditionType: string;
  listDictionaryCode?: string;
};

export type MenuDataListDictionaryItem = {
  infocode?: string | number;
  info?: string;
  value?: string | number;
  label?: string;
  [key: string]: unknown;
};

export type MenuDataListRow = Record<string, unknown> & {
  ID?: string | number;
  id?: string | number;
  state?: string | number | null;
};

export type MenuDataListModelInfo = {
  modelName?: string;
  listAuthor?: string | number[];
  [key: string]: unknown;
};

export type MenuDataListPage = {
  rows: MenuDataListRow[];
  total: number;
  modelInfo: MenuDataListModelInfo;
};

export type MenuDataListQuery = {
  modelCode: string;
  conditions: string;
  isNeedPage: boolean;
  pageNum: number;
  pageSize: number;
};

type ApiResponse<T> = {
  code?: number;
  message?: string;
  msg?: string;
  data?: T;
};

type ListPayload = {
  modelList?: {
    result?: unknown;
    page?: {total?: number};
  };
  modelInfo?: MenuDataListModelInfo;
  rows?: unknown;
  list?: unknown;
  total?: number;
};

type DictionaryPayload = {
  itemsByType?: Record<string, MenuDataListDictionaryItem[]>;
};

function projectUrl(context: MenuDataListApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

function headers(context: MenuDataListApiContext, hasBody = false): HeadersInit {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (hasBody) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

function errorMessage(payload: ApiResponse<unknown>, fallback: string) {
  return payload.message || payload.msg || fallback;
}

async function requestJson<T>(
  context: MenuDataListApiContext,
  path: string,
  options: {method: string; query?: Record<string, string | number | boolean | undefined>; body?: unknown}
): Promise<T> {
  const query = new URLSearchParams();
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value));
  });
  const url = `${projectUrl(context, path)}${query.toString() ? `?${query.toString()}` : ''}`;
  const response = await fetch(url, {
    method: options.method,
    credentials: 'include',
    headers: headers(context, options.body !== undefined),
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  let payload: ApiResponse<T>;
  try {
    payload = await response.json() as ApiResponse<T>;
  } catch {
    throw new Error(`接口返回了无法识别的响应（HTTP ${response.status}）`);
  }
  if (!response.ok) throw new Error(errorMessage(payload, `HTTP ${response.status}`));
  if (payload.code !== undefined && payload.code !== 200) {
    throw new Error(errorMessage(payload, `接口返回 code ${payload.code}`));
  }
  return payload.data as T;
}

/**
 * 查询动态数据列表的字段条件。
 * GET /api/v1/projects/{projectId}/base-data/list-condition；modelCode 来自认证菜单或兼容 URL。
 */
export async function getListConditions(context: MenuDataListApiContext, modelCode: string) {
  const data = await requestJson<unknown>(context, '/base-data/list-condition', {
    method: 'GET',
    query: {modelCode}
  });
  return Array.isArray(data) ? data as MenuDataListCondition[] : [];
}

/**
 * 查询动态数据列表。
 * GET /api/v1/projects/{projectId}/base-data/list；conditions 保持旧接口 JSON 字符串格式。
 */
export async function getList(context: MenuDataListApiContext, query: MenuDataListQuery): Promise<MenuDataListPage> {
  const data = await requestJson<ListPayload>(context, '/base-data/list', {
    method: 'GET',
    query
  });
  const modelList = data?.modelList;
  const rows = modelList?.result ?? data?.rows ?? data?.list;
  const pageTotal = modelList?.page?.total ?? data?.total ?? 0;
  return {
    rows: Array.isArray(rows) ? rows as MenuDataListRow[] : [],
    total: Number(pageTotal) || 0,
    modelInfo: data?.modelInfo || {}
  };
}

/**
 * 查询动态表单条件依赖的项目字典。
 * GET /api/v1/projects/{projectId}/dictionaries/items；字典权限由后端会话和资源权限校验。
 */
export async function getDictionaryItems(context: MenuDataListApiContext, typeCodes: string[]) {
  if (!typeCodes.length) return {};
  const data = await requestJson<DictionaryPayload>(context, '/dictionaries/items', {
    method: 'GET',
    query: {typeCodes: typeCodes.join(',')}
  });
  return data?.itemsByType || {};
}

/**
 * 查询动态数据详情。
 * GET /api/v1/projects/{projectId}/base-data/data；businessId 和 modelCode 均来自当前列表记录。
 */
export async function getData(context: MenuDataListApiContext, businessId: string | number, modelCode: string) {
  return requestJson<MenuDataListRow>(context, '/base-data/data', {
    method: 'GET',
    query: {businessId, modelCode}
  });
}

/**
 * 新增动态数据。
 * POST /api/v1/projects/{projectId}/base-data/data；页面只提交用户编辑的 JSON 对象并补充 modelCode。
 */
export async function addData(context: MenuDataListApiContext, payload: MenuDataListRow) {
  return requestJson<unknown>(context, '/base-data/data', {method: 'POST', body: payload});
}

/**
 * 修改动态数据。
 * PUT /api/v1/projects/{projectId}/base-data/data；记录 ID 保留在 payload 中交给后端校验。
 */
export async function modifyData(context: MenuDataListApiContext, payload: MenuDataListRow) {
  return requestJson<unknown>(context, '/base-data/data', {method: 'PUT', body: payload});
}

/**
 * 删除动态数据。
 * DELETE /api/v1/projects/{projectId}/base-data/data；businessId 和 modelCode 组成旧契约的删除参数。
 */
export async function removeData(context: MenuDataListApiContext, businessId: string | number, modelCode: string) {
  return requestJson<unknown>(context, '/base-data/data', {
    method: 'DELETE',
    body: {businessId, modelCode}
  });
}

/**
 * 提交动态数据审批。
 * POST /api/v1/projects/{projectId}/base-data/submit-approva；仅在后端返回该资源时使用。
 */
export async function submitApproval(context: MenuDataListApiContext, businessId: string | number, modelCode: string) {
  return requestJson<unknown>(context, '/base-data/submit-approva', {
    method: 'POST',
    body: {businessId, modelCode}
  });
}
