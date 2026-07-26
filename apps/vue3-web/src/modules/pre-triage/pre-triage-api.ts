export type PreTriageApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
};

export type PreTriageDictionaryOption = {
  id?: number;
  typecode?: string;
  typeCode?: string;
  infocode?: string | number;
  infoCode?: string | number;
  info?: string;
  label?: string;
  value?: string | number;
  remark?: string;
  parentCode?: string;
  orderNum?: number;
  bedid?: string | number;
  bedId?: string | number;
  bedNum?: string;
};

export type PreTriageRegistrationInput = {
  vstCad: string;
  binganhao: string;
  sqlInpatientNum: string;
  emgDat: string;
  id: string;
  ynxtGhid: string;
  cstNam: string;
  cstSexCod: string;
  bthDat: string;
  cstAge: string;
  cstAgeCod: string;
  idNbr: string;
  pheNbr: string;
  cstAdr: string;
  quickTriage: string[];
  arvChlCod: string;
  senRctCod: string;
  senStuCod: string;
  cspgFlg: string;
  cspgCod: string;
  gxyFlag: string;
  zdFlag: string;
  zdCod: string;
  djsBszz: string;
  hxknFlg: string;
  hxknCod: string;
  hxknSubCod: string;
  xtFlg: string;
  xtCod: string;
  xtSubCod: string;
  xtStzk: string;
  xtCxzt: string;
  xtXtlx: string;
  xtKfhj: string;
  xtHxqk: string;
  czFlag: string;
  mtCod: string;
  szthCod: string;
  wlCod: string;
  fbsjFlag: string;
  chiefComplaint: string;
  preDgnId: string;
  preDgnCod: string;
  cstDspCod: string;
  emgFkCod: string;
  algHon: string;
  grnChlRsn: string;
  grnChl: boolean;
  swChl: boolean;
  chkLvlCod: string;
  emgAreCod: string;
  tmpNbr: number | null;
  hrtRte: number | null;
  breNbr: number | null;
  sbpupNbr: number | null;
  sbpdownNbr: number | null;
  oxyNbr: number | null;
  xt: number | null;
  xtFlag: string;
  qsid: string;
  nrsSco: number | null;
  nrsType: string;
  nrsXmbg: string;
  nrsTtbw: string;
  nrsTtbwQt: string;
  nrsTtxz: string;
  nrsTtxzQt: string;
  nrsTtsj: string;
  nrsTtkz: string;
  nrsMemo: string;
  mewsSco: number | null;
  gcsSco: number | null;
  eyeRctCod: string;
  lanRctCod: string;
  actRctCod: string;
  cramsSco: number | null;
  cirLvlCod: string;
  breLvlCod: string;
  bdyLvlCod: string;
  sptLvlCod: string;
  lanLvlCod: string;
  zcddexpfType: string;
  zcddexpfMy: string;
  zcddexpfNl: string;
  zcddexpfYnbmdd: string;
  zcddexpfTnxr: string;
  zcddexpfZyywjr: string;
  zcddexpfJrpb: string;
  zcddexpfHdza: string;
  zcddexpfYsza: string;
  zcddexpfSlza: string;
  zcddexpfTyxy: string;
  zcddexpfZyywjrInf: string;
  zcddexpfCs: string;
  zcddexpfSco: number | null;
  zcddexpfMemo: string;
  mnsSitCod: string;
  isFetation: string;
  algTypCod: string;
  algTypeName: string;
  algHonName: string;
  refusedSurvey: string;
  pastHisCod: string;
  bedLgs: string;
  emgBed: string;
  fssBed: string;
  frlgBed: string;
  jzys: string;
  ysxm: string;
  ymQuBie: string;
  registerId: string;
  patientName: string;
  patientIdentity: string;
  patientBirthday: string;
  patientPhone: string;
  patientAge: string;
  patientAgeUnit: string;
  patientSexCod: string;
  patientTemp: number | null;
  lctzHxdZz: string;
  lctzWcdZz: string;
  lctzQtzzBm: string;
  lctzQsttBz: string;
  lxbxsYwjcglszzbl: string;
  lxbxsJqywlsbljcs: string;
  lxbxsJqywcgs: string;
  lxbxsQjcs: string;
  yscrbFlag: string;
  fenzhenQx: string;
  fenzhenQxQt: string;
  registerDate: string;
  precheckGh: string;
  precheckName: string;
  infectiousRemark: string;
  remark: string;
  modDes: string;
  hisYsZd: string;
  emgRemark: string;
};

