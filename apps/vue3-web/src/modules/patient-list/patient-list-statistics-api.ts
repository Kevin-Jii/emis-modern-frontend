export type PatientListStatisticsContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type PatientStatisticsItem = {
  code: string;
  name: string;
  count: number;
};

export type PatientStatistics = {
  total: number;
  signed: number;
  unsigned: number;
  over72Hours: number;
  types: PatientStatisticsItem[];
};

type ApiEnvelope = {
  code?: number;
  message?: string;
  msg?: string;
  data?: PatientStatistics;
};

export class PatientListStatisticsError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'PatientListStatisticsError';
    this.status = status;
  }
}

/** GET /patients/statistics */
export async function getPatientListStatistics(
  context: PatientListStatisticsContext,
  query: URLSearchParams
) {
  if (!context.projectId.trim()) {
    throw new PatientListStatisticsError('当前菜单未提供项目 ID，无法请求患者统计', 400);
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  const suffix = query.toString();
  const response = await fetch(
    `${base}/v1/projects/${encodeURIComponent(context.projectId)}/patients/statistics${suffix ? `?${suffix}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(context.accessToken ? {Authorization: `Bearer ${context.accessToken}`} : {})
      }
    }
  );
  let payload: ApiEnvelope;
  try {
    payload = await response.json() as ApiEnvelope;
  } catch {
    throw new PatientListStatisticsError(`患者统计接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200) || !payload.data) {
    throw new PatientListStatisticsError(
      payload.message || payload.msg || `患者统计请求失败（HTTP ${response.status}）`,
      response.status
    );
  }
  return {
    total: Number(payload.data.total || 0),
    signed: Number(payload.data.signed || 0),
    unsigned: Number(payload.data.unsigned || 0),
    over72Hours: Number(payload.data.over72Hours || 0),
    types: Array.isArray(payload.data.types) ? payload.data.types : []
  };
}
