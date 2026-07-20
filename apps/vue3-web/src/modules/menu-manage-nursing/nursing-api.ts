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

type LegacyResponse = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: unknown;
  page?: {total?: number};
};

const LEGACY_PATHS = {
  conditionList: '/emis/hlpg/getEmisHljldList.json',
  conditionDelete: '/emis/hlpg/deleteEmisHljldByBqhiSeq.json',
  handoverList: '/emis/nrsconsent/selectEmisNrsConsentInfList.json',
  handoverDelete: '/emis/nrsconsent/deleteEmisNrsConsentInfById.json',
  drugList: '/emis/burlap/burlapDrugList',
  drugDelete: '/emis/burlap/delBurlapDrug',
  admissionAssessment: '/emis/hlpg/selectRuYuanHlpgByEmgSeq.json',
  systemAssessmentList: '/emis/xtpg/getEmisXtpgListByEmgSeq.json',
  systemAssessmentDelete: '/emis/xtpg/deleteEmisXtpgByXtpgSeq.json'
} as const;

function legacyUrl(context: NursingApiContext, path: string) {
  const configuredBase = context.apiBaseUrl.trim();
  const origin = configuredBase.startsWith('http')
    ? new URL(configuredBase).origin
    : window.location.origin;
  return `${origin}${path}`;
}

async function requestLegacy(
  context: NursingApiContext,
  path: string,
  payload: Record<string, unknown>
): Promise<LegacyResponse> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;

  const response = await fetch(legacyUrl(context, path), {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(payload)
  });

  let result: LegacyResponse;
  try {
    result = await response.json() as LegacyResponse;
  } catch {
    throw new NursingApiError(`护理接口请求失败（HTTP ${response.status}）`, response.status);
  }

  if (!response.ok || (result.code !== undefined && result.code !== 200)) {
    throw new NursingApiError(
      result.message || result.msg || `护理接口请求失败（HTTP ${response.status}）`,
      response.status,
      result.errorCode || ''
    );
  }
  return result;
}

function isRecord(value: unknown): value is NursingRecord {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function responseRows(value: unknown): NursingRecord[] {
  if (Array.isArray(value)) return value.filter(isRecord);
  if (!isRecord(value)) return [];
  const rows = value.rows ?? value.list ?? value.records;
  return Array.isArray(rows) ? rows.filter(isRecord) : [];
}

function responsePage(result: LegacyResponse): NursingListPage {
  const rows = responseRows(result.data);
  const data = isRecord(result.data) ? result.data : undefined;
  const total = Number(result.page?.total ?? data?.total ?? rows.length);
  return {rows, total: Number.isFinite(total) ? total : rows.length};
}

function assertEmgSeq(emgSeq: string) {
  if (!emgSeq.trim()) {
    throw new NursingApiError('当前页面缺少患者就诊序号 emgSeq，未发送护理接口请求', 400, 'MISSING_EMG_SEQ');
  }
}

/** 查询病情护理记录单，字段和分页参数沿用旧版 hlpg 接口。 */
export async function listConditionRecords(context: NursingApiContext, query: ConditionRecordQuery) {
  assertEmgSeq(query.emgSeq);
  return responsePage(await requestLegacy(context, LEGACY_PATHS.conditionList, query));
}

/** 删除病情护理记录，bqhiSeq 是旧接口要求的记录主键。 */
export async function deleteConditionRecord(context: NursingApiContext, bqhiSeq: unknown) {
  await requestLegacy(context, LEGACY_PATHS.conditionDelete, {bqhiSeq});
}

/** 查询交接单/告知书记录；tempno 由旧菜单的护理表单类型决定，可为空以保留后端默认筛选。 */
export async function listHandoverRecords(context: NursingApiContext, query: HandoverRecordQuery) {
  assertEmgSeq(query.emgSeq);
  return responsePage(await requestLegacy(context, LEGACY_PATHS.handoverList, query));
}

/** 删除交接单记录，seqno 是旧 nrsconsent 接口使用的主键字段。 */
export async function deleteHandoverRecord(context: NursingApiContext, seqno: unknown) {
  await requestLegacy(context, LEGACY_PATHS.handoverDelete, {seqno});
}

/** 查询毒麻药品登记，日期和筛选字段保持旧 burlap 接口契约。 */
export async function listDrugRegistrations(context: NursingApiContext, query: DrugRegistrationQuery) {
  assertEmgSeq(query.emgSeq);
  return responsePage(await requestLegacy(context, LEGACY_PATHS.drugList, {...query, isNeedPage: false}));
}

/** 删除毒麻药品登记，drugId 是旧接口要求的记录主键。 */
export async function deleteDrugRegistration(context: NursingApiContext, drugId: unknown) {
  await requestLegacy(context, LEGACY_PATHS.drugDelete, {drugId});
}

/** 读取入院护理评估单原始对象；表单字段过多，页面只展示后端已返回的非空字段。 */
export async function getAdmissionAssessment(context: NursingApiContext, emgSeq: string) {
  assertEmgSeq(emgSeq);
  const result = await requestLegacy(context, LEGACY_PATHS.admissionAssessment, {emgSeq});
  return isRecord(result.data) ? result.data : {};
}

/** 查询系统评估记录，兼容护理管理与评分管理使用的同一旧接口。 */
export async function listSystemAssessments(context: NursingApiContext, emgSeq: string, pageNum: number, pageSize: number) {
  assertEmgSeq(emgSeq);
  return responsePage(await requestLegacy(context, LEGACY_PATHS.systemAssessmentList, {emgSeq, pageNum, pageSize}));
}

/** 删除系统评估记录，xtpgSeq 是旧接口主键。 */
export async function deleteSystemAssessment(context: NursingApiContext, xtpgSeq: unknown) {
  await requestLegacy(context, LEGACY_PATHS.systemAssessmentDelete, {xtpgSeq});
}

export {LEGACY_PATHS};
