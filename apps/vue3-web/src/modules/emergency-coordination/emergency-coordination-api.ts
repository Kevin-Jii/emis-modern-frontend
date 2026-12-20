import type {EmergencyCoordinationResource} from './emergency-coordination-contract';

export type EmergencyCoordinationApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type EmergencyCoordinationPermissions = {
  canQuery: boolean;
  canCreate: boolean;
  canUpdate: boolean;
};

export type EmergencyCoordinationRecord = {
  recordId: number;
  projectId: number;
  kind: string;
  recordCode: string;
  emgSeq: number;
  patientName: string;
  visitCard: string;
  title: string;
  status: string;
  priority: number;
  currentNode: string;
  location: string;
  assignedUserId?: number;
  assignedName?: string;
  departmentId: number;
  ownerUserId: number;
  dueAt?: string;
  occurredAt: string;
  closedAt?: string;
  details: Record<string, unknown>;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type EmergencyCoordinationEvent = {
  eventId: number;
  recordId: number;
  eventType: string;
  fromStatus?: string;
  toStatus?: string;
  node?: string;
  note?: string;
  actorName: string;
  eventAt: string;
};

export type EmergencyCoordinationQuery = {
  emgSeq?: string;
  status?: string;
  priority?: string;
  keyword?: string;
  pageNum: number;
  pageSize: number;
};

export type EmergencyCoordinationPage = {
  rows: EmergencyCoordinationRecord[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: EmergencyCoordinationPermissions;
};

export type EmergencyCoordinationCreateInput = {
  emgSeq: number;
  title: string;
  priority: number;
  currentNode: string;
  location: string;
  assignedUserId?: number;
  dueAt?: string;
  occurredAt?: string;
};

export type EmergencyCoordinationUpdateInput = {
  title: string;
  priority: number;
  currentNode: string;
  location: string;
  assignedUserId?: number;
  dueAt?: string;
  version: number;
};

export class EmergencyCoordinationApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'EmergencyCoordinationApiError';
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

function projectUrl(context: EmergencyCoordinationApiContext, path: string) {
  if (!context.projectId.trim()) {
    throw new EmergencyCoordinationApiError('未配置项目 ID，无法请求急诊协同', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/emergency-coordination${path}`;
}

function headers(context: EmergencyCoordinationApiContext, hasBody = false): HeadersInit {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (hasBody) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

function errorMessage(payload: ApiEnvelope<unknown>, fallback: string) {
  return payload.message || payload.msg || fallback;
}

async function requestJson<T>(
  context: EmergencyCoordinationApiContext,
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
    throw new EmergencyCoordinationApiError(`急诊协同接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new EmergencyCoordinationApiError(
      errorMessage(payload, `急诊协同接口请求失败（HTTP ${response.status}）`),
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function emptyPermissions(): EmergencyCoordinationPermissions {
  return {canQuery: false, canCreate: false, canUpdate: false};
}

function normalizePermissions(value: unknown): EmergencyCoordinationPermissions {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return {
    canQuery: Boolean(source.canQuery ?? source.read),
    canCreate: Boolean(source.canCreate ?? source.create),
    canUpdate: Boolean(source.canUpdate ?? source.update)
  };
}

/** GET /emergency-coordination/{resource} */
export async function listEmergencyCoordinationRecords(
  context: EmergencyCoordinationApiContext,
  resource: EmergencyCoordinationResource,
  query: EmergencyCoordinationQuery
): Promise<EmergencyCoordinationPage> {
  const data = await requestJson<Partial<EmergencyCoordinationPage>>(context, `/${resource}`, {
    query: {
      emgSeq: query.emgSeq,
      status: query.status,
      priority: query.priority,
      keyword: query.keyword,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    }
  });
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || query.pageNum),
    pageSize: Number(data?.pageSize || query.pageSize),
    permissions: data?.permissions ? normalizePermissions(data.permissions) : emptyPermissions()
  };
}

/** POST /emergency-coordination/{resource} */
export function createEmergencyCoordinationRecord(
  context: EmergencyCoordinationApiContext,
  resource: EmergencyCoordinationResource,
  input: EmergencyCoordinationCreateInput
) {
  return requestJson<EmergencyCoordinationRecord>(context, `/${resource}`, {method: 'POST', body: input});
}

/** PUT /emergency-coordination/{resource}/{recordId} */
export function updateEmergencyCoordinationRecord(
  context: EmergencyCoordinationApiContext,
  resource: EmergencyCoordinationResource,
  recordId: number,
  input: EmergencyCoordinationUpdateInput
) {
  return requestJson<EmergencyCoordinationRecord>(context, `/${resource}/${recordId}`, {method: 'PUT', body: input});
}

/** GET /emergency-coordination/{resource}/{recordId}/events */
export async function listEmergencyCoordinationEvents(
  context: EmergencyCoordinationApiContext,
  resource: EmergencyCoordinationResource,
  recordId: number
) {
  const data = await requestJson<EmergencyCoordinationEvent[] | null>(context, `/${resource}/${recordId}/events`);
  return Array.isArray(data) ? data : [];
}

/** POST /emergency-coordination/{resource}/{recordId}/events */
export function appendEmergencyCoordinationEvent(
  context: EmergencyCoordinationApiContext,
  resource: EmergencyCoordinationResource,
  recordId: number,
  input: {eventType: string; node: string; note: string; version: number}
) {
  return requestJson<EmergencyCoordinationEvent>(context, `/${resource}/${recordId}/events`, {method: 'POST', body: input});
}

/** POST /emergency-coordination/{resource}/{recordId}/transition */
export function transitionEmergencyCoordinationRecord(
  context: EmergencyCoordinationApiContext,
  resource: EmergencyCoordinationResource,
  recordId: number,
  input: {targetStatus: string; currentNode: string; note: string; version: number}
) {
  return requestJson<EmergencyCoordinationRecord>(context, `/${resource}/${recordId}/transition`, {method: 'POST', body: input});
}
