export type DoctorWorkstationApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type DoctorPermissionSet = {
  query: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  export: boolean;
};

export type DoctorPatient = Record<string, unknown> & {
  patientId?: number;
  emgSeq?: number;
  vstCad?: string;
  cstNam?: string;
  cstSexCodName?: string;
  cstSexCod?: string;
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

export type DoctorRecord = {
  recordId: number;
  projectId: number;
  resource: 'orders' | 'charges';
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

export type DoctorRecordInput = {
  emgSeq?: number;
  patientId?: number;
  vstCad?: string;
  patientName?: string;
  occurredAt?: string;
  fields: Record<string, unknown>;
  version?: number;
};

export type DoctorListQuery = {
  condition?: string;
  emgSeq?: number;
  startDate?: string;
  endDate?: string;
  state?: string;
  pageNum: number;
  pageSize: number;
};

export type DoctorPage<T> = {
  rows: T[];
  total: number;
  pageNum: number;
  pageSize: number;
  permissions: DoctorPermissionSet;
};

export type DoctorDictionaryItem = {
  infocode?: string | number;
  info?: string;
  value?: string | number;
  label?: string;
};

export type DoctorOrderEntryOption = Record<string, unknown> & {
  value?: string | number;
  label?: string;
  code?: string | number;
  name?: string;
  timesPerDay?: number;
};

export type DoctorOrderEntryOptions = {
  orderTypes?: DoctorOrderEntryOption[];
  medicationSystems?: DoctorOrderEntryOption[];
  dosageUnits?: DoctorOrderEntryOption[];
  routes?: DoctorOrderEntryOption[];
  frequencies?: DoctorOrderEntryOption[];
  pickupFrequencies?: DoctorOrderEntryOption[];
  physicianInstructions?: DoctorOrderEntryOption[];
};

export type DoctorOrderEntryItem = Record<string, unknown> & {
  itemCode?: string;
  itemName?: string;
  name?: string;
  kind?: 'MEDICATION' | 'SERVICE' | 'TEXT';
  systemCode?: string;
  systemName?: string;
  spec?: string;
  specification?: string;
  dosageForm?: string;
  dosageUnit?: string;
  quantityUnit?: string;
  defaultDosage?: number;
  conversionRatio?: number;
  routeCode?: string;
  routeName?: string;
  defaultRouteCode?: string;
  defaultRouteName?: string;
  frequencyCode?: string;
  frequencyName?: string;
  defaultFrequencyCode?: string;
  defaultFrequencyName?: string;
  pickupFrequencyCode?: string;
  pickupFrequencyName?: string;
  price?: number;
  stock?: number;
  inventoryQuantity?: number;
  skinTestRequired?: boolean;
  warningFlag?: number;
  warning?: boolean;
};

export type DoctorOrderEntryItemPage = {
  rows: DoctorOrderEntryItem[];
  total: number;
  pageNum?: number;
  pageSize?: number;
};

type DoctorDictionaryPayload = {
  itemsByType?: Record<string, DoctorDictionaryItem[]>;
};

export class DoctorWorkstationApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function endpoint(context: DoctorWorkstationApiContext, path: string) {
  if (!context.projectId) throw new DoctorWorkstationApiError(400, 'PROJECT_REQUIRED', '缺少项目上下文');
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}/doctor-workstation${path}`;
}

function projectEndpoint(context: DoctorWorkstationApiContext, path: string) {
  if (!context.projectId) throw new DoctorWorkstationApiError(400, 'PROJECT_REQUIRED', '缺少项目上下文');
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

function headers(context: DoctorWorkstationApiContext, json = false) {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (json) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

async function request<T>(context: DoctorWorkstationApiContext, path: string, init: RequestInit = {}) {
  const response = await fetch(endpoint(context, path), {
    credentials: 'include', ...init, headers: {...headers(context, Boolean(init.body)), ...(init.headers || {})}
  });
  if (response.status === 204) return undefined as T;
  let payload: Record<string, unknown> = {};
  try { payload = await response.json(); } catch { payload = {}; }
  if (!response.ok) {
    throw new DoctorWorkstationApiError(
      response.status,
      String(payload.errorCode || payload.code || 'DOCTOR_WORKSTATION_ERROR'),
      String(payload.message || `请求失败（HTTP ${response.status}）`)
    );
  }
  return payload.data as T;
}

async function projectRequest<T>(context: DoctorWorkstationApiContext, path: string) {
  const response = await fetch(projectEndpoint(context, path), {
    credentials: 'include', headers: headers(context)
  });
  let payload: Record<string, unknown> = {};
  try { payload = await response.json(); } catch { payload = {}; }
  if (!response.ok) {
    throw new DoctorWorkstationApiError(
      response.status,
      String(payload.errorCode || payload.code || 'PROJECT_RESOURCE_ERROR'),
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

export function listDoctorPatients(context: DoctorWorkstationApiContext, moduleCode: string, query: DoctorListQuery) {
  return request<DoctorPage<DoctorPatient>>(context, `/patients?${queryString(moduleCode, query)}`);
}

export function listDoctorRecords(context: DoctorWorkstationApiContext, moduleCode: string, resource: string, query: DoctorListQuery) {
  return request<DoctorPage<DoctorRecord>>(context, `/${encodeURIComponent(resource)}?${queryString(moduleCode, query)}`);
}

export async function getDoctorDictionaries(context: DoctorWorkstationApiContext, typeCodes: readonly string[]) {
  const codes = [...new Set(typeCodes.map(code => code.trim()).filter(Boolean))];
  if (!codes.length) return {};
  const query = new URLSearchParams({typeCodes: codes.join(',')});
  const data = await projectRequest<DoctorDictionaryPayload>(context, `/dictionaries/items?${query}`);
  return data?.itemsByType || {};
}

export function createDoctorOrder(context: DoctorWorkstationApiContext, input: DoctorRecordInput) {
  return request<DoctorRecord>(context, `/orders?${queryString('DOCTOR_ORDER', {})}`, {
    method: 'POST', body: JSON.stringify(input)
  });
}

export function getDoctorOrderEntryOptions(context: DoctorWorkstationApiContext) {
  return request<DoctorOrderEntryOptions>(context, `/order-entry/options?${queryString('DOCTOR_ORDER', {})}`);
}

export function getDoctorOrderEntryPatient(context: DoctorWorkstationApiContext, emgSeq: number) {
  return request<DoctorPatient>(context, `/order-entry/patient?${queryString('DOCTOR_ORDER', {emgSeq})}`);
}

export function listDoctorOrderEntryItems(
  context: DoctorWorkstationApiContext,
  query: {kind: 'MEDICATION' | 'SERVICE' | 'TEXT'; condition?: string; systemCode?: string; pageNum?: number; pageSize?: number}
) {
  return request<DoctorOrderEntryItemPage>(context, `/order-entry/items?${queryString('DOCTOR_ORDER', query)}`);
}

export function listDoctorParentOrders(
  context: DoctorWorkstationApiContext,
  query: {emgSeq: number; condition?: string; pageNum?: number; pageSize?: number}
) {
  return request<DoctorOrderEntryItemPage>(context, `/order-entry/parent-orders?${queryString('DOCTOR_ORDER', query)}`);
}

export function updateDoctorOrder(context: DoctorWorkstationApiContext, recordId: number, input: DoctorRecordInput) {
  return request<DoctorRecord>(context, `/orders/${recordId}?${queryString('DOCTOR_ORDER', {})}`, {
    method: 'PUT', body: JSON.stringify(input)
  });
}

export function deleteDoctorOrder(context: DoctorWorkstationApiContext, recordId: number, version: number) {
  return request<void>(context, `/orders/${recordId}?${queryString('DOCTOR_ORDER', {version})}`, {method: 'DELETE'});
}

export function transitionDoctorRecord(
  context: DoctorWorkstationApiContext,
  moduleCode: string,
  resource: string,
  recordId: number,
  action: 'confirm' | 'stop' | 'revoke' | 'cancel',
  version: number,
  fields: Record<string, unknown>
) {
  return request<DoctorRecord>(
    context,
    `/${encodeURIComponent(resource)}/${recordId}/${action}?${queryString(moduleCode, {})}`,
    {method: 'PATCH', body: JSON.stringify({version, fields})}
  );
}
