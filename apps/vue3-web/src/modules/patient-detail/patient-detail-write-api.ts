import {
  PatientDetailApiError,
  type PatientDetailApiContext,
  type PatientDetailRow
} from './patient-detail-api';

export type PatientHealthEducationInput = {
  eduDat: string;
  eduCont: string;
  eduItem: string;
  eduObj: string;
  eduTime: string;
  eduMethod: string;
  eduRes: string;
  eduOther: string;
};

export type PatientConsultationInput = {
  cstDat: string;
  hzfs: string;
  hzTopic: string;
  cstDepCod: string;
  cstDepName: string;
  cstTzDat: string;
  cstComm: string;
  jbzdDes: string;
};

export type PatientOutcomeCreateInput = {
  version: number;
  sqlDat: string;
  cstDspCod: string;
  ksdm: string;
  cstHzqxCod: string;
  emgDepCod: string;
  bedId: number;
  bedVersion: number;
  sqlInpatientNum: string;
  binganhao: string;
  sqlDes: string;
  zyCode: string;
  abnId: string;
  sqlRemark: string;
  remark: string;
  jbzdDes: string;
  ryzdXy: string;
  sqlNurNbr: string;
  receiveNur: string;
  doctorQm: string;
  czqkFlag: number;
  czqkInfo: string;
  cstRosc: string;
  qgcg: string;
};

export type PatientOutcomeBed = {
  bedid?: string | number;
  bedId?: string | number;
  bedNum?: string;
  type?: string | number;
  version?: number;
  emgSeq?: string | number;
};

export type PatientHealthEducationCatalogNode = {
  id: string;
  label: string;
  content: string;
  disabled?: boolean;
  children?: PatientHealthEducationCatalogNode[];
};

export type PatientHealthEducationOption = {
  infocode?: string;
  info?: string;
};

export type PatientHealthEducationCatalog = {
  tree: PatientHealthEducationCatalogNode[];
  options: Record<string, PatientHealthEducationOption[]>;
};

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

function requireVersion(version: number) {
  if (!Number.isInteger(version) || version <= 0) {
    throw new PatientDetailApiError('缺少有效 version，无法提交患者写操作', 400, 'VERSION_REQUIRED');
  }
  return version;
}

function projectUrl(context: PatientDetailApiContext, path: string) {
  if (!context.projectId.trim()) {
    throw new PatientDetailApiError('未配置项目 ID，无法请求患者详情', 400, 'PROJECT_REQUIRED');
  }
  const base = context.apiBaseUrl.replace(/\/$/, '');
  return `${base}/v1/projects/${encodeURIComponent(context.projectId)}${path}`;
}

function headers(context: PatientDetailApiContext, hasBody: boolean): HeadersInit {
  const result: Record<string, string> = {Accept: 'application/json'};
  if (hasBody) result['Content-Type'] = 'application/json';
  if (context.accessToken) result.Authorization = `Bearer ${context.accessToken}`;
  return result;
}

