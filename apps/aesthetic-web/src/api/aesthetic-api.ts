import type {CellValue, Worksheet} from 'exceljs';

export type AestheticApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type AestheticPermissions = {
  query: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  export: boolean;
  import: boolean;
  approve: boolean;
};

export type Money = string;

export type PageResult<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  permissions: AestheticPermissions;
};

type WirePageResult<T> = Partial<PageResult<T>> & {
  rows?: T[];
  pageNum?: number;
};

export type PageQuery = Record<string, unknown> & {page: number; pageSize: number};

export type AestheticCapability = {key: string; name: string; status: string};
export type AestheticBootstrap = {projectId: number; service: string; modules: AestheticCapability[]};
export type DashboardMetric = {key: string; label: string; value: string | number; unit?: string; trend?: string};
export type DashboardQueue = {key: string; label: string; count: number; dueCount?: number; route?: string};
export type DashboardSnapshot = {
  businessDate: string;
  metrics: DashboardMetric[];
  queues: DashboardQueue[];
  alerts: Array<{id: string | number; title: string; description?: string; level: string; occurredAt?: string}>;
  permissions: AestheticPermissions;
};

type DashboardWire = {
  activeCustomers?: number;
  todayAppointments?: number;
  pendingFollowups?: number;
  pendingImports?: number;
  todayGross?: Money;
  todayRefund?: Money;
  todayNet?: Money;
};

export type AestheticCustomer = {
  customerId: number;
  customerNo: string;
  fullName: string;
  mobile: string;
  gender: string;
  birthDate?: string;
  source: string;
  status: string;
  version: number;
};

export type CustomerInput = {
  customerNo: string;
  fullName: string;
  mobile: string;
  gender: string;
  birthDate?: string;
  source: string;
  allergyNotes?: string;
  status: string;
};

export type AestheticAppointment = {
  appointmentId: number;
  appointmentNo: string;
  customerId: number;
  serviceStoreId: number;
  consultantUserId?: number;
  departmentId?: number;
  customerName?: string;
  mobile?: string;
  appointmentType?: string;
  projectName?: string;
  scheduledStart: string;
  scheduledEnd: string;
  providerName?: string;
  departmentName?: string;
  status: string;
  notes?: string;
};

export type AppointmentInput = {
  appointmentNo: string;
  customerId: number;
  serviceStoreId: number;
  appointmentType: string;
  scheduledStart: string;
  scheduledEnd: string;
  consultantUserId?: number;
  departmentId?: number;
  notes?: string;
  resourceIds: number[];
};

export type ConsultationPlan = {
  consultationId: number;
  consultationNo: string;
  customerId: number;
  appointmentId?: number;
  consultantUserId: number;
  needsSummary?: string;
  contraindications?: string;
  recommendation?: string;
  status: string;
  version: number;
};

export type ConsultationInput = {
  consultationNo: string;
  customerId: number;
  appointmentId?: number;
  consultantUserId: number;
  needsSummary: string;
  contraindications?: string;
  recommendation?: string;
};

export type CashierOrder = {
  orderId: number;
  latestPaymentId?: number;
  orderNo: string;
  customerId: number;
  customerName?: string;
  itemSummary?: string;
  total: Money;
  paid: Money;
  refunded: Money;
  paymentMethod?: string;
  status: string;
  createdAt?: string;
  version: number;
};

export type TreatmentTask = {
  treatmentRecordId: number;
  treatmentNo: string;
  customerId: number;
  catalogItemId: number;
  procedureName?: string;
  scheduledAt?: string;
  roomName?: string;
  providerName?: string;
  status: string;
  version: number;
};

export type FollowupTask = {
  followUpId: number;
  customerId: number;
  treatmentRecordId?: number;
  scheduledAt: string;
  channel: string;
  assigneeUserId?: number;
  notes?: string;
  status: string;
  outcome?: string;
  version: number;
};

