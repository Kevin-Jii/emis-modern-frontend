import {AestheticApiError, type AestheticApiContext} from './aesthetic-api';

export type ProjectDirectoryUser = {
  userId: number;
  employeeNo: string;
  userName: string;
  realName: string;
  departmentId: number;
  departmentName: string;
};

type UserDirectoryEnvelope = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  error?: {code?: string; message?: string};
  data?: {rows?: ProjectDirectoryUser[]};
};

export async function searchProjectDirectoryUsers(context: AestheticApiContext, queryLike = '') {
  const projectId = context.projectId.trim();
  if (!projectId) throw new AestheticApiError('缺少项目上下文，无法加载平台人员', 400, 'PROJECT_REQUIRED');
  const target = new URL(
    `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(projectId)}/users`,
    window.location.origin
  );
  const normalizedQuery = queryLike.trim();
  if (normalizedQuery) target.searchParams.set('queryLike', normalizedQuery);
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(target, {credentials: 'include', headers});
  let payload: UserDirectoryEnvelope;
  try {
    payload = await response.json() as UserDirectoryEnvelope;
  } catch {
    throw new AestheticApiError(`平台人员目录返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new AestheticApiError(
      payload.error?.message || payload.message || payload.msg || `平台人员目录请求失败（HTTP ${response.status}）`,
      response.status,
      payload.error?.code || payload.errorCode || ''
    );
  }
  return Array.isArray(payload.data?.rows) ? payload.data.rows : [];
}
