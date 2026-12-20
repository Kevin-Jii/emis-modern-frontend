export type TriageApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type DictionaryOption = {
  infocode?: string | number;
  info?: string;
  value?: string | number;
  label?: string;
};

export type MassCasualtyEvent = {
  id: number;
  projectId?: number;
  occurredAt: string;
  eventTypeCode: string;
  location: string;
  content: string;
  batchCount: number;
  peopleCount: number;
  version: number;
  status?: string;
};

export type MassCasualtyEventInput = Pick<MassCasualtyEvent, 'occurredAt' | 'eventTypeCode' | 'location' | 'content'> & {
  version?: number;
};

export type MassCasualtyEventPage = {
  rows: MassCasualtyEvent[];
  total: number;
  pageNum: number;
  pageSize: number;
};

export type TriageTimeoutRule = {
  id: number;
  projectId?: number;
  triageLevelCode: string;
  triageLevelName: string;
  timeoutMinutes: number | null;
  version: number;
  updatedAt?: string;
};

export type TriageTimeoutRuleInput = {
  triageLevelCode: string;
  timeoutMinutes: number | null;
  version: number;
};

export type TriageTimeoutReminder = {
  emgSeq: number;
  emgDat: string;
  vstCad: string;
  cstNam: string;
  cstSexCodName?: string;
  cstAge?: string;
  cstAgeCodeNam?: string;
  emgDepCod: string;
  emgDepCodName?: string;
  preDgnCod?: string;
  emgFkCodName?: string;
  cstDspCodNameNew?: string;
  arvChlCodName?: string;
  grnChl?: string;
  grnChlName?: string;
  preUsrNam?: string;
  doctorName?: string;
  version?: number;
  outtime: number;
  timeoutMinutes: number;
};

export type TriageTimeoutReminderPage = {
  rows: TriageTimeoutReminder[];
  total: number;
  pageNum: number;
  pageSize: number;
};

export class TriageApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'TriageApiError';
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

function resourceUrl(context: TriageApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId) throw new TriageApiError('未配置项目 ID，无法请求预检分诊数据', 400);
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  url: string,
  context: TriageApiContext,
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
    throw new TriageApiError(`接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new TriageApiError(
      payload.message || payload.msg || `接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

export async function listMassCasualtyEvents(
  context: TriageApiContext,
  query: {condition?: string; pageNum: number; pageSize: number}
) {
  const data = await requestJson<MassCasualtyEventPage>(
    resourceUrl(context, '/triage/mass-casualty-events'),
    context,
    {method: 'GET', query}
  );
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0)
  };
}

export async function createMassCasualtyEvent(context: TriageApiContext, input: MassCasualtyEventInput) {
  return requestJson<MassCasualtyEvent>(
    resourceUrl(context, '/triage/mass-casualty-events'),
    context,
    {method: 'POST', body: {...input, version: undefined}}
  );
}

export async function updateMassCasualtyEvent(
  context: TriageApiContext,
  id: number,
  input: MassCasualtyEventInput
) {
  return requestJson<MassCasualtyEvent>(
    resourceUrl(context, `/triage/mass-casualty-events/${id}`),
    context,
    {method: 'PUT', body: input}
  );
}

export async function deleteMassCasualtyEvent(context: TriageApiContext, id: number, version: number) {
  await requestJson<void>(
    resourceUrl(context, `/triage/mass-casualty-events/${id}`),
    context,
    {method: 'DELETE', query: {version}}
  );
}

export async function getTriageTimeoutRules(context: TriageApiContext) {
  const data = await requestJson<TriageTimeoutRule[]>(
    resourceUrl(context, '/triage/timeout-rules'),
    context,
    {method: 'GET'}
  );
  return Array.isArray(data) ? data : [];
}

export async function saveTriageTimeoutRules(context: TriageApiContext, rules: TriageTimeoutRuleInput[]) {
  const data = await requestJson<TriageTimeoutRule[]>(
    resourceUrl(context, '/triage/timeout-rules'),
    context,
    {method: 'PUT', body: {rules}}
  );
  return Array.isArray(data) ? data : [];
}

export async function listTriageTimeoutReminders(
  context: TriageApiContext,
  query: {cstNam?: string; vstCad?: string; emgDepCod?: string; startTime?: string; endTime?: string; pageNum: number; pageSize: number}
) {
  const data = await requestJson<TriageTimeoutReminderPage>(
    resourceUrl(context, '/pre-triage/outtimelist'),
    context,
    {method: 'GET', query}
  );
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || query.pageNum),
    pageSize: Number(data?.pageSize || query.pageSize)
  };
}

export async function getMassCasualtyEventTypes(context: TriageApiContext) {
  const data = await requestJson<{itemsByType?: Record<string, DictionaryOption[]>}>(
    resourceUrl(context, '/dictionaries/items'),
    context,
    {method: 'GET', query: {typeCodes: 'QSSJ_TYPE'}}
  );
  return Array.isArray(data?.itemsByType?.QSSJ_TYPE) ? data.itemsByType.QSSJ_TYPE : [];
}

export function optionValue(option: DictionaryOption) {
  return String(option.infocode ?? option.value ?? '');
}

export function optionLabel(option: DictionaryOption) {
  return String(option.info ?? option.label ?? option.value ?? '');
}
