export type NurseWorkstationApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type NursePermissionSet = {
  query: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  export: boolean;
};

export type NurseRecord = {
  recordId: number;
  projectId: number;
  resource: string;
  emgSeq: number;
  patientId: number;
  vstCad: string;
  patientName: string;
  businessNo: string;
  occurredAt: string;
  state: string;
  fields: Record<string, unknown>;
  departmentId: number;
  ownerUserId: number;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type NursePatient = Record<string, unknown> & {
  patientId?: number;
  emgSeq?: number;
  vstCad?: string;
  cstNam?: string;
  cstSexCod?: string;
  cstSexCodName?: string;
  sexNam?: string;
  cstAge?: string;
  cstAgeCodeNam?: string;
  age?: string | number;
  bedPlace?: string | number;
  type?: string | number;
  bedNum?: string;
  bedNumber?: string;
  lqBedNam?: string;
  lgBedNam?: string;
  fssBedNam?: string;
  frlgBedNam?: string;
  cyBed?: string;
  emgBed?: string;
  emgDat?: string;
  emgDepCod?: string;
  emgDepCodName?: string;
  emgFkCode?: string;
  emgFkCodName?: string;
  preDgnCod?: string;
  jbzdDes?: string;
  hisYsZd?: string;
  grnChl?: string | number;
  grnChlPat?: string | number;
  hasNewOrders?: string | number;
};

export type NursePage<T> = {
  rows: T[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: NursePermissionSet;
};

export type NurseListQuery = {
  condition?: string;
  emgSeq?: number;
  startDate?: string;
  endDate?: string;
  state?: string;
  pageNum: number;
  pageSize: number;
};

export type NurseRecordInput = {
  emgSeq?: number;
  patientId?: number;
  vstCad?: string;
  patientName?: string;
  businessNo?: string;
  occurredAt: string;
  fields: Record<string, unknown>;
  version?: number;
};

export class NurseWorkstationApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function endpoint(context: NurseWorkstationApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/nurse-workstation${path}`;
}

function headers(context: NurseWorkstationApiContext, json = false) {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (json) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

async function request<T>(context: NurseWorkstationApiContext, path: string, init: RequestInit = {}) {
  const response = await fetch(endpoint(context, path), {
    credentials: 'include', ...init, headers: {...headers(context, Boolean(init.body)), ...(init.headers || {})}
  });
  if (response.status === 204) return undefined as T;
  let payload: Record<string, unknown> = {};
  try { payload = await response.json(); } catch { payload = {}; }
  if (!response.ok) {
    throw new NurseWorkstationApiError(
      response.status,
      String(payload.errorCode || payload.code || 'NURSE_WORKSTATION_ERROR'),
      String(payload.message || `请求失败（HTTP ${response.status}）`)
    );
  }
  return payload.data as T;
}

function queryString(moduleCode: string, values: Record<string, unknown>) {
  const query = new URLSearchParams({moduleCode});
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  });
  return query.toString();
}

export function listNursePatients(context: NurseWorkstationApiContext, moduleCode: string, query: NurseListQuery) {
  return request<NursePage<NursePatient>>(context, `/patients?${queryString(moduleCode, query)}`);
}

export function listNurseRecords(context: NurseWorkstationApiContext, moduleCode: string, resource: string, query: NurseListQuery) {
  return request<NursePage<NurseRecord>>(context, `/records/${encodeURIComponent(resource)}?${queryString(moduleCode, query)}`);
}

export function listDepartmentStatistics(context: NurseWorkstationApiContext, moduleCode: string, query: NurseListQuery) {
  return request<NursePage<Record<string, unknown>>>(context, `/statistics/departments?${queryString(moduleCode, query)}`);
}

export function createNurseRecord(context: NurseWorkstationApiContext, moduleCode: string, resource: string, input: NurseRecordInput) {
  return request<NurseRecord>(context, `/records/${encodeURIComponent(resource)}?${queryString(moduleCode, {})}`, {
    method: 'POST', body: JSON.stringify(input)
  });
}

export function updateNurseRecord(context: NurseWorkstationApiContext, moduleCode: string, resource: string, recordId: number, input: NurseRecordInput) {
  return request<NurseRecord>(context, `/records/${encodeURIComponent(resource)}/${recordId}?${queryString(moduleCode, {})}`, {
    method: 'PUT', body: JSON.stringify(input)
  });
}

export function deleteNurseRecord(context: NurseWorkstationApiContext, moduleCode: string, resource: string, recordId: number, version: number) {
  return request<void>(context, `/records/${encodeURIComponent(resource)}/${recordId}?${queryString(moduleCode, {version})}`, {method: 'DELETE'});
}

export function transitionNurseRecord(context: NurseWorkstationApiContext, moduleCode: string, resource: string, recordId: number, action: string, version: number, fields: Record<string, unknown> = {}) {
  return request<NurseRecord>(context, `/records/${encodeURIComponent(resource)}/${recordId}/${encodeURIComponent(action)}?${queryString(moduleCode, {})}`, {
    method: 'PATCH', body: JSON.stringify({version, fields})
  });
}
