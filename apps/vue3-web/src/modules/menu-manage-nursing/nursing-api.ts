export type NursingApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type NursingRecord = Record<string, unknown>;

export type NursingListPage = {
  rows: NursingRecord[];
  total: number;
};

export type ConditionRecordQuery = {
  emgSeq: string;
  pageNum: number;
  pageSize: number;
  dataSource?: string;
};

export type HandoverRecordQuery = {
  emgSeq: string;
  pageNum: number;
  pageSize: number;
  tempno?: string;
};

export type DrugRegistrationQuery = {
  emgSeq: string;
  startTime?: string;
  endTime?: string;
  patientName?: string;
  drugName?: string;
  pageNum: number;
  pageSize: number;
};

export type NursingManagementRecordInput = {
  emgSeq: number;
  patientId?: number;
  vstCad?: string;
  patientName?: string;
  businessNo?: string;
  occurredAt?: string;
  version?: number;
  fields: NursingRecord;
};

export type AdmissionAssessmentInput = NursingManagementRecordInput;

export class NursingApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'NursingApiError';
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

function projectUrl(context: NursingApiContext, path: string) {
  if (!context.projectId.trim()) {
    throw new NursingApiError('未配置项目 ID，无法请求护理管理数据', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/nursing-management${path}`;
}

function headers(context: NursingApiContext) {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

async function requestJson<T>(
  context: NursingApiContext,
  path: string,
  options: {method?: string; query?: Record<string, string | number | undefined>; body?: unknown} = {}
): Promise<T> {
  const origin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
  const target = new URL(projectUrl(context, path), origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') target.searchParams.set(key, String(value));
  });
  const requestHeaders = headers(context);
  if (options.body !== undefined) requestHeaders['Content-Type'] = 'application/json';
  const response = await fetch(target, {
    method: options.method || 'GET',
    credentials: 'include',
    headers: requestHeaders,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  if (response.status === 204) return undefined as T;

  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new NursingApiError(`护理接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new NursingApiError(
      payload.message || payload.msg || `护理接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function isRecord(value: unknown): value is NursingRecord {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function responsePage(value: unknown): NursingListPage {
  const source = isRecord(value) ? value : {};
  const rows = Array.isArray(source.rows) ? source.rows.filter(isRecord) : [];
  const total = Number(source.total ?? rows.length);
  return {rows, total: Number.isFinite(total) ? total : rows.length};
}

function assertEmgSeq(emgSeq: string) {
  if (!emgSeq.trim()) {
    throw new NursingApiError('当前页面缺少患者就诊序号 emgSeq，未发送护理接口请求', 400, 'MISSING_EMG_SEQ');
  }
}

export async function listConditionRecords(context: NursingApiContext, query: ConditionRecordQuery) {
  assertEmgSeq(query.emgSeq);
  return responsePage(await requestJson<unknown>(context, '/condition-records', {query}));
}

export async function createConditionRecord(context: NursingApiContext, input: NursingManagementRecordInput) {
  return createNursingManagementRecord(context, '/condition-records', input);
}

export async function updateConditionRecord(context: NursingApiContext, recordId: unknown, input: NursingManagementRecordInput) {
  return updateNursingManagementRecord(context, `/condition-records/${encodeURIComponent(String(recordId))}`, input);
}

export async function deleteConditionRecord(context: NursingApiContext, recordId: unknown) {
  await requestJson<void>(context, `/condition-records/${encodeURIComponent(String(recordId))}`, {method: 'DELETE'});
}

export async function listHandoverRecords(context: NursingApiContext, query: HandoverRecordQuery) {
  assertEmgSeq(query.emgSeq);
  return responsePage(await requestJson<unknown>(context, '/handover-records', {query}));
}

export async function createHandoverRecord(context: NursingApiContext, input: NursingManagementRecordInput) {
  return createNursingManagementRecord(context, '/handover-records', input);
}

export async function updateHandoverRecord(context: NursingApiContext, recordId: unknown, input: NursingManagementRecordInput) {
  return updateNursingManagementRecord(context, `/handover-records/${encodeURIComponent(String(recordId))}`, input);
}

export async function deleteHandoverRecord(context: NursingApiContext, recordId: unknown) {
  await requestJson<void>(context, `/handover-records/${encodeURIComponent(String(recordId))}`, {method: 'DELETE'});
}

export async function listDrugRegistrations(context: NursingApiContext, query: DrugRegistrationQuery) {
  assertEmgSeq(query.emgSeq);
  return responsePage(await requestJson<unknown>(context, '/drug-registrations', {query}));
}

export async function createDrugRegistration(context: NursingApiContext, input: NursingManagementRecordInput) {
  return createNursingManagementRecord(context, '/drug-registrations', input);
}

export async function updateDrugRegistration(context: NursingApiContext, recordId: unknown, input: NursingManagementRecordInput) {
  return updateNursingManagementRecord(context, `/drug-registrations/${encodeURIComponent(String(recordId))}`, input);
}

export async function deleteDrugRegistration(context: NursingApiContext, recordId: unknown) {
  await requestJson<void>(context, `/drug-registrations/${encodeURIComponent(String(recordId))}`, {method: 'DELETE'});
}

export async function getAdmissionAssessment(context: NursingApiContext, emgSeq: string) {
  assertEmgSeq(emgSeq);
  const data = await requestJson<unknown>(context, '/admission-assessment', {query: {emgSeq}});
  return isRecord(data) ? data : {};
}

export async function listAdmissionAssessments(context: NursingApiContext, emgSeq: string, pageNum: number, pageSize: number) {
  assertEmgSeq(emgSeq);
  return responsePage(await requestJson<unknown>(context, '/admission-assessments', {query: {emgSeq, pageNum, pageSize}}));
}

export async function createAdmissionAssessment(context: NursingApiContext, input: AdmissionAssessmentInput) {
  assertEmgSeq(String(input.emgSeq));
  const data = await requestJson<unknown>(context, '/admission-assessments', {method: 'POST', body: input});
  return isRecord(data) ? data : {};
}

export async function updateAdmissionAssessment(context: NursingApiContext, recordId: unknown, input: AdmissionAssessmentInput) {
  return updateNursingManagementRecord(context, `/admission-assessments/${encodeURIComponent(String(recordId))}`, input);
}

export async function deleteAdmissionAssessment(context: NursingApiContext, recordId: unknown) {
  await requestJson<void>(context, `/admission-assessments/${encodeURIComponent(String(recordId))}`, {method: 'DELETE'});
}

export async function listSystemAssessments(context: NursingApiContext, emgSeq: string, pageNum: number, pageSize: number) {
  assertEmgSeq(emgSeq);
  return responsePage(await requestJson<unknown>(context, '/system-assessments', {query: {emgSeq, pageNum, pageSize}}));
}

export async function createSystemAssessment(context: NursingApiContext, input: NursingManagementRecordInput) {
  return createNursingManagementRecord(context, '/system-assessments', input);
}

export async function updateSystemAssessment(context: NursingApiContext, recordId: unknown, input: NursingManagementRecordInput) {
  return updateNursingManagementRecord(context, `/system-assessments/${encodeURIComponent(String(recordId))}`, input);
}

export async function deleteSystemAssessment(context: NursingApiContext, recordId: unknown) {
  await requestJson<void>(context, `/system-assessments/${encodeURIComponent(String(recordId))}`, {method: 'DELETE'});
}

async function createNursingManagementRecord(
  context: NursingApiContext,
  path: string,
  input: NursingManagementRecordInput
) {
  assertEmgSeq(String(input.emgSeq));
  const data = await requestJson<unknown>(context, path, {method: 'POST', body: input});
  return isRecord(data) ? data : {};
}

async function updateNursingManagementRecord(
  context: NursingApiContext,
  path: string,
  input: NursingManagementRecordInput
) {
  if (!input.version || input.version <= 0) {
    throw new NursingApiError('记录缺少 version，未发送更新请求', 400, 'MISSING_VERSION');
  }
  const data = await requestJson<unknown>(context, path, {method: 'PUT', body: input});
  return isRecord(data) ? data : {};
}
