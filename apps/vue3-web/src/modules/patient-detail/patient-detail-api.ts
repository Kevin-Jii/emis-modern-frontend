export type PatientDetailApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type PatientDetailRow = Record<string, unknown>;

export class PatientDetailApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'PatientDetailApiError';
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

function requireEmgSeq(emgSeq: string | number) {
  const sequence = String(emgSeq).trim();
  if (!/^[1-9]\d*$/.test(sequence)) {
    throw new PatientDetailApiError('emgSeq 必须是有效的患者就诊序号', 400, 'EMG_SEQ_REQUIRED');
  }
  return sequence;
}

function projectUrl(context: PatientDetailApiContext, path: string) {
  if (!context.projectId.trim()) {
    throw new PatientDetailApiError('未配置项目 ID，无法请求患者详情', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

function headers(context: PatientDetailApiContext): HeadersInit {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

async function requestJson<T>(context: PatientDetailApiContext, path: string, query?: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const suffix = search.toString();
  const response = await fetch(`${projectUrl(context, path)}${suffix ? `?${suffix}` : ''}`, {
    method: 'GET',
    credentials: 'include',
    headers: headers(context)
  });
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new PatientDetailApiError(`患者详情接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new PatientDetailApiError(
      payload.message || payload.msg || `患者详情接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function rowsFrom(data: unknown): PatientDetailRow[] {
  if (Array.isArray(data)) {
    return data.filter((row): row is PatientDetailRow => Boolean(row && typeof row === 'object'));
  }
  if (data && typeof data === 'object' && Array.isArray((data as {rows?: unknown}).rows)) {
    return ((data as {rows: unknown[]}).rows).filter((row): row is PatientDetailRow => Boolean(row && typeof row === 'object'));
  }
  return [];
}

/** GET /patients/{emgSeq}/history */
export async function listPatientVisitHistory(context: PatientDetailApiContext, emgSeq: string | number) {
  return rowsFrom(await requestJson<unknown>(context, `/patients/${requireEmgSeq(emgSeq)}/history`));
}

/** GET /patients/{emgSeq}/orders */
export async function listPatientOrders(context: PatientDetailApiContext, emgSeq: string | number) {
  return rowsFrom(await requestJson<unknown>(context, `/patients/${requireEmgSeq(emgSeq)}/orders`, {pageNum: 1, pageSize: 50}));
}

/** GET /patients/{emgSeq}/temperature */
export async function listPatientVitalSigns(context: PatientDetailApiContext, emgSeq: string | number) {
  return rowsFrom(await requestJson<unknown>(context, `/patients/${requireEmgSeq(emgSeq)}/temperature`));
}

/** GET /patients/{emgSeq}/exam-results */
export async function listPatientExamResults(context: PatientDetailApiContext, emgSeq: string | number) {
  return rowsFrom(await requestJson<unknown>(context, `/patients/${requireEmgSeq(emgSeq)}/exam-results`, {pageNum: 1, pageSize: 50}));
}

/** GET /patients/{emgSeq}/outcomes */
export async function listPatientOutcomes(context: PatientDetailApiContext, emgSeq: string | number) {
  return rowsFrom(await requestJson<unknown>(context, `/patients/${requireEmgSeq(emgSeq)}/outcomes`));
}

/** GET /patients/{emgSeq}/consultations */
export async function listPatientConsultations(context: PatientDetailApiContext, emgSeq: string | number) {
  return rowsFrom(await requestJson<unknown>(context, `/patients/${requireEmgSeq(emgSeq)}/consultations`, {pageNum: 1, pageSize: 50}));
}

/** GET /patients/{emgSeq}/health-education */
export async function listPatientHealthEducation(context: PatientDetailApiContext, emgSeq: string | number) {
  return rowsFrom(await requestJson<unknown>(context, `/patients/${requireEmgSeq(emgSeq)}/health-education`));
}
