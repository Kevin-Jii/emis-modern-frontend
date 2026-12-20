import {
  PersonnelMaintainApiError,
  type PersonnelMaintainApiContext,
  type PersonnelPermissions
} from './personnel-maintain-api';

export type PersonnelHandoverKind = 'doctor' | 'nurse' | 'document';

export type PersonnelHandoverDetail = {
  emgSeq: number;
  yscw: string;
  cstName: string;
  cstSex: string;
  cstAge: string;
  cstBrithday: string;
  emgDat: string;
  fzdj: string;
  rqsjDat: string;
  hzzd: string;
  hzJybs: string;
  hzZyhlwt: string;
  czjy: string;
  ysks: string;
  jsyy: string;
  gchs: string;
};

export type PersonnelHandover = {
  jjid: number;
  projectId: number;
  jobFlag: number;
  jjbc?: number;
  outgoingEmployeeNumbers: string[];
  outgoingNames: string[];
  successorEmployeeNumbers: string[];
  successorNames: string[];
  jiaoId: string;
  jiaoName: string;
  jbrId: string;
  jbrName: string;
  fzrsTjms: string;
  announcements: string;
  jieBanMxList: PersonnelHandoverDetail[];
  createId: string;
  createName: string;
  affirmTime: string;
  jbhzrs: number;
  version: number;
  createTime: string;
  updateTime: string;
};

export type PersonnelHandoverInput = {
  jjid: number;
  jobFlag: number;
  jjbc?: number;
  outgoingEmployeeNumbers: string[];
  successorEmployeeNumbers: string[];
  fzrsTjms: string;
  announcements: string;
  details: PersonnelHandoverDetail[];
  version: number;
};

