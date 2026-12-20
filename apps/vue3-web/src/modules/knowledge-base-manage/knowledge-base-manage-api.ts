export type KnowledgeBaseManageApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type KnowledgeBasePermissions = {
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
};

export type KnowledgeBaseLibrary = {
  knowledgeBaseId: number;
  projectId: number;
  code: string;
  name: string;
  description: string;
  orderNum: number;
  status: string;
  version: number;
};

export type KnowledgeBaseLibraryInput = {
  code: string;
  name: string;
  description: string;
  orderNum: number;
  status: string;
  version?: number;
};

export type KnowledgeBaseNodeOption = {
  optionId?: number;
  text: string;
  value: string;
  pinyinCode?: string;
  wubiCode?: string;
  comment?: string;
  orderNum: number;
  status: string;
};

export type KnowledgeBaseNode = {
  nodeId: number;
  projectId: number;
  knowledgeBaseId: number;
  parentId: number;
  identifier?: string;
  code: string;
  name: string;
  businessDomain?: string;
  maxLength: number;
  valueType: string;
  dictionaryType?: string;
  orderNum: number;
  status: string;
  version: number;
  optionCount: number;
  optionsTruncated?: boolean;
  options?: KnowledgeBaseNodeOption[];
};

export type KnowledgeBaseNodeInput = {
  parentId: number;
  identifier: string;
  code: string;
  name: string;
  businessDomain: string;
  maxLength: number;
  valueType: string;
  dictionaryType: string;
  orderNum: number;
  status: string;
  version?: number;
  options?: KnowledgeBaseNodeOption[];
};

export type KnowledgeBaseDepartment = {
  deptId: number;
  projectId: number;
  parentId: number;
  deptName: string;
  deptCode: string;
  orderNum: number;
  status: string;
};

export type KnowledgeBaseWorkspace = {
  libraries: KnowledgeBaseLibrary[];
  departments: KnowledgeBaseDepartment[];
  dictionaryTypes: string[];
  permissions: KnowledgeBasePermissions;
  departmentId?: number;
  knowledgeBaseIds?: number[];
};

export type KnowledgeBaseNodeList = {
  knowledgeBase: KnowledgeBaseLibrary;
  nodes: KnowledgeBaseNode[];
  optionEditLimit: number;
};

export class KnowledgeBaseManageApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'KnowledgeBaseManageApiError';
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