export type DailyCloseSummary = {
  dailyClosureId: number;
  businessDate: string;
  orderCount: number;
  paymentCount: number;
  gross: Money;
  refund: Money;
  net: Money;
  status: string;
  version: number;
  closedAt?: string;
  closedBy?: number;
};

export type DailyCloseReopenRequest = {
  reopenRequestId: number;
  dailyClosureId: number;
  businessDate?: string;
  reason: string;
  status: string;
  requestedBy: number;
  requestedAt: string;
  approvedBy?: number;
  approvedAt?: string;
  approvalReason?: string;
  version: number;
};

export type BusinessReport = {
  projectId: number;
  from: string;
  to: string;
  customerCount: number;
  appointmentCount: number;
  orderCount: number;
  gross: Money;
  refund: Money;
  net: Money;
};

export type ImportJob = {
  importJobId: number;
  importType: string;
  fileName: string;
  totalRows: number;
  succeededRows: number;
  failedRows: number;
  status: string;
  errorFileUrl?: string;
  createdAt?: string;
  createdBy?: string;
  version: number;
};

export type ImportPreview = ImportJob & {
  validationErrors?: Array<{row: number; field?: string; message: string}>;
};

export type ImportRowInput = {
  rowNumber: number;
  data: Record<string, unknown>;
};

export const AESTHETIC_IMPORT_SHEETS = {
  CUSTOMERS: '客户',
  CATALOG: '服务项目',
  PACKAGES: '套餐',
  ENTITLEMENTS: '余额权益',
  APPOINTMENTS: '未来预约',
  TRANSACTIONS: '历史订单流水',
  TREATMENTS: '治疗记录',
  FOLLOWUPS: '待办随访'
} as const;

export type AestheticImportType = keyof typeof AESTHETIC_IMPORT_SHEETS;

export class AestheticImportFileError extends Error {
  constructor(message: string, readonly errorCode: 'INVALID_FILE_TYPE' | 'MISSING_WORKSHEET' | 'INVALID_HEADER' | 'EMPTY_IMPORT_DATA' | 'INVALID_CELL' | 'INVALID_CSV') {
    super(message);
    this.name = 'AestheticImportFileError';
  }
}

export type CatalogItem = {
  resourceId: number;
  resourceType: string;
  code: string;
  name: string;
  category?: string;
  price?: Money;
  unit?: string;
  durationMinutes?: number;
  externalUserId?: number;
  departmentId?: number;
  aestheticStoreId?: number;
  status: string;
  version: number;
  updatedAt?: string;
};

export type CatalogInput = Omit<CatalogItem, 'resourceId' | 'updatedAt'> & {resourceId?: number};

type CatalogItemWire = {
  catalogItemId: number;
  itemCode: string;
  name: string;
  category?: string;
  price: Money;
  durationMinutes?: number;
  status: string;
  version: number;
};

type PackageWire = {
  packageId: number;
  packageCode: string;
  name: string;
  price: Money;
  status: string;
  version: number;
};

type ResourceWire = {
  resourceId: number;
  resourceCode: string;
  type: string;
  name: string;
  slotMinutes: number;
  externalUserId?: number;
  departmentId?: number;
  aestheticStoreId?: number;
  status: string;
  version: number;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
  error?: {code?: string; message?: string};
};

type RequestOptions = {
  method?: string;
  query?: Record<string, unknown>;
  body?: unknown;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  signal?: AbortSignal;
};

const EMPTY_PERMISSIONS: AestheticPermissions = {
  query: false,
  create: false,
  update: false,
  delete: false,
  export: false,
  import: false,
  approve: false
};

export class AestheticApiError extends Error {
  constructor(message: string, readonly status: number, readonly errorCode = '') {
    super(message);
    this.name = 'AestheticApiError';
  }
}

const MONEY_PATTERN = /^-?(?:0|[1-9]\d*)\.\d{2}$/;

export function isMoney(value: unknown): value is Money {
  return typeof value === 'string' && MONEY_PATTERN.test(value);
}