export type PersonnelHandoverPageResult = {
  rows: PersonnelHandover[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: PersonnelPermissions;
};

export type PersonnelDoctorOption = {
  userId: number;
  USERNO: string;
  USERNAME: string;
  departmentId: number;
  departmentName: string;
  roleKeys: string[];
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

type HandoverRoutes = {
  list: string;
  mutation: string;
  detail: string;
  importPatients: string;
};

const handoverRoutes: Record<PersonnelHandoverKind, HandoverRoutes> = {
  doctor: {
    list: '/personnel/jin-yun-emis-jj-ban-list',
    mutation: '/personnel/jin-yun-emis-jj-ban',
    detail: '/personnel/jin-yun-jiao-jie-ban-mx-by-jjid',
    importPatients: '/personnel/jiao-jie-ban-mx-by-jjid-of-jin-yun'
  },
  nurse: {
    list: '/personnel/emis-jj-ban-list',
    mutation: '/personnel/emis-jj-ban',
    detail: '/personnel/jian-jie-ban-mx-by-jjid',
    importPatients: '/personnel/hzqk-list-by-bc-time'
  },
  document: {
    list: '/personnel/emis-jj-ban-list',
    mutation: '/personnel/emis-jj-ban',
    detail: '/personnel/jian-jie-ban-mx-by-jjid',
    importPatients: '/personnel/hzqk-list-by-bc-time-and-ys-of-ning-hai'
  }
};

function resourceUrl(context: PersonnelMaintainApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId.trim()) {
    throw new PersonnelMaintainApiError('未配置项目 ID，无法请求交接班数据', 400, 'PROJECT_REQUIRED');
  }
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  url: string,
  context: PersonnelMaintainApiContext,
  options: {method: string; query?: Record<string, unknown>; body?: unknown}
): Promise<T> {
  const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const target = new URL(url, origin);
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
    throw new PersonnelMaintainApiError(`交接班接口返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new PersonnelMaintainApiError(
      payload.message || payload.msg || `交接班接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function permissions(data: {permissions?: PersonnelPermissions} | undefined): PersonnelPermissions {
  return {
    query: Boolean(data?.permissions?.query),
    create: Boolean(data?.permissions?.create),
    update: Boolean(data?.permissions?.update),
    delete: Boolean(data?.permissions?.delete)
  };
}

function page(data: {rows?: PersonnelHandover[]; total?: number; pageNum?: number; pageSize?: number} | undefined, fallbackSize: number) {
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || 1),
    pageSize: Number(data?.pageSize || fallbackSize)
  };
}

export function emptyHandoverDetail(): PersonnelHandoverDetail {
  return {
    emgSeq: 0,
    yscw: '',
    cstName: '',
    cstSex: '',
    cstAge: '',
    cstBrithday: '',
    emgDat: '',
    fzdj: '',
    rqsjDat: '',
    hzzd: '',
    hzJybs: '',
    hzZyhlwt: '',
    czjy: '',
    ysks: '',
    jsyy: '',
    gchs: ''
  };
}

/** GET 医生/护士交接班列表。 */
export async function listPersonnelHandovers(
  context: PersonnelMaintainApiContext,
  kind: PersonnelHandoverKind,
  query: {startDate?: string; endDate?: string; pageNum: number; pageSize: number}
) {
  const data = await requestJson<{rows?: PersonnelHandover[]; total?: number; pageNum?: number; pageSize?: number; permissions?: PersonnelPermissions}>(
    resourceUrl(context, handoverRoutes[kind].list),
    context,
    {method: 'GET', query}
  );
  return {...page(data, query.pageSize), permissions: permissions(data)};
}

/** GET 交接班详情。 */
export async function getPersonnelHandover(
  context: PersonnelMaintainApiContext,
  kind: PersonnelHandoverKind,
  jjid: number
) {
  const data = await requestJson<{jiaoJieBan?: PersonnelHandover; jieBanMxList?: PersonnelHandoverDetail[]}>(
    resourceUrl(context, handoverRoutes[kind].detail),
    context,
    {method: 'GET', query: {jjid}}
  );
  if (!data?.jiaoJieBan) {
    throw new PersonnelMaintainApiError('交接班详情为空', 404, 'RESOURCE_NOT_FOUND');
  }
  return {
    ...data.jiaoJieBan,
    jieBanMxList: Array.isArray(data.jieBanMxList) ? data.jieBanMxList : (data.jiaoJieBan.jieBanMxList || [])
  };
}

/** POST 新增交接班。 */
export function createPersonnelHandover(
  context: PersonnelMaintainApiContext,
  kind: PersonnelHandoverKind,
  input: PersonnelHandoverInput
) {
  return requestJson<PersonnelHandover>(resourceUrl(context, handoverRoutes[kind].mutation), context, {
    method: 'POST',
    body: input
  });
}

/** PUT 更新交接班。 */
export function updatePersonnelHandover(
  context: PersonnelMaintainApiContext,
  kind: PersonnelHandoverKind,
  input: PersonnelHandoverInput
) {
  return requestJson<PersonnelHandover>(resourceUrl(context, handoverRoutes[kind].mutation), context, {
    method: 'PUT',
    body: input
  });
}

/** DELETE 交接班。 */
export async function deletePersonnelHandover(
  context: PersonnelMaintainApiContext,
  kind: PersonnelHandoverKind,
  jjid: number,
  version: number
) {
  await requestJson<void>(resourceUrl(context, handoverRoutes[kind].mutation), context, {
    method: 'DELETE',
    query: {jjid, version}
  });
}

/** GET 医生检索。 */
export async function searchPersonnelDoctors(context: PersonnelMaintainApiContext, condition = '') {
  const data = await requestJson<PersonnelDoctorOption[]>(
    resourceUrl(context, '/personnel/jiao-jie-search-ys'),
    context,
    {method: 'GET', query: {condition}}
  );
  return Array.isArray(data) ? data : [];
}

/** POST 确认接班。 */
export function affirmPersonnelHandover(context: PersonnelMaintainApiContext, jjid: number, version: number) {
  return requestJson<PersonnelHandover>(resourceUrl(context, '/personnel/successor-affirm-time'), context, {
    method: 'POST',
    body: {jjid, version}
  });
}

/** GET HIS 在床患者。未配置外部系统时返回真实错误。 */
export async function importPersonnelHandoverPatients(
  context: PersonnelMaintainApiContext,
  kind: PersonnelHandoverKind,
  query: Record<string, unknown> = {}
) {
  return requestJson<unknown>(resourceUrl(context, handoverRoutes[kind].importPatients), context, {
    method: 'GET',
    query
  });
}
