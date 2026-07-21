export type PersonnelMaintainApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type PersonnelPermissions = {
  query: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
};

export type PersonnelStaff = {
  staffId: number;
  projectId: number;
  userId: number;
  empId: string;
  empName: string;
  sex: string;
  phone: string;
  departmentId: number;
  departmentName: string;
  roleKeys: string[];
  position: string;
  idcard: string;
  hierarchy: string;
  education: string;
  jobIndate: string;
  jizhenIndate: string;
  workHistory: string;
  sortNum: number;
  version: number;
  createTime: string;
  updateTime: string;
};

export type PersonnelCandidate = {
  userId: number;
  empId: string;
  empName: string;
  sex: string;
  phone: string;
  departmentId: number;
  departmentName: string;
  roleKeys: string[];
};

export type PersonnelStaffPage = {
  rows: PersonnelStaff[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: PersonnelPermissions;
};

export type PersonnelCandidatePage = {
  rows: PersonnelCandidate[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: PersonnelPermissions;
};

export type PersonnelStaffUpdateInput = Pick<PersonnelStaff,
  'staffId' | 'empName' | 'sex' | 'phone' | 'position' | 'idcard' | 'hierarchy' |
  'education' | 'jobIndate' | 'jizhenIndate' | 'workHistory' | 'version'>;

export class PersonnelMaintainApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'PersonnelMaintainApiError';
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

function resourceUrl(context: PersonnelMaintainApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId.trim()) {
    throw new PersonnelMaintainApiError('未配置项目 ID，无法请求组织配置', 400, 'PROJECT_REQUIRED');
  }
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  url: string,
  context: PersonnelMaintainApiContext,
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
    throw new PersonnelMaintainApiError(`组织配置接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new PersonnelMaintainApiError(
      payload.message || payload.msg || `组织配置接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function permissions(data: PersonnelStaffPage | PersonnelCandidatePage | undefined): PersonnelPermissions {
  return {
    query: Boolean(data?.permissions?.query),
    create: Boolean(data?.permissions?.create),
    update: Boolean(data?.permissions?.update),
    delete: Boolean(data?.permissions?.delete)
  };
}

function page<T>(data: {rows?: T[]; total?: number; pageNum?: number; pageSize?: number} | undefined, fallbackSize: number) {
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || 1),
    pageSize: Number(data?.pageSize || fallbackSize)
  };
}

/** GET /api/v1/projects/{projectId}/personnel/jz-emp-list. */
export async function listPersonnelStaff(
  context: PersonnelMaintainApiContext,
  query: {condition?: string; pageNum: number; pageSize: number}
) {
  const data = await requestJson<PersonnelStaffPage>(
    resourceUrl(context, '/personnel/jz-emp-list'), context, {method: 'GET', query}
  );
  return {...page(data, query.pageSize), permissions: permissions(data)};
}

/** GET /api/v1/projects/{projectId}/personnel/empl-list. */
export async function listPersonnelCandidates(
  context: PersonnelMaintainApiContext,
  query: {condition?: string; pageNum: number; pageSize: number}
) {
  const data = await requestJson<PersonnelCandidatePage>(
    resourceUrl(context, '/personnel/empl-list'), context, {method: 'GET', query}
  );
  return {...page(data, query.pageSize), permissions: permissions(data)};
}

/** POST /api/v1/projects/{projectId}/personnel/jz-emp-info. */
export async function assignPersonnelStaff(context: PersonnelMaintainApiContext, employeeNumbers: string[]) {
  await requestJson<void>(resourceUrl(context, '/personnel/jz-emp-info'), context, {
    method: 'POST',
    body: {employeeNumbers}
  });
}

/** PUT /api/v1/projects/{projectId}/personnel/jz-emp-info. */
export async function updatePersonnelStaff(context: PersonnelMaintainApiContext, input: PersonnelStaffUpdateInput) {
  return requestJson<PersonnelStaff>(resourceUrl(context, '/personnel/jz-emp-info'), context, {
    method: 'PUT',
    body: input
  });
}

/** DELETE /api/v1/projects/{projectId}/personnel/jz-emp-info?staffId=...&version=.... */
export async function deletePersonnelStaff(context: PersonnelMaintainApiContext, staffId: number, version: number) {
  await requestJson<void>(resourceUrl(context, '/personnel/jz-emp-info'), context, {
    method: 'DELETE',
    query: {staffId, version}
  });
}