function projectUrl(context: KnowledgeBaseManageApiContext, path: string) {
  if (!context.projectId.trim()) {
    throw new KnowledgeBaseManageApiError('未配置项目 ID，无法请求知识库', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/knowledge-base/management${path}`;
}

function headers(context: KnowledgeBaseManageApiContext, hasBody = false): HeadersInit {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (hasBody) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

function errorMessage(payload: ApiEnvelope<unknown>, fallback: string) {
  return payload.message || payload.msg || fallback;
}

async function requestJson<T>(
  context: KnowledgeBaseManageApiContext,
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
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new KnowledgeBaseManageApiError(`知识库接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new KnowledgeBaseManageApiError(
      errorMessage(payload, `知识库接口请求失败（HTTP ${response.status}）`),
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function emptyPermissions(): KnowledgeBasePermissions {
  return {read: false, create: false, update: false, delete: false};
}

/** GET /knowledge-base/management */
export async function loadKnowledgeBaseWorkspace(context: KnowledgeBaseManageApiContext, departmentId?: number) {
  const data = await requestJson<Partial<KnowledgeBaseWorkspace>>(context, '', {
    query: {departmentId}
  });
  return {
    libraries: Array.isArray(data?.libraries) ? data.libraries : [],
    departments: Array.isArray(data?.departments) ? data.departments : [],
    dictionaryTypes: Array.isArray(data?.dictionaryTypes) ? data.dictionaryTypes : [],
    permissions: data?.permissions || emptyPermissions(),
    departmentId: data?.departmentId,
    knowledgeBaseIds: Array.isArray(data?.knowledgeBaseIds) ? data.knowledgeBaseIds : []
  };
}

/** POST /knowledge-base/management/libraries */
export async function createKnowledgeBaseLibrary(context: KnowledgeBaseManageApiContext, input: KnowledgeBaseLibraryInput) {
  return requestJson<KnowledgeBaseLibrary>(context, '/libraries', {method: 'POST', body: input});
}

/** PUT /knowledge-base/management/libraries/{knowledgeBaseId} */
export async function updateKnowledgeBaseLibrary(
  context: KnowledgeBaseManageApiContext,
  knowledgeBaseId: number,
  input: KnowledgeBaseLibraryInput
) {
  return requestJson<KnowledgeBaseLibrary>(context, `/libraries/${knowledgeBaseId}`, {method: 'PUT', body: input});
}

/** DELETE /knowledge-base/management/libraries/{knowledgeBaseId} */
export async function deleteKnowledgeBaseLibrary(context: KnowledgeBaseManageApiContext, knowledgeBaseId: number) {
  await requestJson<unknown>(context, `/libraries/${knowledgeBaseId}`, {method: 'DELETE'});
}

/** GET /knowledge-base/management/libraries/{knowledgeBaseId}/nodes */
export async function listKnowledgeBaseNodes(context: KnowledgeBaseManageApiContext, knowledgeBaseId: number) {
  const data = await requestJson<Partial<KnowledgeBaseNodeList>>(context, `/libraries/${knowledgeBaseId}/nodes`);
  return {
    knowledgeBase: data.knowledgeBase as KnowledgeBaseLibrary,
    nodes: Array.isArray(data?.nodes) ? data.nodes : [],
    optionEditLimit: Number(data?.optionEditLimit || 200)
  };
}

/** GET /knowledge-base/management/libraries/{knowledgeBaseId}/nodes/{nodeId} */
export async function getKnowledgeBaseNode(
  context: KnowledgeBaseManageApiContext,
  knowledgeBaseId: number,
  nodeId: number
) {
  return requestJson<KnowledgeBaseNode>(context, `/libraries/${knowledgeBaseId}/nodes/${nodeId}`);
}

/** POST /knowledge-base/management/libraries/{knowledgeBaseId}/nodes */
export async function createKnowledgeBaseNode(
  context: KnowledgeBaseManageApiContext,
  knowledgeBaseId: number,
  input: KnowledgeBaseNodeInput
) {
  return requestJson<KnowledgeBaseNode>(context, `/libraries/${knowledgeBaseId}/nodes`, {method: 'POST', body: input});
}

/** PUT /knowledge-base/management/libraries/{knowledgeBaseId}/nodes/{nodeId} */
export async function updateKnowledgeBaseNode(
  context: KnowledgeBaseManageApiContext,
  knowledgeBaseId: number,
  nodeId: number,
  input: KnowledgeBaseNodeInput
) {
  return requestJson<KnowledgeBaseNode>(context, `/libraries/${knowledgeBaseId}/nodes/${nodeId}`, {
    method: 'PUT',
    body: input
  });
}

/** DELETE /knowledge-base/management/libraries/{knowledgeBaseId}/nodes/{nodeId} */
export async function deleteKnowledgeBaseNode(
  context: KnowledgeBaseManageApiContext,
  knowledgeBaseId: number,
  nodeId: number
) {
  await requestJson<unknown>(context, `/libraries/${knowledgeBaseId}/nodes/${nodeId}`, {method: 'DELETE'});
}

/** GET /knowledge-base/management/departments/{departmentId}/permissions */
export async function loadDepartmentKnowledgeBaseIds(context: KnowledgeBaseManageApiContext, departmentId: number) {
  const data = await requestJson<{departmentId?: number; knowledgeBaseIds?: number[]}>(
    context,
    `/departments/${departmentId}/permissions`
  );
  return Array.isArray(data?.knowledgeBaseIds) ? data.knowledgeBaseIds : [];
}

/** PUT /knowledge-base/management/departments/{departmentId}/permissions */
export async function saveDepartmentKnowledgeBaseIds(
  context: KnowledgeBaseManageApiContext,
  departmentId: number,
  knowledgeBaseIds: number[]
) {
  return requestJson<{departmentId: number; knowledgeBaseIds: number[]}>(
    context,
    `/departments/${departmentId}/permissions`,
    {method: 'PUT', body: {knowledgeBaseIds}}
  );
}

async function downloadBlob(context: KnowledgeBaseManageApiContext, path: string) {
  const response = await fetch(projectUrl(context, path), {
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
    throw new KnowledgeBaseManageApiError(message, response.status);
  }
  return response.blob();
}

/** GET /knowledge-base/management/libraries/{knowledgeBaseId}/export */
export function exportKnowledgeBaseLibrary(context: KnowledgeBaseManageApiContext, knowledgeBaseId: number) {
  return downloadBlob(context, `/libraries/${knowledgeBaseId}/export`);
}

/** GET /knowledge-base/management/libraries/{knowledgeBaseId}/nodes/{nodeId}/options/export */
export function exportKnowledgeBaseNodeOptions(
  context: KnowledgeBaseManageApiContext,
  knowledgeBaseId: number,
  nodeId: number
) {
  return downloadBlob(context, `/libraries/${knowledgeBaseId}/nodes/${nodeId}/options/export`);
}

/** POST /knowledge-base/management/import */
export async function importKnowledgeBaseExcel(
  context: KnowledgeBaseManageApiContext,
  files: File[],
  options: {knowledgeBaseId?: number; nodeId?: number} = {}
) {
  const body = new FormData();
  files.forEach(file => body.append('file', file));
  if (options.knowledgeBaseId) body.append('knowledgeBaseId', String(options.knowledgeBaseId));
  if (options.nodeId) body.append('nodeId', String(options.nodeId));
  const requestHeaders: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) requestHeaders.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(projectUrl(context, '/import'), {
    method: 'POST',
    credentials: 'include',
    headers: requestHeaders,
    body
  });
  let payload: ApiEnvelope<unknown>;
  try {
    payload = await response.json() as ApiEnvelope<unknown>;
  } catch {
    throw new KnowledgeBaseManageApiError(`导入接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new KnowledgeBaseManageApiError(
      errorMessage(payload, `导入失败（HTTP ${response.status}）`),
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.message || '导入成功';
}
