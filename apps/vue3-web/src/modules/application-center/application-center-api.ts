import type {MenuLayout} from '../../menu-layout';

export type {MenuLayout};

export type ApplicationCenterContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type ApplicationMenuConfiguration = {
  menuId: number;
  projectId: number;
  applicationId: number;
  parentMenuId: number | null;
  nodeType: 'DIRECTORY' | 'PAGE';
  menuKey: string;
  title: string;
  path: string;
  componentKey: string;
  iconKey: string;
  groupName: string;
  permissionModule: string;
  permissionMask: number;
  buttonPermissions: ApplicationMenuButtonPermission[];
  orderNum: number;
  enabled: boolean;
  navigationVisible: boolean;
  patientContextRequired: boolean;
  /** 页面布局，后端未下发/存量菜单缺失时前端按 standard 兼容。 */
  layout?: MenuLayout;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type ApplicationMenuButtonPermission = {
  buttonId: number;
  code: string;
  name: string;
  createdAt?: string;
};

export type ApplicationConfiguration = {
  applicationId: number;
  projectId: number;
  applicationKey: string;
  name: string;
  shortName: string;
  description: string;
  iconKey: string;
  color: string;
  softColor: string;
  orderNum: number;
  enabled: boolean;
  defaultPath: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  menus: ApplicationMenuConfiguration[];
};

export type ApplicationCatalog = {
  applications: ApplicationConfiguration[];
  canManage: boolean;
};

export type ApplicationInput = Pick<ApplicationConfiguration,
  'applicationKey' | 'name' | 'shortName' | 'description' | 'iconKey' | 'color' |
  'softColor' | 'orderNum' | 'enabled' | 'defaultPath'> & {version?: number};

export type ApplicationMenuInput = Pick<ApplicationMenuConfiguration,
  'parentMenuId' | 'nodeType' | 'menuKey' | 'title' | 'path' | 'componentKey' |
  'iconKey' | 'groupName' | 'permissionModule' | 'permissionMask' |
  'buttonPermissions' | 'orderNum' | 'enabled' | 'navigationVisible' |
  'patientContextRequired' | 'layout'> & {version?: number};

export type ApplicationMenuReorderItem = Pick<ApplicationMenuConfiguration,
  'menuId' | 'parentMenuId' | 'orderNum' | 'version'>;

type ApiEnvelope<T> = {code?: number; message?: string; errorCode?: string; data?: T};

export class ApplicationCenterApiError extends Error {
  constructor(message: string, public status: number, public code = '') {
    super(message);
  }
}

export function fetchApplicationCatalog(context: ApplicationCenterContext) {
  return request<ApplicationCatalog>(context, '/application-center');
}

export function listApplicationConfigurations(context: ApplicationCenterContext) {
  return request<ApplicationConfiguration[]>(context, '/application-center/applications');
}

export function createApplication(context: ApplicationCenterContext, input: ApplicationInput) {
  return request<ApplicationConfiguration>(context, '/application-center/applications', {method: 'POST', body: JSON.stringify(input)});
}

export function updateApplication(context: ApplicationCenterContext, id: number, input: ApplicationInput) {
  return request<ApplicationConfiguration>(context, `/application-center/applications/${id}`, {method: 'PUT', body: JSON.stringify(input)});
}

export function deleteApplication(context: ApplicationCenterContext, id: number) {
  return request<void>(context, `/application-center/applications/${id}`, {method: 'DELETE'});
}

export function createApplicationMenu(context: ApplicationCenterContext, applicationId: number, input: ApplicationMenuInput) {
  return request<ApplicationMenuConfiguration>(context, `/application-center/applications/${applicationId}/menus`, {method: 'POST', body: JSON.stringify(input)});
}

export function updateApplicationMenu(context: ApplicationCenterContext, applicationId: number, menuId: number, input: ApplicationMenuInput) {
  return request<ApplicationMenuConfiguration>(context, `/application-center/applications/${applicationId}/menus/${menuId}`, {method: 'PUT', body: JSON.stringify(input)});
}

export function reorderApplicationMenus(context: ApplicationCenterContext, applicationId: number, menus: ApplicationMenuReorderItem[]) {
  return request<void>(context, `/application-center/applications/${applicationId}/menus/reorder`, {method: 'PUT', body: JSON.stringify({menus})});
}

export function deleteApplicationMenu(context: ApplicationCenterContext, applicationId: number, menuId: number) {
  return request<void>(context, `/application-center/applications/${applicationId}/menus/${menuId}`, {method: 'DELETE'});
}

async function request<T>(context: ApplicationCenterContext, path: string, init: RequestInit = {}): Promise<T> {
  const projectId = context.projectId.trim();
  if (!projectId) throw new ApplicationCenterApiError('缺少项目上下文', 400, 'PROJECT_REQUIRED');
  const base = context.apiBaseUrl.replace(/\/$/, '') || '/api';
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (init.body) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(`${base}/v1/projects/${encodeURIComponent(projectId)}${path}`, {
    ...init,
    credentials: 'include',
    headers: {...headers, ...(init.headers || {})}
  });
  let payload: ApiEnvelope<T> = {};
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new ApplicationCenterApiError(`应用中心接口返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new ApplicationCenterApiError(payload.message || `应用中心请求失败（HTTP ${response.status}）`, response.status, payload.errorCode || '');
  }
  return payload.data as T;
}
