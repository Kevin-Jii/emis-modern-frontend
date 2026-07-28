import {
  normalizeFormDefinition,
  type DynamicFormDefinition
} from './dynamic-form-types';
import type {DynamicFormRepository} from './dynamic-form-repository';

type RemoteRepositoryOptions = {
  apiBaseUrl: string;
  accessToken?: string;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  data?: T;
};

export class DynamicFormRepositoryError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errorCode = ''
  ) {
    super(message);
  }
}

function repositoryErrorMessage(status: number, message?: string) {
  if (status === 401) return '登录已失效，请从统一身份门户重新进入当前项目';
  if (status === 501 && message?.includes('项目维护接口暂不支持')) {
    return '动态表单接口未加载：请重启最新 emis-Unified-go 后端，并确认已执行 075、077 数据库迁移';
  }
  return message || `动态表单请求失败（HTTP ${status}）`;
}

export function createRemoteDynamicFormRepository(options: RemoteRepositoryOptions): DynamicFormRepository {
  const apiBaseUrl = options.apiBaseUrl.replace(/\/$/, '');
  const versions = new Map<string, number>();

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(init.body ? {'Content-Type': 'application/json'} : {}),
        ...(options.accessToken ? {Authorization: `Bearer ${options.accessToken}`} : {}),
        ...(init.headers || {})
      }
    });
    const payload = await response.json().catch(() => ({})) as ApiEnvelope<T> & {errorCode?: string};
    if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
      throw new DynamicFormRepositoryError(
        repositoryErrorMessage(response.status, payload.message),
        response.status,
        payload.errorCode
      );
    }
    return payload.data as T;
  }

  return {
    async list(projectId) {
      const forms = await request<DynamicFormDefinition[]>(
        `/v1/projects/${encodeURIComponent(projectId)}/dynamic-forms`
      );
      const normalized = (forms || []).map(normalizeFormDefinition);
      for (const form of normalized) {
        if (form.storageVersion) versions.set(form.id, form.storageVersion);
      }
      return normalized;
    },
    async save(projectId, form) {
      const saved = await request<DynamicFormDefinition>(
        `/v1/projects/${encodeURIComponent(projectId)}/dynamic-forms/${encodeURIComponent(form.id)}`,
        {method: 'PUT', body: JSON.stringify(form)}
      );
      const normalized = normalizeFormDefinition(saved);
      if (normalized.storageVersion) versions.set(normalized.id, normalized.storageVersion);
      return normalized;
    },
    async remove(projectId, id) {
      await request<null>(
        `/v1/projects/${encodeURIComponent(projectId)}/dynamic-forms/${encodeURIComponent(id)}?version=${versions.get(id) || 0}`,
        {method: 'DELETE'}
      );
      versions.delete(id);
    }
  };
}
