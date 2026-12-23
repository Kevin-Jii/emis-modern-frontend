export type HealthEducationCatalogApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type HealthEducationCatalogItem = {
  itemId: number;
  projectId: number;
  itemNo: string;
  parentNo: string;
  itemName: string;
  spellCode: string;
  enableState: number;
  showOrder: number;
  content: string;
  remark: string;
  departmentId: number;
  ownerUserId: number;
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type HealthEducationCatalogPermissions = {
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
};

export type HealthEducationCatalogItemPage = {
  items: HealthEducationCatalogItem[];
  permissions: HealthEducationCatalogPermissions;
};

export type HealthEducationCatalogItemQuery = {
  keyword?: string;
  parentNo?: string;
  enableState?: number | '';
};

export type HealthEducationCatalogItemInput = {
  itemNo?: string;
  parentNo: string;
  itemName: string;
  spellCode: string;
  enableState: number;
  showOrder: number;
  content: string;
  remark: string;
  version?: number;
};

export class HealthEducationCatalogApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'HealthEducationCatalogApiError';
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

function projectUrl(context: HealthEducationCatalogApiContext, path = '') {
  if (!context.projectId.trim()) {
    throw new HealthEducationCatalogApiError('未配置项目 ID，无法请求健康教育目录', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/health-education/items${path}`;
}

function headers(context: HealthEducationCatalogApiContext, hasBody = false): HeadersInit {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (hasBody) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

function errorMessage(payload: ApiEnvelope<unknown>, fallback: string) {
  return payload.message || payload.msg || fallback;
}

async function requestJson<T>(
  context: HealthEducationCatalogApiContext,
  path: string,
  options: {method?: string; query?: Record<string, string | number | undefined>; body?: unknown} = {}
): Promise<T> {
  const search = new URLSearchParams();
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const query = search.toString();
  const response = await fetch(`${projectUrl(context, path)}${query ? `?${query}` : ''}`, {
    method: options.method || 'GET',
    credentials: 'include',
    headers: headers(context, options.body !== undefined),
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  if (response.status === 204) {
    return undefined as T;
  }
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new HealthEducationCatalogApiError(`健康教育目录接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new HealthEducationCatalogApiError(
      errorMessage(payload, `健康教育目录请求失败（HTTP ${response.status}）`),
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function emptyPermissions(): HealthEducationCatalogPermissions {
  return {read: false, create: false, update: false, delete: false};
}

/** GET /api/v1/projects/{projectId}/health-education/items */
export async function listHealthEducationCatalogItems(
  context: HealthEducationCatalogApiContext,
  query: HealthEducationCatalogItemQuery = {}
): Promise<HealthEducationCatalogItemPage> {
  const data = await requestJson<Partial<HealthEducationCatalogItemPage>>(context, '', {
    query: {
      keyword: query.keyword,
      parentNo: query.parentNo,
      enableState: query.enableState === '' ? undefined : query.enableState
    }
  });
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    permissions: data?.permissions || emptyPermissions()
  };
}

/** POST /api/v1/projects/{projectId}/health-education/items */
export async function createHealthEducationCatalogItem(
  context: HealthEducationCatalogApiContext,
  input: HealthEducationCatalogItemInput
) {
  return requestJson<HealthEducationCatalogItem>(context, '', {method: 'POST', body: input});
}

/** PUT /api/v1/projects/{projectId}/health-education/items/{itemId} */
export async function updateHealthEducationCatalogItem(
  context: HealthEducationCatalogApiContext,
  itemId: number,
  input: HealthEducationCatalogItemInput
) {
  return requestJson<HealthEducationCatalogItem>(context, `/${itemId}`, {method: 'PUT', body: input});
}

/** DELETE /api/v1/projects/{projectId}/health-education/items/{itemId}?version= */
export async function deleteHealthEducationCatalogItem(
  context: HealthEducationCatalogApiContext,
  itemId: number,
  version: number
) {
  await requestJson<unknown>(context, `/${itemId}`, {method: 'DELETE', query: {version}});
}