export function formatMoney(value: Money | null | undefined) {
  return isMoney(value) ? `¥${value}` : '—';
}

export function moneyMinorUnits(value: Money | null | undefined) {
  if (!isMoney(value)) return 0;
  const negative = value.startsWith('-');
  const [major, fraction] = value.replace('-', '').split('.');
  const minor = Number(major) * 100 + Number(fraction);
  return negative ? -minor : minor;
}

export function moneyFromMinorUnits(value: number): Money {
  const sign = value < 0 ? '-' : '';
  const absolute = Math.abs(Math.trunc(value));
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}

export function normalizeMoneyInput(value: string): Money | null {
  const normalized = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [major, fraction = ''] = normalized.split('.');
  return `${Number(major)}.${fraction.padEnd(2, '0')}`;
}

export function createIdempotencyKey(scope: string) {
  const randomPart = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${scope}-${randomPart}`;
}

export function projectAestheticUrl(context: AestheticApiContext, path: string) {
  const projectId = context.projectId.trim();
  if (!projectId) {
    throw new AestheticApiError('缺少项目上下文，无法访问医美业务数据', 400, 'PROJECT_REQUIRED');
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(projectId)}/aesthetic${normalizedPath}`;
}

function addQuery(target: URL, query: Record<string, unknown> | undefined) {
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') {
      target.searchParams.set(key, String(value));
    }
  });
}

