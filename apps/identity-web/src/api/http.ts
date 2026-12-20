/**
 * platform 后端（8921）统一请求层。
 * 响应信封：{ code, message, data, requestId?, timestamp? }，code !== 200 视为业务错误。
 * token 从 sessionStorage 的 emis.auth 读取（与现有业务前端同一键），避免 api 层与 store 循环依赖。
 */

export const AUTH_STORAGE_KEY = 'emis.auth';
export const UNAUTHORIZED_EVENT = 'emis:unauthorized';

export interface ApiEnvelope<T> {
  code: number;
  message: string;
  msg?: string;
  data?: T;
  requestId?: string;
  timestamp?: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: number;

  constructor(message: string, status: number, code: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** 兼容现有前端写入的多种 emis.auth 形态：JSON 对象 / 裸 token 字符串。 */
export function readStoredToken(): string {
  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return '';
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === 'string') return parsed;
      if (parsed && typeof parsed === 'object') {
        const record = parsed as Record<string, unknown>;
        const token = record.accessToken ?? record.token;
        return typeof token === 'string' ? token : '';
      }
      return '';
    } catch {
      return raw;
    }
  } catch {
    return '';
  }
}

export function clearStoredAuth(): void {
  try {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // sessionStorage 不可用时忽略，守卫会按无 token 处理。
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: Record<string, unknown>;
  /** 登录等公开接口不带 Authorization，也不触发 401 跳转。 */
  anonymous?: boolean;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (!options.anonymous) {
    const token = readStoredToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError('无法连接认证服务，请检查网络后重试', 0, 0);
  }

  let envelope: ApiEnvelope<T> | null = null;
  try {
    envelope = (await response.json()) as ApiEnvelope<T>;
  } catch {
    envelope = null;
  }

  if (!response.ok || !envelope || envelope.code !== 200) {
    const message = envelope?.message || envelope?.msg || `请求失败（HTTP ${response.status}）`;
    if (response.status === 401 && !options.anonymous) {
      clearStoredAuth();
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    }
    throw new ApiError(message, response.status, envelope?.code ?? response.status);
  }

  return envelope.data as T;
}