export type PreTriageImpression = {
  id: string;
  value: string;
  source: 'dictionary' | 'history';
};

export type RecentPreTriagePatient = {
  patientId: number;
  emgSeq: number;
  vstCad: string;
  cstNam: string;
  cstSexCodName?: string;
  cstAge?: string;
  cstAgeCodeNam?: string;
  emgDat: string;
  emgDepCod: string;
  emgDepCodName?: string;
  emgAreCodName?: string;
  preDgnCod?: string;
  preUsrNam?: string;
};

export type PreTriageLookupResult = {
  patientId: number;
  emgSeq: number;
  version: number;
  registration?: Record<string, unknown>;
  fields?: Record<string, unknown>;
};

export type PreTriageUserOption = {
  userId: number;
  employeeNo: string;
  userName: string;
  realName: string;
  departmentId: number;
  departmentName: string;
};

export type PreTriageMassCasualtyEvent = {
  id: number;
  occurredAt: string;
  eventTypeCode: string;
  location: string;
  content: string;
  peopleCount: number;
};

export type PreTriageFormParameter = {
  id: number;
  paramCode: string;
  info: string;
  isRequired: boolean;
  isShow: boolean;
  isAlert: boolean;
  orderNum: number;
};

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

export class PreTriageApiError extends Error {
  // 保存 HTTP 状态码和后端业务错误码，供页面区分未建档、无权限等处理分支。
  constructor(message: string, public status: number, public code = '') {
    super(message);
    this.name = 'PreTriageApiError';
  }
}

// 生成带项目隔离边界的预检分诊 REST 地址。
function resourceUrl(context: PreTriageApiContext, path: string) {
  const projectId = context.projectId.trim();
  if (!projectId) throw new PreTriageApiError('缺少项目上下文，无法请求预检分诊数据', 400, 'PROJECT_REQUIRED');
  const base = context.apiBaseUrl.replace(/\/$/, '') || '/api';
  return `${base}/v1/projects/${encodeURIComponent(projectId)}${path}`;
}

