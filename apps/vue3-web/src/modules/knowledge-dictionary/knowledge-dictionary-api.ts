export type KnowledgeDictionaryKind = 'disease' | 'surgery';

export type KnowledgeDictionaryApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type KnowledgeDictionaryEntry = {
  entryId: number;
  projectId: number;
  knowledgeBaseId: number;
  nodeId: number;
  code: string;
  name: string;
  pinyinCode?: string;
  wubiCode?: string;
  comment?: string;
  orderNum: number;
  status: string;
  version: number;
};

export type KnowledgeDictionaryPermissions = {
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
};

export type KnowledgeDictionaryPage = {
  entries: KnowledgeDictionaryEntry[];
  page: number;
  pageSize: number;
  total: number;
  activeCount: number;
  inactiveCount: number;
  totalPages: number;
  permissions: KnowledgeDictionaryPermissions;
};

export type KnowledgeDictionaryQuery = {
  keyword?: string;
  status?: string;
  page: number;
  pageSize: number;
};

export type KnowledgeDictionaryInput = {
  code: string;
  name: string;
  pinyinCode: string;
  wubiCode: string;
  comment: string;
  orderNum: number;
  status: string;
  version?: number;
};

export class KnowledgeDictionaryApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'KnowledgeDictionaryApiError';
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

const resourcePath: Record<KnowledgeDictionaryKind, string> = {
  disease: '/disease-dictionary',
  surgery: '/surgery-dictionary'
};

function projectUrl(context: KnowledgeDictionaryApiContext, kind: KnowledgeDictionaryKind, path = '') {
  if (!context.projectId.trim()) {
    throw new KnowledgeDictionaryApiError('未配置项目 ID，无法请求字典数据', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${resourcePath[kind]}${path}`;
}

function headers(context: KnowledgeDictionaryApiContext, hasBody = false): HeadersInit {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (hasBody) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

function errorMessage(payload: ApiEnvelope<unknown>, fallback: string) {
  return payload.message || payload.msg || fallback;
}

async function requestJson<T>(
  context: KnowledgeDictionaryApiContext,
  kind: KnowledgeDictionaryKind,
  path: string,
  options: {method?: string; query?: Record<string, string | number | undefined>; body?: unknown} = {}
): Promise<T> {
  const search = new URLSearchParams();
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const query = search.toString();
  const response = await fetch(`${projectUrl(context, kind, path)}${query ? `?${query}` : ''}`, {
    method: options.method || 'GET',
    credentials: 'include',
    headers: headers(context, options.body !== undefined),
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new KnowledgeDictionaryApiError(`字典接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new KnowledgeDictionaryApiError(
      errorMessage(payload, `字典接口请求失败（HTTP ${response.status}）`),
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function emptyPermissions(): KnowledgeDictionaryPermissions {
  return {read: false, create: false, update: false, delete: false};
}

/**
 * 分页查询疾病或手术字典。
 * GET /api/v1/projects/{projectId}/disease-dictionary 或 /surgery-dictionary。
 */
export async function listKnowledgeDictionary(
  context: KnowledgeDictionaryApiContext,
  kind: KnowledgeDictionaryKind,
  query: KnowledgeDictionaryQuery
): Promise<KnowledgeDictionaryPage> {
  const data = await requestJson<Partial<KnowledgeDictionaryPage>>(context, kind, '', {
    query: {
      keyword: query.keyword,
      status: query.status,
      page: query.page,
      pageSize: query.pageSize
    }
  });
  return {
    entries: Array.isArray(data?.entries) ? data.entries : [],
    page: Number(data?.page || query.page),
    pageSize: Number(data?.pageSize || query.pageSize),
    total: Number(data?.total || 0),
    activeCount: Number(data?.activeCount || 0),
    inactiveCount: Number(data?.inactiveCount || 0),
    totalPages: Number(data?.totalPages || 0),
    permissions: data?.permissions || emptyPermissions()
  };
}

/** 新增字典条目。POST 同一资源路径。 */
export async function createKnowledgeDictionaryEntry(
  context: KnowledgeDictionaryApiContext,
  kind: KnowledgeDictionaryKind,
  input: KnowledgeDictionaryInput
) {
  return requestJson<KnowledgeDictionaryEntry>(context, kind, '', {method: 'POST', body: input});
}

/** 更新字典条目，必须携带当前 version。 */
export async function updateKnowledgeDictionaryEntry(
  context: KnowledgeDictionaryApiContext,
  kind: KnowledgeDictionaryKind,
  entryId: number,
  input: KnowledgeDictionaryInput
) {
  return requestJson<KnowledgeDictionaryEntry>(context, kind, `/${entryId}`, {method: 'PUT', body: input});
}

/** 删除字典条目。 */
export async function deleteKnowledgeDictionaryEntry(
  context: KnowledgeDictionaryApiContext,
  kind: KnowledgeDictionaryKind,
  entryId: number
) {
  await requestJson<unknown>(context, kind, `/${entryId}`, {method: 'DELETE'});
}

/** 导出当前字典 Excel。 */
export async function exportKnowledgeDictionary(
  context: KnowledgeDictionaryApiContext,
  kind: KnowledgeDictionaryKind
) {
  const response = await fetch(projectUrl(context, kind, '/export'), {
    method: 'GET',
    credentials: 'include',
    headers: headers(context)
  });
  if (!response.ok) {
    let message = `导出失败（HTTP ${response.status}）`;
    try {
      const payload = await response.json() as ApiEnvelope<unknown>;
      message = errorMessage(payload, message);
    } catch {
      // 导出失败时后端可能返回非 JSON，保留 HTTP 状态说明。
    }
    throw new KnowledgeDictionaryApiError(message, response.status);
  }
  return response.blob();
}

/** 导入当前字典页面导出的 XLSX。 */
export async function importKnowledgeDictionary(
  context: KnowledgeDictionaryApiContext,
  kind: KnowledgeDictionaryKind,
  file: File
) {
  const body = new FormData();
  body.append('file', file);
  const requestHeaders: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) requestHeaders.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(projectUrl(context, kind, '/import'), {
    method: 'POST',
    credentials: 'include',
    headers: requestHeaders,
    body
  });
  let payload: ApiEnvelope<unknown>;
  try {
    payload = await response.json() as ApiEnvelope<unknown>;
  } catch {
    throw new KnowledgeDictionaryApiError(`导入接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new KnowledgeDictionaryApiError(
      errorMessage(payload, `导入失败（HTTP ${response.status}）`),
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data;
}