async function requestJson<T>(
  context: PatientDetailApiContext,
  path: string,
  init: {method?: string; body?: unknown; query?: Record<string, string | number | undefined>} = {}
) {
  const search = new URLSearchParams();
  Object.entries(init.query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const suffix = search.toString();
  const response = await fetch(`${projectUrl(context, path)}${suffix ? `?${suffix}` : ''}`, {
    method: init.method || 'GET',
    credentials: 'include',
    headers: headers(context, init.body !== undefined),
    body: init.body === undefined ? undefined : JSON.stringify(init.body)
  });
  if (response.status === 204) return undefined as T;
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

/** GET /patients/health-education/catalog */
export async function getPatientHealthEducationCatalog(context: PatientDetailApiContext) {
  const data = await requestJson<PatientHealthEducationCatalog>(context, '/patients/health-education/catalog');
  return {
    tree: Array.isArray(data?.tree) ? data.tree : [],
    options: data?.options && typeof data.options === 'object' ? data.options : {}
  };
}

/** POST /patients/{emgSeq}/health-education */
export async function createPatientHealthEducation(
  context: PatientDetailApiContext,
  emgSeq: string | number,
  input: PatientHealthEducationInput
) {
  return requestJson<PatientDetailRow>(context, `/patients/${requireEmgSeq(emgSeq)}/health-education`, {
    method: 'POST',
    body: input
  });
}

/** DELETE /patients/{emgSeq}/health-education/{educationId} */
export async function deletePatientHealthEducation(
  context: PatientDetailApiContext,
  emgSeq: string | number,
  educationId: string | number,
  version: number
) {
  const id = String(educationId).trim();
  if (!/^[1-9]\d*$/.test(id)) {
    throw new PatientDetailApiError('健康宣教记录 ID 无效', 400, 'EDUCATION_ID_REQUIRED');
  }
  await requestJson<void>(
    context,
    `/patients/${requireEmgSeq(emgSeq)}/health-education/${id}`,
    {method: 'DELETE', query: {version: requireVersion(version)}}
  );
}

/** POST /patients/{emgSeq}/consultations */
export async function createPatientConsultation(
  context: PatientDetailApiContext,
  emgSeq: string | number,
  input: PatientConsultationInput
) {
  return requestJson<PatientDetailRow>(context, `/patients/${requireEmgSeq(emgSeq)}/consultations`, {
    method: 'POST',
    body: input
  });
}

/** PUT /patients/{emgSeq}/green-channel */
export async function updatePatientGreenChannel(
  context: PatientDetailApiContext,
  emgSeq: string | number,
  version: number,
  enabled: boolean
) {
  return requestJson<PatientDetailRow>(context, `/patients/${requireEmgSeq(emgSeq)}/green-channel`, {
    method: 'PUT',
    body: {version: requireVersion(version), enabled}
  });
}

/** PUT /patients/{emgSeq}/signature */
export async function signPatient(
  context: PatientDetailApiContext,
  emgSeq: string | number,
  version: number,
  signerEmployeeNo: string
) {
  const employeeNo = signerEmployeeNo.trim();
  if (!employeeNo) {
    throw new PatientDetailApiError('signerEmployeeNo 不能为空', 400, 'SIGNER_REQUIRED');
  }
  return requestJson<PatientDetailRow>(context, `/patients/${requireEmgSeq(emgSeq)}/signature`, {
    method: 'PUT',
    body: {version: requireVersion(version), signerEmployeeNo: employeeNo}
  });
}

/** POST /patients/{emgSeq}/outcomes */
export async function createPatientOutcome(
  context: PatientDetailApiContext,
  emgSeq: string | number,
  input: PatientOutcomeCreateInput
) {
  return requestJson<PatientDetailRow>(context, `/patients/${requireEmgSeq(emgSeq)}/outcomes`, {
    method: 'POST',
    body: {...input, version: requireVersion(input.version)}
  });
}

/** GET /room-observation/beds */
export async function listPatientOutcomeBeds(context: PatientDetailApiContext) {
  const data = await requestJson<unknown>(context, '/room-observation/beds', {query: {inBed: '2'}});
  if (Array.isArray(data)) return data.filter((row): row is PatientOutcomeBed => Boolean(row && typeof row === 'object'));
  if (data && typeof data === 'object' && Array.isArray((data as {rows?: unknown}).rows)) {
    return ((data as {rows: unknown[]}).rows).filter((row): row is PatientOutcomeBed => Boolean(row && typeof row === 'object'));
  }
  return [];
}

/** DELETE /patients/{emgSeq} */
export async function deletePatient(
  context: PatientDetailApiContext,
  emgSeq: string | number,
  version: number
) {
  await requestJson<void>(context, `/patients/${requireEmgSeq(emgSeq)}`, {
    method: 'DELETE',
    query: {version: requireVersion(version)}
  });
}

/** POST /patients/{emgSeq}/print-jobs */
export async function createPatientPrintJob(
  context: PatientDetailApiContext,
  emgSeq: string | number,
  type: 'WRISTBAND' | 'MEDICAL_ORDER'
) {
  return requestJson<PatientDetailRow>(context, `/patients/${requireEmgSeq(emgSeq)}/print-jobs`, {
    method: 'POST',
    body: {type}
  });
}

export function patientListVersion(row: Record<string, unknown> | null | undefined) {
  const value = Number(row?.version);
  return Number.isInteger(value) && value > 0 ? value : 0;
}

export function patientGreenChannelFlag(row: Record<string, unknown> | null | undefined) {
  return String(row?.grnChl ?? '');
}