async function decodeResponse<T>(response: Response): Promise<T> {
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new AestheticApiError(`医美服务返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new AestheticApiError(
      payload.error?.message || payload.message || payload.msg || `医美服务请求失败（HTTP ${response.status}）`,
      response.status,
      payload.error?.code || payload.errorCode || ''
    );
  }
  return (payload.data === undefined ? payload : payload.data) as T;
}

export async function requestAesthetic<T>(
  context: AestheticApiContext,
  path: string,
  options: RequestOptions = {}
) {
  const target = new URL(projectAestheticUrl(context, path), window.location.origin);
  addQuery(target, options.query);
  const headers: Record<string, string> = {Accept: 'application/json', ...options.headers};
  if (context.accessToken) {
    headers.Authorization = `Bearer ${context.accessToken}`;
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  const multipart = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.body !== undefined && !multipart) {
    headers['Content-Type'] = 'application/json';
  }
  const requestBody: BodyInit | undefined = options.body === undefined
    ? undefined
    : multipart
      ? options.body as FormData
      : JSON.stringify(options.body);
  const response = await fetch(target, {
    method: options.method || 'GET',
    credentials: 'include',
    headers,
    body: requestBody,
    signal: options.signal
  });
  return decodeResponse<T>(response);
}

function normalizePermissions(value?: Partial<AestheticPermissions>): AestheticPermissions {
  return {...EMPTY_PERMISSIONS, ...value};
}

function normalizePage<T>(data: WirePageResult<T> | undefined, page: number, pageSize: number): PageResult<T> {
  return {
    items: Array.isArray(data?.items) ? data.items : Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    page: Number(data?.page || data?.pageNum || page),
    pageSize: Number(data?.pageSize || pageSize),
    permissions: normalizePermissions(data?.permissions)
  };
}

export function fetchAestheticBootstrap(context: AestheticApiContext) {
  return requestAesthetic<AestheticBootstrap>(context, '/bootstrap');
}

export function fetchDashboard(context: AestheticApiContext, businessDate: string) {
  return requestAesthetic<DashboardWire>(context, '/dashboard').then((data): DashboardSnapshot => ({
    businessDate,
    metrics: [
      {key: 'activeCustomers', label: '有效客户', value: Number(data.activeCustomers || 0), unit: '人'},
      {key: 'todayAppointments', label: '今日预约', value: Number(data.todayAppointments || 0), unit: '项'},
      {key: 'todayGross', label: '今日收款', value: formatMoney(data.todayGross)},
      {key: 'todayNet', label: '今日净收', value: formatMoney(data.todayNet)}
    ],
    queues: [
      {key: 'pendingFollowups', label: '待随访', count: Number(data.pendingFollowups || 0), route: '/aesthetic/follow-ups'},
      {key: 'pendingImports', label: '待处理导入', count: Number(data.pendingImports || 0), route: '/aesthetic/imports'}
    ],
    alerts: moneyMinorUnits(data.todayRefund) > 0
      ? [{id: 'todayRefund', title: `今日退款 ${formatMoney(data.todayRefund)}`, level: 'info'}]
      : [],
    permissions: {...EMPTY_PERMISSIONS, query: true}
  }));
}

export async function listCustomers(context: AestheticApiContext, query: PageQuery) {
  const data = await requestAesthetic<WirePageResult<AestheticCustomer>>(context, '/customers', {query});
  return normalizePage(data, query.page, query.pageSize);
}

export async function listAllCustomers(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  const pageSize = 100;
  let page = 1;
  let result = await listCustomers(context, {...query, page, pageSize});
  const items = [...result.items];
  while (items.length < result.total && result.items.length > 0) {
    page += 1;
    result = await listCustomers(context, {...query, page, pageSize});
    items.push(...result.items);
  }
  return {...result, items, page: 1, pageSize};
}

export function createCustomer(context: AestheticApiContext, input: CustomerInput) {
  return requestAesthetic<AestheticCustomer>(context, '/customers', {method: 'POST', body: input});
}

export async function listAppointments(context: AestheticApiContext, query: PageQuery) {
  const data = await requestAesthetic<WirePageResult<AestheticAppointment>>(context, '/appointments', {query});
  return normalizePage(data, query.page, query.pageSize);
}

export async function listAllAppointments(context: AestheticApiContext, query: Record<string, unknown>) {
  const pageSize = 100;
  let page = 1;
  let result = await listAppointments(context, {...query, page, pageSize});
  const items = [...result.items];
  while (items.length < result.total && result.items.length > 0) {
    page += 1;
    result = await listAppointments(context, {...query, page, pageSize});
    items.push(...result.items);
  }
  return {...result, items, page: 1, pageSize};
}

export function createAppointment(context: AestheticApiContext, input: AppointmentInput) {
  return requestAesthetic<AestheticAppointment>(context, '/appointments', {method: 'POST', body: input});
}

export async function listConsultations(context: AestheticApiContext, query: PageQuery) {
  const data = await requestAesthetic<WirePageResult<ConsultationPlan>>(context, '/consultations', {query});
  return normalizePage(data, query.page, query.pageSize);
}

export async function listAllConsultations(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  const pageSize = 100;
  let page = 1;
  let result = await listConsultations(context, {...query, page, pageSize});
  const items = [...result.items];
  while (items.length < result.total && result.items.length > 0) {
    page += 1;
    result = await listConsultations(context, {...query, page, pageSize});
    items.push(...result.items);
  }
  return {...result, items, page: 1, pageSize};
}

export async function listEligibleConsultationAppointments(context: AestheticApiContext) {
  const [arrived, inService, consultations] = await Promise.all([
    listAllAppointments(context, {status: 'ARRIVED'}),
    listAllAppointments(context, {status: 'IN_SERVICE'}),
    listAllConsultations(context)
  ]);
  const linkedAppointmentIds = new Set(
    consultations.items.map(item => item.appointmentId).filter((id): id is number => Number(id) > 0)
  );
  return [...arrived.items, ...inService.items]
    .filter(item => Number(item.consultantUserId) > 0 && Number(item.departmentId) > 0 && !linkedAppointmentIds.has(item.appointmentId))
    .sort((left, right) => Date.parse(left.scheduledStart) - Date.parse(right.scheduledStart));
}

export function saveConsultation(context: AestheticApiContext, input: ConsultationInput) {
  return requestAesthetic<ConsultationPlan>(context, '/consultations', {method: 'POST', body: input});
}

export function completeConsultation(context: AestheticApiContext, consultationId: number, version: number) {
  return requestAesthetic<ConsultationPlan>(context, `/consultations/${consultationId}/transitions`, {
    method: 'POST',
    headers: {'If-Match': `"${version}"`},
    body: {status: 'COMPLETED'}
  });
}

export async function listCashierOrders(context: AestheticApiContext, query: PageQuery) {
  const data = await requestAesthetic<WirePageResult<CashierOrder>>(context, '/orders', {query});
  return normalizePage(data, query.page, query.pageSize);
}

export function settleCashierOrder(context: AestheticApiContext, orderId: number, body: Record<string, unknown>, idempotencyKey = createIdempotencyKey('payment')) {
  return requestAesthetic<{paymentId: number; orderId: number; amount: Money; refunded: Money; status: string; version: number}>(context, `/orders/${orderId}/payments/offline`, {method: 'POST', body, idempotencyKey});
}

export function refundCashierOrder(context: AestheticApiContext, paymentId: number, body: Record<string, unknown>, idempotencyKey = createIdempotencyKey('refund')) {
  return requestAesthetic<{refundId: number; paymentId: number; orderId: number; amount: Money; status: string; version: number}>(context, `/payments/${paymentId}/refunds`, {method: 'POST', body, idempotencyKey});
}

export async function listTreatments(context: AestheticApiContext, query: PageQuery) {
  const data = await requestAesthetic<WirePageResult<TreatmentTask>>(context, '/treatments', {query});
  return normalizePage(data, query.page, query.pageSize);
}

export function saveTreatmentSignature(context: AestheticApiContext, treatmentRecordId: number, body: Record<string, unknown>, version: number) {
  return requestAesthetic<TreatmentTask>(context, `/treatments/${treatmentRecordId}/signatures`, {
    method: 'POST',
    headers: {'If-Match': `"${version}"`},
    body
  });
}

export async function listFollowups(context: AestheticApiContext, query: PageQuery) {
  const data = await requestAesthetic<WirePageResult<FollowupTask>>(context, '/followups', {query});
  return normalizePage(data, query.page, query.pageSize);
}

export function saveFollowupResult(context: AestheticApiContext, followUpId: number, body: Record<string, unknown>) {
  const version = Number(body.version || 0);
  return requestAesthetic<FollowupTask>(context, `/followups/${followUpId}/transitions`, {
    method: 'POST',
    headers: version > 0 ? {'If-Match': `"${version}"`} : undefined,
    body
  });
}

export function fetchDailyClose(context: AestheticApiContext, businessDate: string) {
  return requestAesthetic<DailyCloseSummary | null>(context, `/daily-closes/${encodeURIComponent(businessDate)}`, {
    query: {allowMissing: true}
  });
}

export function closeBusinessDay(context: AestheticApiContext, businessDate: string) {
  return requestAesthetic<DailyCloseSummary>(context, '/daily-closes', {method: 'POST', body: {businessDate}});
}

export function requestDailyCloseReopen(context: AestheticApiContext, dailyClosureId: number, reason: string) {
  return requestAesthetic<DailyCloseReopenRequest>(context, `/daily-closes/${dailyClosureId}/reopen-requests`, {
    method: 'POST',
    body: {reason}
  });
}

export function approveDailyCloseReopen(context: AestheticApiContext, reopenRequestId: number, version: number, reason: string) {
  return requestAesthetic<DailyCloseReopenRequest>(context, `/daily-closes/reopen-requests/${reopenRequestId}/approve`, {
    method: 'POST',
    headers: {'If-Match': `"${version}"`},
    body: {reason}
  });
}

export async function listDailyCloseReopenRequests(context: AestheticApiContext, query: PageQuery) {
  const data = await requestAesthetic<WirePageResult<DailyCloseReopenRequest>>(context, '/daily-close-reopen-requests', {query});
  return normalizePage(data, query.page, query.pageSize);
}

export async function listAllDailyCloseReopenRequests(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  const pageSize = 100;
  let page = 1;
  const first = await listDailyCloseReopenRequests(context, {...query, page, pageSize});
  let current = first;
  const items = [...first.items];
  while (items.length < first.total && current.items.length > 0) {
    page += 1;
    current = await listDailyCloseReopenRequests(context, {...query, page, pageSize});
    items.push(...current.items);
  }
  return {...first, items, page: 1, pageSize};
}

export function fetchBusinessReport(context: AestheticApiContext, query: {from: string; to: string}) {
  return requestAesthetic<BusinessReport>(context, '/reports/summary', {query});
}

export async function listImportJobs(context: AestheticApiContext, query: {page: number; pageSize: number}) {
  const data = await requestAesthetic<WirePageResult<ImportJob>>(context, '/imports', {query});
  return normalizePage(data, query.page, query.pageSize);
}

type PlatformFileIntent = {
  file: {fileId: number};
  uploadToken: string;
  uploadUrl: string;
  completeUrl: string;
};

function authHeaders(context: AestheticApiContext, accept = 'application/json') {
  const headers: Record<string, string> = {Accept: accept};
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  return headers;
}

async function sha256File(file: File) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function formatExcelDate(value: Date, numFmt = '') {
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, '0');
  const day = String(value.getUTCDate()).padStart(2, '0');
  const date = `${year}-${month}-${day}`;
  const hasTime = /(?:h|s)/i.test(numFmt.replace(/\[[^\]]*]/g, '').replace(/"[^"]*"/g, ''))
    || value.getUTCHours() !== 0
    || value.getUTCMinutes() !== 0
    || value.getUTCSeconds() !== 0;
  if (!hasTime) return date;
  const hours = String(value.getUTCHours()).padStart(2, '0');
  const minutes = String(value.getUTCMinutes()).padStart(2, '0');
  const seconds = String(value.getUTCSeconds()).padStart(2, '0');
  return `${date} ${hours}:${minutes}:${seconds}`;
}

function excelCellValue(value: CellValue, numFmt: string, rowNumber: number, header: string): unknown {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return formatExcelDate(value, numFmt);
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if ('richText' in value) return value.richText.map(part => part.text).join('').trim();
  if ('hyperlink' in value) return value.text.trim();
  if ('formula' in value || 'sharedFormula' in value) {
    return excelCellValue(value.result, numFmt, rowNumber, header);
  }
  if ('error' in value) {
    throw new AestheticImportFileError(`第 ${rowNumber} 行字段 ${header} 包含 Excel 错误 ${value.error}`, 'INVALID_CELL');
  }
  throw new AestheticImportFileError(`第 ${rowNumber} 行字段 ${header} 无法解析`, 'INVALID_CELL');
}

function validateHeaders(values: unknown[]) {
  const headers = values.map(value => String(value ?? '').replace(/^\uFEFF/, '').trim());
  if (!headers.length || headers.every(header => !header)) {
    throw new AestheticImportFileError('导入文件首行缺少 snake_case 表头', 'INVALID_HEADER');
  }
  let lastHeader = headers.length - 1;
  while (lastHeader >= 0 && !headers[lastHeader]) lastHeader -= 1;
  const normalized = headers.slice(0, lastHeader + 1);
  const invalid = normalized.find(header => !/^[a-z][a-z0-9_]*$/.test(header));
  if (invalid !== undefined) {
    throw new AestheticImportFileError(`表头“${invalid || '(空白)'}”不是有效的 snake_case 字段名`, 'INVALID_HEADER');
  }
  if (new Set(normalized).size !== normalized.length) {
    throw new AestheticImportFileError('导入文件包含重复表头', 'INVALID_HEADER');
  }
  return normalized;
}

function rowsFromWorksheet(worksheet: Worksheet) {
  const headerRow = worksheet.getRow(1);
  const headers = validateHeaders(Array.from({length: headerRow.cellCount}, (_, index) => headerRow.getCell(index + 1).value));
  const rows: ImportRowInput[] = [];
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber);
    const values = headers.map((header, index) => excelCellValue(row.getCell(index + 1).value, row.getCell(index + 1).numFmt, rowNumber, header));
    if (values.every(value => value === null || value === '')) continue;
    rows.push({rowNumber, data: Object.fromEntries(headers.map((header, index) => [header, values[index]]))});
  }
  return rows;
}

async function rowsFromCsv(text: string) {
  const {default: Papa} = await import('papaparse');
  const parsed = Papa.parse<string[]>(text, {skipEmptyLines: 'greedy'});
  if (parsed.errors.length) {
    const first = parsed.errors[0];
    throw new AestheticImportFileError(`CSV 第 ${(first?.row ?? 0) + 1} 行解析失败：${first?.message || '格式错误'}`, 'INVALID_CSV');
  }
  const matrix = parsed.data;
  const headers = validateHeaders(matrix[0] || []);
  return matrix.slice(1).flatMap((values, index): ImportRowInput[] => {
    const normalized = headers.map((_, column) => String(values[column] ?? '').trim());
    if (normalized.every(value => !value)) return [];
    return [{rowNumber: index + 2, data: Object.fromEntries(headers.map((header, column) => [header, normalized[column]]))}];
  });
}

export async function parseAestheticImportFile(file: File, importType: AestheticImportType): Promise<ImportRowInput[]> {
  const sheetName = AESTHETIC_IMPORT_SHEETS[importType];
  if (!sheetName) {
    throw new AestheticImportFileError(`不支持的导入类型：${importType}`, 'INVALID_FILE_TYPE');
  }
  const extension = file.name.toLowerCase().split('.').pop();
  let rows: ImportRowInput[];
  if (extension === 'csv') {
    rows = await rowsFromCsv(await file.text());
  } else if (extension === 'xlsx') {
    const {default: ExcelJS} = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await file.arrayBuffer() as unknown as Parameters<typeof workbook.xlsx.load>[0]);
    const worksheet = workbook.getWorksheet(sheetName);
    if (!worksheet) {
      throw new AestheticImportFileError(`工作簿缺少“${sheetName}”工作表，请使用对应迁移模板`, 'MISSING_WORKSHEET');
    }
    rows = rowsFromWorksheet(worksheet);
  } else {
    throw new AestheticImportFileError('仅支持 .xlsx 或 .csv 文件；请先将旧版 .xls 另存为 .xlsx', 'INVALID_FILE_TYPE');
  }
  if (!rows.length) {
    throw new AestheticImportFileError(`“${sheetName}”没有可预检的数据行`, 'EMPTY_IMPORT_DATA');
  }
  return rows;
}

export async function uploadPlatformImportFile(context: AestheticApiContext, file: File) {
  const checksum = await sha256File(file);
  const base = `${context.apiBaseUrl.replace(/\/$/, '')}/v1/projects/${encodeURIComponent(context.projectId)}`;
  const intentResponse = await fetch(`${base}/files/upload-intents`, {
    method: 'POST',
    credentials: 'include',
    headers: {...authHeaders(context), 'Content-Type': 'application/json'},
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      sha256: checksum,
      purpose: 'IMPORT_AESTHETIC',
      businessType: 'AESTHETIC_IMPORT'
    })
  });
  const intent = await decodeResponse<PlatformFileIntent>(intentResponse);
  const uploadResponse = await fetch(intent.uploadUrl, {
    method: 'PUT',
    credentials: 'include',
    headers: {...authHeaders(context), 'Content-Type': file.type || 'application/octet-stream', 'X-Upload-Token': intent.uploadToken},
    body: file
  });
  await decodeResponse(uploadResponse);
  const completeResponse = await fetch(intent.completeUrl, {
    method: 'POST',
    credentials: 'include',
    headers: {...authHeaders(context), 'Content-Type': 'application/json', 'X-Upload-Token': intent.uploadToken},
    body: JSON.stringify({sha256: checksum})
  });
  await decodeResponse(completeResponse);
  return {fileId: intent.file.fileId, fileName: file.name, sha256: checksum};
}

export function previewImport(context: AestheticApiContext, input: {importType: AestheticImportType; fileId: number; fileName: string; sha256: string; rows: ImportRowInput[]}) {
  if (!input.rows.length) {
    throw new AestheticImportFileError('预检请求必须包含至少一行数据', 'EMPTY_IMPORT_DATA');
  }
  return requestAesthetic<ImportPreview>(context, '/imports/preview', {method: 'POST', body: input});
}

export function commitImport(context: AestheticApiContext, importId: number, version: number, idempotencyKey = createIdempotencyKey('import')) {
  return requestAesthetic<ImportJob>(context, `/imports/${importId}/commit`, {
    method: 'POST',
    headers: {'If-Match': `"${version}"`},
    idempotencyKey
  });
}

export async function downloadImportErrors(context: AestheticApiContext, importId: number) {
  const target = new URL(projectAestheticUrl(context, `/imports/${importId}/errors`), window.location.origin);
  target.searchParams.set('format', 'csv');
  const response = await fetch(target, {credentials: 'include', headers: authHeaders(context, 'text/csv,application/json')});
  if (!response.ok) await decodeResponse(response);
  return response.blob();
}

function catalogResourcePath(resourceType: string) {
  if (resourceType === 'PACKAGE') return '/packages';
  if (resourceType === 'RESOURCE' || resourceType === 'STAFF' || resourceType === 'ROOM' || resourceType === 'EQUIPMENT') return '/resources';
  return '/catalog';
}

export async function listCatalogItems(context: AestheticApiContext, query: {resourceType: string; keyword?: string; page: number; pageSize: number}) {
  const path = catalogResourcePath(query.resourceType);
  const data = await requestAesthetic<WirePageResult<CatalogItemWire | PackageWire | ResourceWire>>(context, path, {
    query: {q: query.keyword, page: query.page, pageSize: query.pageSize}
  });
  const normalized = normalizePage(data, query.page, query.pageSize);
  return {
    ...normalized,
    items: normalized.items.map((item): CatalogItem => {
        if ('catalogItemId' in item) {
          return {resourceId: item.catalogItemId, resourceType: 'TREATMENT_ITEM', code: item.itemCode, name: item.name, category: item.category, price: item.price, durationMinutes: item.durationMinutes, status: item.status, version: item.version};
        }
        if ('packageId' in item) {
          return {resourceId: item.packageId, resourceType: 'PACKAGE', code: item.packageCode, name: item.name, price: item.price, status: item.status, version: item.version};
        }
        return {resourceId: item.resourceId, resourceType: item.type, code: item.resourceCode, name: item.name, durationMinutes: item.slotMinutes, externalUserId: item.externalUserId, departmentId: item.departmentId, aestheticStoreId: item.aestheticStoreId, status: item.status, version: item.version};
      })
  };
}

export function saveCatalogItem(context: AestheticApiContext, input: CatalogInput) {
  const basePath = catalogResourcePath(input.resourceType);
  if (basePath === '/packages') {
    throw new AestheticApiError('套餐创建需要配置套餐明细，当前页面仅支持查看', 400, 'PACKAGE_ITEMS_REQUIRED');
  }
  const body = basePath === '/catalog'
    ? {itemCode: input.code, name: input.name, category: input.category || '', price: input.price, durationMinutes: input.durationMinutes, status: input.status}
    : {resourceCode: input.code, type: input.resourceType, name: input.name, slotMinutes: input.durationMinutes, externalUserId: input.externalUserId, departmentId: input.departmentId, aestheticStoreId: input.aestheticStoreId, status: input.status};
  return requestAesthetic<CatalogItemWire | ResourceWire>(context, basePath === '/catalog' ? '/catalog/items' : '/resources', {method: 'POST', body});
}
