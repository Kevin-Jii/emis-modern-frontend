import type {AuthUser} from './auth-store.js';

export type ProjectSessionPayload = {
  code?: number;
  message?: string;
  data?: {
    menus?: unknown[];
    menuDTO?: {menuList?: unknown[]};
    menuList?: unknown[];
    buttonPermissions?: unknown[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

type ApiPayload = {
  code?: number;
  message?: string;
  msg?: string;
  data?: unknown;
  user?: unknown;
};

function authHeaders(token: string) {
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function requestJson<T>(url: string, token: string): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: authHeaders(token)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json() as ApiPayload;
  if (payload.code !== undefined && payload.code !== 200) {
    throw new Error(payload.message || payload.msg || `接口返回 code ${payload.code}`);
  }
  return payload as T;
}

function normalizeUser(value: unknown): AuthUser | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  const stringValue = (...keys: string[]) => {
    const matched = keys.map(key => source[key]).find(item => item !== null && item !== undefined && String(item).trim());
    return matched === undefined ? undefined : String(matched);
  };
  const user: AuthUser = {
    userId: source.userId as string | number | undefined,
    userName: stringValue('userName', 'username', 'loginName'),
    empName: stringValue('empName', 'realName', 'nickName'),
    deptId: source.deptId as string | number | undefined,
    deptName: stringValue('deptName', 'departmentName'),
    hospitalCode: source.hospitalCode as string | number | undefined,
    hospitalRdn: stringValue('hospitalRdn', 'hosrdn'),
    hospitalName: stringValue('hospitalName')
  };
  return user.userName || user.empName ? user : null;
}

export async function fetchAuthUser(url: string, token: string): Promise<AuthUser> {
  const payload = await requestJson<ApiPayload>(url, token);
  const user = normalizeUser(payload.data ?? payload.user ?? payload);
  if (!user) throw new Error('用户信息接口未返回有效身份');
  return user;
}

export function fetchProjectSession(url: string, token: string) {
  return requestJson<ProjectSessionPayload>(url, token);
}
