export type EquipmentApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type EquipmentDevice = {
  id: number;
  projectId: number;
  deviceTypeCode: string;
  deviceTypeName: string;
  deviceNumber: string;
  orderNumber: number;
  deviceState: 'AVAILABLE' | 'LOANED' | 'REPAIRING';
  version: number;
  activeLoan?: EquipmentLoanSummary;
  activeRepair?: EquipmentRepairSummary;
  creatorName?: string;
};

export type EquipmentLoanSummary = {
  id: number;
  borrowerName: string;
  borrowerPhone: string;
  lentAt: string;
  lenderName: string;
  version: number;
};

export type EquipmentRepairSummary = {
  id: number;
  sentAt: string;
  senderName: string;
  version: number;
};

export type EquipmentLoan = EquipmentLoanSummary & {
  projectId: number;
  deviceId: number;
  deviceTypeCode: string;
  deviceTypeName: string;
  deviceNumber: string;
  returnedAt: string;
  receiverName: string;
  loanState: 'BORROWED' | 'RETURNED';
  updatedAt?: string;
};

export type EquipmentRepair = EquipmentRepairSummary & {
  projectId: number;
  deviceId: number;
  deviceTypeCode: string;
  deviceTypeName: string;
  deviceNumber: string;
  completedAt: string;
  confirmerName: string;
  repairState: 'IN_PROGRESS' | 'COMPLETED';
  updatedAt?: string;
};

export type EquipmentPage<T> = {
  rows: T[];
  total: number;
  pageNum: number;
  pageSize: number;
};

export type EquipmentBorrower = {
  patientId: string;
  name: string;
  phoneNumber: string;
  visitCard: string;
};

export class EquipmentApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'EquipmentApiError';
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

function resourceUrl(context: EquipmentApiContext, path: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId) throw new EquipmentApiError('未配置项目 ID，无法请求设备数据', 400);
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

async function requestJson<T>(
  url: string,
  context: EquipmentApiContext,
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
    throw new EquipmentApiError(`设备接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new EquipmentApiError(
      payload.message || payload.msg || `设备接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function page<T>(data: EquipmentPage<T> | undefined, fallbackSize: number): EquipmentPage<T> {
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || 1),
    pageSize: Number(data?.pageSize || fallbackSize)
  };
}

export async function listDevices(context: EquipmentApiContext, query: {deviceTypeCode?: string; deviceState?: string}) {
  const data = await requestJson<EquipmentPage<EquipmentDevice>>(
    resourceUrl(context, '/equipment/devices'), context,
    {method: 'GET', query: {...query, pageNum: 1, pageSize: 500}}
  );
  return page(data, 500);
}

export async function createLoan(context: EquipmentApiContext, deviceId: number, input: {
  borrowerName: string; borrowerPhone: string; lentAt: string; lenderEmployeeNo: string; deviceVersion: number;
}) {
  return requestJson<EquipmentLoan>(resourceUrl(context, `/equipment/devices/${deviceId}/loans`), context, {method: 'POST', body: input});
}

export async function returnLoan(context: EquipmentApiContext, deviceId: number, loanId: number, input: {
  returnedAt: string; receiverEmployeeNo: string; version: number; deviceVersion: number;
}) {
  return requestJson<EquipmentLoan>(resourceUrl(context, `/equipment/devices/${deviceId}/loans/${loanId}/return`), context, {method: 'PATCH', body: input});
}

export async function createRepair(context: EquipmentApiContext, deviceId: number, input: {sentAt: string; deviceVersion: number}) {
  return requestJson<EquipmentRepair>(resourceUrl(context, `/equipment/devices/${deviceId}/repairs`), context, {method: 'POST', body: input});
}

export async function completeRepair(context: EquipmentApiContext, deviceId: number, repairId: number, input: {
  completedAt: string; version: number; deviceVersion: number;
}) {
  return requestJson<EquipmentRepair>(resourceUrl(context, `/equipment/devices/${deviceId}/repairs/${repairId}/complete`), context, {method: 'PATCH', body: input});
}

export async function listLoans(context: EquipmentApiContext, query: {
  startDate?: string; endDate?: string; loanState?: string; deviceTypeCode?: string; pageNum: number; pageSize: number;
}) {
  const data = await requestJson<EquipmentPage<EquipmentLoan>>(resourceUrl(context, '/equipment/loans'), context, {method: 'GET', query});
  return page(data, query.pageSize);
}

export async function listRepairs(context: EquipmentApiContext, query: {
  repairState?: string; deviceTypeCode?: string; pageNum: number; pageSize: number;
}) {
  const data = await requestJson<EquipmentPage<EquipmentRepair>>(resourceUrl(context, '/equipment/repairs'), context, {method: 'GET', query});
  return page(data, query.pageSize);
}

export async function lookupBorrower(context: EquipmentApiContext, visitCard: string) {
  return requestJson<EquipmentBorrower>(resourceUrl(context, '/equipment/borrower-lookup'), context, {method: 'GET', query: {visitCard}});
}
