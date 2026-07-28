export type NotificationTaskCategory =
  | 'CRITICAL_VALUE'
  | 'CONSULTATION'
  | 'BED'
  | 'EXAM_COMPLETED'
  | 'PENDING_REVIEW';

export type NotificationTaskSeverity = 'CRITICAL' | 'WARNING' | 'INFO';
export type NotificationTaskStatus = 'ACTIVE' | 'DELETED';

export type NotificationMaintenanceApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type NotificationTaskPermissions = {
  query: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
};

export type NotificationTask = {
  notificationId: number;
  projectId: number;
  recipientUserId: number;
  recipientEmployeeNo: string;
  recipientName: string;
  category: NotificationTaskCategory;
  severity: NotificationTaskSeverity;
  title: string;
  content: string;
  targetUrl: string;
  sourceType: string;
  sourceId: string;
  occurredAt: string;
  read: boolean;
  readAt?: string;
  status: NotificationTaskStatus;
  version: number;
  createTime: string;
  updateTime: string;
};

export type NotificationTaskQuery = {
  recipientUserId?: number;
  category?: NotificationTaskCategory | '';
  severity?: NotificationTaskSeverity | '';
  status?: NotificationTaskStatus | 'ALL';
  keyword?: string;
  pageNum: number;
  pageSize: number;
};

export type NotificationTaskInput = {
  recipientUserId: number;
  category: NotificationTaskCategory;
  severity: NotificationTaskSeverity;
  title: string;
  content: string;
  targetUrl: string;
  sourceType: string;
  sourceId: string;
  occurredAt: string;
  version?: number;
};

export type ProjectNotificationRecipient = {
  userId: number;
  employeeNo: string;
  userName: string;
  realName: string;
  departmentId: number;
  departmentName: string;
};

export type NotificationTaskPage = {
  rows: NotificationTask[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: NotificationTaskPermissions;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

export class NotificationMaintenanceApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'NotificationMaintenanceApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

function projectResourceUrl(context: NotificationMaintenanceApiContext, path: string) {
  const projectId = context.projectId.trim();
  if (!projectId) {
    throw new NotificationMaintenanceApiError('缺少项目上下文，无法维护消息任务', 400, 'PROJECT_REQUIRED');
  }
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(projectId)}${path}`;
}

async function requestJson<T>(
  context: NotificationMaintenanceApiContext,
  path: string,
  options: {method?: string; query?: Record<string, unknown>; body?: unknown} = {}
) {
  const target = new URL(projectResourceUrl(context, path), window.location.origin);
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
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new NotificationMaintenanceApiError(`消息任务接口返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new NotificationMaintenanceApiError(
      payload.message || payload.msg || `消息任务接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function normalizePermissions(value: Partial<NotificationTaskPermissions> | undefined): NotificationTaskPermissions {
  return {
    query: Boolean(value?.query),
    create: Boolean(value?.create),
    update: Boolean(value?.update),
    delete: Boolean(value?.delete)
  };
}

/** GET /api/v1/projects/{projectId}/notifications. */
export async function listNotificationTasks(
  context: NotificationMaintenanceApiContext,
  query: NotificationTaskQuery
) {
  const data = await requestJson<Partial<NotificationTaskPage>>(context, '/notifications', {
    query: {
      recipientUserId: query.recipientUserId,
      category: query.category,
      severity: query.severity,
      status: query.status || 'ACTIVE',
      keyword: query.keyword?.trim(),
      pageNum: query.pageNum,
      pageSize: query.pageSize
    }
  });
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || query.pageNum),
    pageSize: Number(data?.pageSize || query.pageSize),
    permissions: normalizePermissions(data?.permissions)
  } satisfies NotificationTaskPage;
}

/** POST /api/v1/projects/{projectId}/notifications. Creating a record publishes it to the recipient. */
export function createNotificationTask(context: NotificationMaintenanceApiContext, input: NotificationTaskInput) {
  return requestJson<NotificationTask>(context, '/notifications', {method: 'POST', body: input});
}

/** PUT /api/v1/projects/{projectId}/notifications/{notificationId}. */
export function updateNotificationTask(
  context: NotificationMaintenanceApiContext,
  notificationId: number,
  input: NotificationTaskInput
) {
  return requestJson<NotificationTask>(context, `/notifications/${notificationId}`, {method: 'PUT', body: input});
}

/** DELETE /api/v1/projects/{projectId}/notifications/{notificationId}?version=.... */
export async function deleteNotificationTask(
  context: NotificationMaintenanceApiContext,
  notificationId: number,
  version: number
) {
  await requestJson(context, `/notifications/${notificationId}`, {method: 'DELETE', query: {version}});
}

/** GET /api/v1/projects/{projectId}/users. Only active project members are returned. */
export async function searchNotificationRecipients(
  context: NotificationMaintenanceApiContext,
  queryLike = ''
) {
  const data = await requestJson<{rows?: ProjectNotificationRecipient[]}>(context, '/users', {
    query: {queryLike: queryLike.trim()}
  });
  return Array.isArray(data?.rows) ? data.rows : [];
}
