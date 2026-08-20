export type TimelineStatus = 'DRAFT' | 'PUBLISHED' | 'DISABLED';

export type TimelineMaintenanceApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type TimelinePermissions = {
  query: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
};

export type TimelineNode = {
  nodeId: string;
  nodeCode: string;
  nodeName: string;
  description: string;
  sortOrder: number;
};

export type TimelineStage = {
  stageId: string;
  stageName: string;
  color: string;
  durationLabel: string;
  minMinutes?: number;
  maxMinutes?: number;
  sortOrder: number;
  nodes: TimelineNode[];
};

export type TimelineDefinitionSummary = {
  timelineId: number;
  projectId: number;
  timelineCode: string;
  timelineName: string;
  description: string;
  status: TimelineStatus;
  stageCount: number;
  nodeCount: number;
  version: number;
  updatedBy: number;
  updatedAt: string;
};

export type TimelineDefinition = {
  timelineId: number;
  projectId: number;
  timelineCode: string;
  timelineName: string;
  description: string;
  status: TimelineStatus;
  stages: TimelineStage[];
  version: number;
  createdBy: number;
  updatedBy: number;
  createdAt: string;
  updatedAt: string;
};

export type TimelineDefinitionInput = Pick<
  TimelineDefinition,
  'timelineName' | 'description' | 'status' | 'stages'
> & {
  timelineId?: number;
  version?: number;
};

export type TimelineDefinitionList = {
  rows: TimelineDefinitionSummary[];
  total: number;
  permissions: TimelinePermissions;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

export class TimelineMaintenanceApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'TimelineMaintenanceApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

function resourceUrl(context: TimelineMaintenanceApiContext, path: string) {
  const projectId = context.projectId.trim();
  if (!projectId) {
    throw new TimelineMaintenanceApiError('缺少项目上下文，无法维护时间轴', 400, 'PROJECT_REQUIRED');
  }
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(projectId)}/timeline-maintenance${path}`;
}

async function requestJson<T>(
  context: TimelineMaintenanceApiContext,
  path: string,
  options: {method?: string; query?: Record<string, unknown>; body?: unknown} = {}
): Promise<T> {
  const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const target = new URL(resourceUrl(context, path), origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') {
      target.searchParams.set(key, String(value));
    }
  });
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(target, {
    method: options.method || 'GET',
    credentials: 'include',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  if (response.status === 204) return undefined as T;

  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new TimelineMaintenanceApiError(`时间轴接口返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new TimelineMaintenanceApiError(
      payload.message || payload.msg || `时间轴接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function normalizePermissions(value: Partial<TimelinePermissions> | undefined): TimelinePermissions {
  return {
    query: Boolean(value?.query),
    create: Boolean(value?.create),
    update: Boolean(value?.update),
    delete: Boolean(value?.delete)
  };
}

/** GET /api/v1/projects/{projectId}/timeline-maintenance/definitions. */
export async function listTimelineDefinitions(
  context: TimelineMaintenanceApiContext,
  query: {keyword?: string; status?: TimelineStatus | ''} = {}
) {
  const data = await requestJson<Partial<TimelineDefinitionList>>(context, '/definitions', {
    query: {keyword: query.keyword?.trim(), status: query.status}
  });
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    permissions: normalizePermissions(data?.permissions)
  } satisfies TimelineDefinitionList;
}

/** GET /api/v1/projects/{projectId}/timeline-maintenance/definitions/{timelineId}. */
export function getTimelineDefinition(context: TimelineMaintenanceApiContext, timelineId: number) {
  return requestJson<TimelineDefinition>(context, `/definitions/${timelineId}`);
}

/** POST /api/v1/projects/{projectId}/timeline-maintenance/definitions. timelineCode 由服务端生成。 */
export function createTimelineDefinition(
  context: TimelineMaintenanceApiContext,
  input: TimelineDefinitionInput
) {
  return requestJson<TimelineDefinition>(context, '/definitions', {method: 'POST', body: input});
}

/** PUT /api/v1/projects/{projectId}/timeline-maintenance/definitions/{timelineId}. */
export function updateTimelineDefinition(
  context: TimelineMaintenanceApiContext,
  timelineId: number,
  input: TimelineDefinitionInput
) {
  return requestJson<TimelineDefinition>(context, `/definitions/${timelineId}`, {method: 'PUT', body: input});
}

/** DELETE /api/v1/projects/{projectId}/timeline-maintenance/definitions/{timelineId}?version=.... */
export async function deleteTimelineDefinition(
  context: TimelineMaintenanceApiContext,
  timelineId: number,
  version: number
) {
  await requestJson<void>(context, `/definitions/${timelineId}`, {method: 'DELETE', query: {version}});
}

/** GET /api/v1/projects/{projectId}/timeline-maintenance/components/{timelineCode}. */
export function getPublishedTimelineDefinition(
  context: TimelineMaintenanceApiContext,
  timelineCode: string
) {
  return requestJson<TimelineDefinition>(context, `/components/${encodeURIComponent(timelineCode.trim().toUpperCase())}`);
}
