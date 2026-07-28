export type FirstAidCapabilityStatus = 'READY' | 'MIGRATING' | 'WAITING_BACKEND';

export type FirstAidCapability = {
  key: string;
  name: string;
  route: string;
  status: FirstAidCapabilityStatus;
  legacyArea: string;
  backendContract: string;
};

export type FirstAidBootstrap = {
  projectId: number;
  application: {
    key: string;
    name: string;
    version: string;
  };
  migration: {
    legacyVuePages: number;
    legacyApiCalls: number;
    copiedAssets: number;
  };
  capabilities: FirstAidCapability[];
  permissions: {
    bootstrap: boolean;
    patientQuery: boolean;
    patientCreate: boolean;
    patientUpdate: boolean;
    formQuery: boolean;
    formCreate: boolean;
    formUpdate: boolean;
    formDelete: boolean;
    recordQuery: boolean;
    recordCreate: boolean;
    recordUpdate: boolean;
    recordDelete: boolean;
  };
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  data?: T;
  errorCode?: string;
};

export class FirstAidApiError extends Error {
  constructor(message: string, readonly status: number, readonly errorCode = '') {
    super(message);
  }
}

function headers(accessToken?: string) {
  return {
    Accept: 'application/json',
    ...(accessToken ? {Authorization: `Bearer ${accessToken}`} : {})
  };
}

export async function fetchFirstAidBootstrap(options: {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
}) {
  const response = await fetch(
    `${options.apiBaseUrl}/v1/projects/${encodeURIComponent(options.projectId)}/first-aid/bootstrap`,
    {credentials: 'include', headers: headers(options.accessToken)}
  );
  const payload = await response.json().catch(() => ({})) as ApiEnvelope<FirstAidBootstrap>;
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new FirstAidApiError(
      payload.message || `急救应用启动接口失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode
    );
  }
  if (!payload.data) throw new FirstAidApiError('急救应用启动接口未返回数据', response.status);
  return payload.data;
}
