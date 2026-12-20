export type MedicationApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type MedicationRecord = {
  medicationId: number;
  projectId: number;
  drugCode: string;
  drugName: string;
  genericName: string;
  pinyinCode: string;
  specification: string;
  dosageForm: string;
  unit: string;
  manufacturer: string;
  approvalNumber: string;
  category: string;
  status: string;
  remark: string;
};

export type MedicationInput = {
  drugCode: string;
  drugName: string;
  genericName: string;
  pinyinCode: string;
  specification: string;
  dosageForm: string;
  unit: string;
  manufacturer: string;
  approvalNumber: string;
  category: string;
  status: string;
  remark: string;
};

export class MedicationApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'MedicationApiError';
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

function adminUrl(context: MedicationApiContext, path: string) {
  if (!context.projectId.trim()) {
    throw new MedicationApiError('未配置项目 ID，无法请求药品目录', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/admin/${path}`;
}

function headers(context: MedicationApiContext, hasBody = false): HeadersInit {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (hasBody) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

async function requestJson<T>(
  context: MedicationApiContext,
  path: string,
  options: {method?: string; query?: Record<string, string | number | undefined>; body?: unknown} = {}
): Promise<T> {
  const search = new URLSearchParams();
  Object.entries(options.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const query = search.toString();
  const response = await fetch(`${adminUrl(context, path)}${query ? `?${query}` : ''}`, {
    method: options.method || 'GET',
    credentials: 'include',
    headers: headers(context, options.body !== undefined),
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  if (response.status === 204) return undefined as T;
  let payload: ApiEnvelope<T>;
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new MedicationApiError(`药品接口返回了无法识别的响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new MedicationApiError(
      payload.message || payload.msg || `药品接口请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

function text(value: unknown) {
  return value === null || value === undefined ? '' : String(value);
}

function numberValue(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizeMedication(row: Record<string, unknown>): MedicationRecord {
  return {
    medicationId: numberValue(row.medication_id ?? row.medicationId),
    projectId: numberValue(row.project_id ?? row.projectId),
    drugCode: text(row.drug_code ?? row.drugCode),
    drugName: text(row.drug_name ?? row.drugName),
    genericName: text(row.generic_name ?? row.genericName),
    pinyinCode: text(row.pinyin_code ?? row.pinyinCode),
    specification: text(row.specification),
    dosageForm: text(row.dosage_form ?? row.dosageForm),
    unit: text(row.unit),
    manufacturer: text(row.manufacturer),
    approvalNumber: text(row.approval_number ?? row.approvalNumber),
    category: text(row.category),
    status: text(row.status || '0'),
    remark: text(row.remark)
  };
}

function mutationBody(context: MedicationApiContext, input: MedicationInput) {
  return {
    projectId: Number(context.projectId),
    drugCode: input.drugCode,
    drugName: input.drugName,
    genericName: input.genericName,
    pinyinCode: input.pinyinCode,
    specification: input.specification,
    dosageForm: input.dosageForm,
    unit: input.unit,
    manufacturer: input.manufacturer,
    approvalNumber: input.approvalNumber,
    category: input.category,
    status: input.status,
    remark: input.remark
  };
}

/** GET /api/v1/admin/medications?projectId= */
export async function listMedications(context: MedicationApiContext) {
  const data = await requestJson<unknown>(context, 'medications', {
    query: {projectId: context.projectId}
  });
  const rows = Array.isArray(data) ? data : [];
  return rows
    .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === 'object'))
    .map(normalizeMedication)
    .filter(row => String(row.projectId) === String(context.projectId) || row.projectId === 0);
}

/** POST /api/v1/admin/medications */
export async function createMedication(context: MedicationApiContext, input: MedicationInput) {
  return requestJson<unknown>(context, 'medications', {
    method: 'POST',
    query: {projectId: context.projectId},
    body: mutationBody(context, input)
  });
}

/** PUT /api/v1/admin/medications/{id} */
export async function updateMedication(context: MedicationApiContext, medicationId: number, input: MedicationInput) {
  return requestJson<unknown>(context, `medications/${medicationId}`, {
    method: 'PUT',
    query: {projectId: context.projectId},
    body: mutationBody(context, input)
  });
}

/** DELETE /api/v1/admin/medications/{id} */
export async function deleteMedication(context: MedicationApiContext, medicationId: number) {
  await requestJson<unknown>(context, `medications/${medicationId}`, {
    method: 'DELETE',
    query: {projectId: context.projectId}
  });
}
