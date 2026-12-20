export type FirstAidCenterType = 'chest-pain' | 'stroke' | 'trauma';
export type FirstAidEncounterStatus = 'REGISTERED' | 'IN_TREATMENT' | 'COMPLETED' | 'ARCHIVED';

export type FirstAidPatientApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type FirstAidPatientPermissions = {
  canQuery: boolean;
  canCreate: boolean;
  canUpdate: boolean;
};

export type FirstAidPatient = {
  patientId: number;
  projectId: number;
  mpiPatientId: string;
  medicalRecordNo: string;
  patientName: string;
  gender: string;
  birthDate: string;
  identityNumber: string;
  phone: string;
  address: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type FirstAidEncounter = {
  encounterId: number;
  projectId: number;
  patientId: number;
  centerType: FirstAidCenterType;
  legacyEmgSeq: string;
  visitNo: string;
  arrivedAt: string;
  diagnosis: string;
  status: FirstAidEncounterStatus;
  remark: string;
  departmentId: number;
  ownerUserId: number;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type FirstAidEncounterEvent = {
  eventId: number;
  encounterId: number;
  eventType: string;
  fromStatus: string;
  toStatus: string;
  note: string;
  actorId: number;
  actorName: string;
  occurredAt: string;
  createdAt: string;
};

export type FirstAidPatientRecord = {
  patient: FirstAidPatient;
  encounter: FirstAidEncounter;
};

export type FirstAidPatientDetail = {
  patient: FirstAidPatient;
  encounters: FirstAidEncounter[];
  events: FirstAidEncounterEvent[];
};

export type FirstAidPatientCreateInput = {
  mpiPatientId: string;
  medicalRecordNo: string;
  patientName: string;
  gender: string;
  birthDate: string;
  identityNumber: string;
  phone: string;
  address: string;
  centerType: FirstAidCenterType;
  legacyEmgSeq: string;
  visitNo: string;
  arrivedAt: string;
  diagnosis: string;
  remark: string;
};

export type FirstAidPatientUpdateInput = Omit<FirstAidPatientCreateInput, 'centerType' | 'legacyEmgSeq'> & {
  patientVersion: number;
  encounterId: number;
  encounterVersion: number;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

export class FirstAidPatientApiError extends Error {
  constructor(message: string, readonly status: number, readonly errorCode = '') {
    super(message);
    this.name = 'FirstAidPatientApiError';
  }
}

function projectUrl(context: FirstAidPatientApiContext, path: string) {
  if (!context.projectId) throw new FirstAidPatientApiError('未配置项目 ID', 400, 'PROJECT_REQUIRED');
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  context: FirstAidPatientApiContext,
  path: string,
  options: {method?: string; query?: Record<string, unknown>; body?: unknown} = {}
): Promise<T> {
  const target = new URL(projectUrl(context, path), window.location.origin);
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') target.searchParams.set(key, String(value));
  });
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(target, {
    method: options.method || 'GET',
    credentials: 'include',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new FirstAidPatientApiError(`急救患者接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new FirstAidPatientApiError(
      payload.message || payload.msg || `急救患者接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

export async function listFirstAidPatients(
  context: FirstAidPatientApiContext,
  query: {
    centerType: FirstAidCenterType;
    keyword?: string;
    status?: FirstAidEncounterStatus;
    startTime?: string;
    endTime?: string;
    pageNum: number;
    pageSize: number;
  }
) {
  const data = await requestJson<{
    rows?: FirstAidPatientRecord[];
    total?: number;
    pageNum?: number;
    pageSize?: number;
    permissions?: FirstAidPatientPermissions;
  }>(context, '/first-aid/patients', {query});
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || query.pageNum),
    pageSize: Number(data?.pageSize || query.pageSize),
    permissions: data?.permissions || {canQuery: true, canCreate: false, canUpdate: false}
  };
}

export function getFirstAidPatient(
  context: FirstAidPatientApiContext,
  patientId: number,
  centerType: FirstAidCenterType
) {
  return requestJson<FirstAidPatientDetail>(context, `/first-aid/patients/${patientId}`, {query: {centerType}});
}

export function createFirstAidPatient(context: FirstAidPatientApiContext, input: FirstAidPatientCreateInput) {
  return requestJson<FirstAidPatientDetail>(context, '/first-aid/patients', {method: 'POST', body: input});
}

export function updateFirstAidPatient(
  context: FirstAidPatientApiContext,
  patientId: number,
  centerType: FirstAidCenterType,
  input: FirstAidPatientUpdateInput
) {
  return requestJson<FirstAidPatientDetail>(context, `/first-aid/patients/${patientId}`, {
    method: 'PUT', query: {centerType}, body: input
  });
}

export function transitionFirstAidEncounter(
  context: FirstAidPatientApiContext,
  encounterId: number,
  input: {targetStatus: FirstAidEncounterStatus; note: string; version: number}
) {
  return requestJson<FirstAidEncounter>(context, `/first-aid/encounters/${encounterId}/transitions`, {
    method: 'POST', body: input
  });
}

export async function listFirstAidEncounterEvents(
  context: FirstAidPatientApiContext,
  encounterId: number
) {
  const data = await requestJson<FirstAidEncounterEvent[] | null>(
    context, `/first-aid/encounters/${encounterId}/events`
  );
  return Array.isArray(data) ? data : [];
}