// 统一处理认证头、Cookie、响应包络和结构化错误。
async function request<T>(context: PreTriageApiContext, path: string, init: RequestInit = {}) {
  const headers: Record<string, string> = {Accept: 'application/json'};
  if (init.body) headers['Content-Type'] = 'application/json';
  if (context.accessToken) headers.Authorization = `Bearer ${context.accessToken}`;
  const response = await fetch(resourceUrl(context, path), {
    ...init,
    credentials: 'include',
    headers: {...headers, ...(init.headers || {})}
  });
  let payload: ApiEnvelope<T> = {};
  try {
    payload = await response.json() as ApiEnvelope<T>;
  } catch {
    throw new PreTriageApiError(`预检分诊接口返回了无效响应（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new PreTriageApiError(
      payload.message || payload.msg || `预检分诊请求失败（HTTP ${response.status}）`,
      response.status,
      payload.errorCode || ''
    );
  }
  return payload.data as T;
}

// 合并旧页面业务字典和通用分诊等级字典，避免继续在前端维护等级选项。
export async function getPreTriageDictionaries(context: PreTriageApiContext) {
  const [legacyDictionaries, triageLevelPayload] = await Promise.all([
    request<Record<string, PreTriageDictionaryOption[]>>(context, '/pre-triage/dictionaries'),
    request<{itemsByType?: Record<string, PreTriageDictionaryOption[]>}>(
      context,
      '/dictionaries/items?typeCodes=YJFZ_FZDJ'
    )
  ]);
  return {
    ...(legacyDictionaries || {}),
    ...(triageLevelPayload?.itemsByType || {})
  };
}

// 获取当前项目真实维护的预检表单必填、显示和弹窗规则。
export function getPreTriageFormParameters(context: PreTriageApiContext, type = '1') {
  return request<PreTriageFormParameter[]>(context, `/pre-triage/base-parm-code?type=${encodeURIComponent(type)}`);
}

// 查询当前数据权限范围内最近的预检登记记录。
export async function listRecentPreTriageRegistrations(context: PreTriageApiContext, condition = '') {
  const query = new URLSearchParams({pageNum: '1', pageSize: '8'});
  if (condition.trim()) query.set('condition', condition.trim());
  const data = await request<{rows?: RecentPreTriagePatient[]; total?: number}>(context, `/pre-triage/registrations?${query}`);
  return {rows: Array.isArray(data?.rows) ? data.rows : [], total: Number(data?.total || 0)};
}

// 根据就诊卡回填患者最近一次完整预检登记。
export function lookupPreTriagePatient(context: PreTriageApiContext, visitCard: string) {
  return request<PreTriageLookupResult>(context, `/pre-triage/patients/lookup?vstCad=${encodeURIComponent(visitCard.trim())}`);
}

// 根据急诊就诊序号精确读取预检登记，避免同一就诊卡存在多次就诊时串用最近记录。
export function getPreTriagePatientByEmgSeq(context: PreTriageApiContext, emgSeq: string | number) {
  const sequence = String(emgSeq).trim();
  if (!/^[1-9]\d*$/.test(sequence)) {
    throw new PreTriageApiError('emgSeq 必须是有效的患者就诊序号', 400, 'EMG_SEQ_REQUIRED');
  }
  return request<PreTriageLookupResult>(
    context,
    `/pre-triage/empbyempseq?emgSeq=${encodeURIComponent(sequence)}`
  );
}

// 保存一条预检登记，并返回后端生成的急诊就诊序号。
export function createPreTriageRegistration(context: PreTriageApiContext, input: PreTriageRegistrationInput) {
  return request<{patientId: number; projectId: number; emgSeq: number; version: number}>(
    context,
    '/pre-triage/registrations',
    {method: 'POST', body: JSON.stringify(input)}
  );
}

// 调用初步印象远程检索，数据来自项目字典和可见历史诊断。
export function searchPreTriageImpressions(context: PreTriageApiContext, condition: string) {
  return request<PreTriageImpression[]>(context, `/pre-triage/impressions?condition=${encodeURIComponent(condition.trim())}`);
}

// 将护士新增的初步印象写入当前项目字典，后续登记可继续检索使用。
export function createPreTriageImpression(context: PreTriageApiContext, value: string) {
  return request<PreTriageImpression>(context, '/pre-triage/impressions', {
    method: 'POST', body: JSON.stringify({value: value.trim()})
  });
}

// 调用真实项目人员目录，供负责医生远程检索使用。
export async function searchPreTriageUsers(context: PreTriageApiContext, condition: string) {
  const data = await request<{rows?: PreTriageUserOption[]}>(
    context,
    `/users?queryLike=${encodeURIComponent(condition.trim())}`
  );
  return Array.isArray(data?.rows) ? data.rows : [];
}

// 查询真实群伤事件列表，供预检登记关联一个事件。
export async function listPreTriageMassCasualtyEvents(context: PreTriageApiContext, condition = '') {
  const query = new URLSearchParams({pageNum: '1', pageSize: '50'});
  if (condition.trim()) query.set('condition', condition.trim());
  const data = await request<{rows?: PreTriageMassCasualtyEvent[]}>(
    context,
    `/pre-triage/mass-casualty-events?${query}`
  );
  return Array.isArray(data?.rows) ? data.rows : [];
}

// 兼容新旧字典字段名并提取选项编码。
export function preTriageOptionValue(option: PreTriageDictionaryOption) {
  return String(option.infocode ?? option.infoCode ?? option.value ?? option.bedid ?? option.bedId ?? '');
}

// 兼容新旧字典字段名并提取显示文本。
export function preTriageOptionLabel(option: PreTriageDictionaryOption) {
  return String(option.info ?? option.label ?? option.bedNum ?? option.value ?? option.infocode ?? '');
}
