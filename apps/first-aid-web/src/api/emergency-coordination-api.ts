import type {EmergencyKind, EmergencyResource} from '../emergency/emergency-coordination';

export type EmergencyApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type EmergencyPermissions = {
  canQuery: boolean;
  canCreate: boolean;
  canUpdate: boolean;
};

export type EmergencyRecord = {
  recordId: number;
  projectId: number;
  kind: EmergencyKind;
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

export type EmergencyEvent = {
  eventId: number;
  recordId: number;
  eventType: string;
  fromStatus?: string;
  toStatus?: string;
  node?: string;
  note?: string;
  details: Record<string, unknown>;
  actorId: number;
  actorName: string;
  eventAt: string;
  createdAt: string;
};

export type EmergencySummaryItem = {
  kind: EmergencyKind;
  status: string;
  count: number;
  overdue: number;
};

export type EmergencyRecordInput = {
  emgSeq: number;
  recordCode?: string;
  title: string;
  priority: number;
  currentNode?: string;
  location?: string;
  assignedUserId?: number;
  dueAt?: string;
  occurredAt?: string;
  details?: Record<string, unknown>;
};

export type EmergencyRecordUpdateInput = Omit<EmergencyRecordInput, 'emgSeq' | 'recordCode' | 'occurredAt'> & {
  version: number;
};

export type EmergencyEventInput = {
  eventType: string;
  node?: string;
  note?: string;
  eventAt?: string;
  details?: Record<string, unknown>;
  version: number;
};

export type EmergencyTransitionInput = {
  targetStatus: string;
  currentNode?: string;
  note?: string;
  eventAt?: string;
  details?: Record<string, unknown>;
  version: number;
};

export type EmergencyPatient = {
  emgSeq: number;
  cstNam: string;
  vstCad: string;
  cstSexCodName?: string;
  cstAge?: string;
  cstAgeCodeNam?: string;
  emgDepCodName?: string;
  emgAreCodName?: string;
  preDgnCod?: string;
};

export type EmergencyProjectUser = {
  userId: number;
  employeeNo: string;
  userName: string;
  realName: string;
  departmentId: number;
  departmentName: string;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

export class EmergencyCoordinationApiError extends Error {
  constructor(message: string, readonly status: number, readonly errorCode = '') {
    super(message);
    this.name = 'EmergencyCoordinationApiError';
  }
}

function projectUrl(context: EmergencyApiContext, path: string) {
  if (!context.projectId) throw new EmergencyCoordinationApiError('未配置项目 ID', 400, 'PROJECT_REQUIRED');
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  context: EmergencyApiContext,
  path: string,
  options: {method?: string; query?: Record<string, unknown>; body?: unknown} = {}
): Promise<T> {
  const target = new URL(projectUrl(context, path), window.location.origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') target.searchParams.set(key, String(value));
  });
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(target, {
    method: options.method || 'GET',
    credentials: 'include',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new EmergencyCoordinationApiError(`急诊协同接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new EmergencyCoordinationApiError(
      payload.message || payload.msg || `急诊协同接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function coordinationPath(resource?: EmergencyResource, suffix = '') {
  return `/emergency-coordination${resource ? `/${resource}` : ''}${suffix}`;
}

export async function listEmergencyRecords(
  context: EmergencyApiContext,
  resource: EmergencyResource,
  query: {keyword?: string; status?: string; priority?: number; pageNum: number; pageSize: number}
) {
  const data = await requestJson<{
    rows?: EmergencyRecord[];
    total?: number;
    pageNum?: number;
    pageSize?: number;
    permissions?: EmergencyPermissions;
  }>(context, coordinationPath(resource), {query});
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || query.pageNum),
    pageSize: Number(data?.pageSize || query.pageSize),
    permissions: data?.permissions || {canQuery: true, canCreate: false, canUpdate: false}
  };
}

export function getEmergencyRecord(context: EmergencyApiContext, resource: EmergencyResource, recordId: number) {
  return requestJson<EmergencyRecord>(context, coordinationPath(resource, `/${recordId}`));
}

export function createEmergencyRecord(context: EmergencyApiContext, resource: EmergencyResource, input: EmergencyRecordInput) {
  return requestJson<EmergencyRecord>(context, coordinationPath(resource), {method: 'POST', body: input});
}

export function updateEmergencyRecord(
  context: EmergencyApiContext,
  resource: EmergencyResource,
  recordId: number,
  input: EmergencyRecordUpdateInput
) {
  return requestJson<EmergencyRecord>(context, coordinationPath(resource, `/${recordId}`), {method: 'PUT', body: input});
}

export function listEmergencyEvents(context: EmergencyApiContext, resource: EmergencyResource, recordId: number) {
  return requestJson<EmergencyEvent[]>(context, coordinationPath(resource, `/${recordId}/events`));
}

export function appendEmergencyEvent(
  context: EmergencyApiContext,
  resource: EmergencyResource,
  recordId: number,
  input: EmergencyEventInput
) {
  return requestJson<EmergencyEvent>(context, coordinationPath(resource, `/${recordId}/events`), {method: 'POST', body: input});
}

export function transitionEmergencyRecord(
  context: EmergencyApiContext,
  resource: EmergencyResource,
  recordId: number,
  input: EmergencyTransitionInput
) {
  return requestJson<EmergencyRecord>(context, coordinationPath(resource, `/${recordId}/transition`), {method: 'POST', body: input});
}

export async function getEmergencySummary(context: EmergencyApiContext) {
  const data = await requestJson<EmergencySummaryItem[]>(context, coordinationPath(undefined, '/summary'));
  return Array.isArray(data) ? data : [];
}

export async function searchEmergencyPatients(context: EmergencyApiContext, condition: string) {
  const data = await requestJson<{rows?: EmergencyPatient[]}>(context, '/patients', {
    query: {condition, pageNum: 1, pageSize: 12}
  });
  return Array.isArray(data?.rows) ? data.rows : [];
}

export async function searchEmergencyProjectUsers(context: EmergencyApiContext, queryLike = '') {
  const data = await requestJson<{rows?: EmergencyProjectUser[]}>(context, '/users', {query: {queryLike}});
  return Array.isArray(data?.rows) ? data.rows : [];
}
