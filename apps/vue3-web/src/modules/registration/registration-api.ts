import type {AuthUser} from '@emis/shared-store';

export type RegistrationApiContext = {
  apiBaseUrl: string;
  projectId: string;
  accessToken?: string;
  user?: AuthUser | null;
};

export type RegistrationResource =
  | 'dog-vaccinations'
  | 'dog-injuries'
  | 'general-patients'
  | 'fever-patients'
  | 'infectious-diseases';

export type RegistrationOption = {
  infocode?: string | number;
  info?: string;
  label?: string;
  value?: string | number;
  [key: string]: unknown;
};

export type RegistrationPageResult<T extends Record<string, unknown> = Record<string, unknown>> = {
  rows: T[];
  total: number;
};

export class RegistrationApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(message: string, status: number, errorCode = '') {
    super(message);
    this.name = 'RegistrationApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

type ApiResponse<T> = {
  code?: number;
  message?: string;
  msg?: string;
  errorCode?: string;
  data?: T;
};

type ApiPage<T> = {
  rows?: T[];
  total?: number;
  pageNum?: number;
  pageSize?: number;
};

type DictionaryResponse = {
  itemsByType?: Record<string, RegistrationOption[]>;
};

function valueOf(source: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null) return value;
  }
  return '';
}

function stringValue(source: Record<string, unknown>, ...keys: string[]) {
  return String(valueOf(source, ...keys) ?? '');
}

function numberValue(source: Record<string, unknown>, ...keys: string[]) {
  const value = Number(valueOf(source, ...keys));
  return Number.isFinite(value) ? value : 0;
}

function optionalNumber(source: Record<string, unknown>, ...keys: string[]) {
  const raw = valueOf(source, ...keys);
  if (raw === '' || raw === null || raw === undefined) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

function booleanValue(value: unknown) {
  return value === true || value === 1 || ['1', 'true', 'yes', '是'].includes(String(value).toLowerCase());
}

function codeValue(value: unknown) {
  return booleanValue(value) ? '1' : '0';
}

function stringArray(value: unknown) {
  if (Array.isArray(value)) return value.map(item => String(item)).filter(Boolean);
  return String(value ?? '').split(',').map(item => item.trim()).filter(Boolean);
}

function dateOnly(value: unknown) {
  return String(value ?? '').slice(0, 10);
}

function baseRow(source: Record<string, unknown>) {
  return {
    ...source,
    version: source.version,
    projectId: source.projectId,
    id: source.id,
    patientName: source.patientName,
    patientIdentity: source.identityNumber,
    patientPhone: source.phone,
    patientBirthday: source.birthDate,
    patientAge: source.age,
    patientAgeUnit: source.ageUnit,
    registeredAt: source.registeredAt,
    remark: source.remark
  };
}

function normalizeRegistrationRow(resource: RegistrationResource, value: unknown): Record<string, unknown> {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const row = baseRow(source);
  if (resource === 'general-patients') {
    return {
      ...row,
      ptEmgSeq: source.id,
      bingrenid: source.medicalRecordNo,
      vstCard: source.visitCard,
      djDate: source.registeredAt,
      cstNam: source.patientName,
      cstSex: source.sexCode,
      cstBrithday: source.birthDate,
      cstAge: source.age,
      cstAgeUnit: source.ageUnit,
      cstPhone: source.phone,
      cstSfzh: source.identityNumber,
      cstAddress: source.currentAddress,
      cstTemp: source.temperature,
      cstMaibo: source.pulse,
      cstHxpv: source.respiratoryRate,
      cstSsy: source.systolicPressure,
      cstSzy: source.diastolicPressure,
      cstXy: source.oxygenSaturation,
      cstZz: source.symptoms,
      cstHzqx: source.destinationCode,
      cstRemark: source.remark
    };
  }
  if (resource === 'dog-injuries') {
    return {
      ...row,
      hurtId: source.id,
      workDate: source.workDate,
      patientAddress: source.currentAddress,
      patientName: source.patientName,
      patientPhone: source.phone,
      patientCardnum: source.identityNumber,
      sexCode: source.sexCode,
      birthDate: source.birthDate,
      age: source.age,
      ageUnitCode: source.ageUnit,
      hurtDate: source.hurtDate,
      hurtSite: source.hurtSite,
      hurtAnimalCode: source.hurtAnimalCode,
      hurtAnimalOther: source.hurtAnimalOther,
      hurtLocation: source.hurtLocation,
      professionCode: source.professionCode,
      hurtNum: source.hurtCountCode,
      hurtGrade: source.exposureGrade,
      hurtDispose: source.woundTreatmentCode,
      vaccineFlag: codeValue(source.vaccineRequired),
      iggFlag: codeValue(source.immunoglobulinNeeded),
      antiserumFlag: codeValue(source.antiserumNeeded),
      cureCount: source.treatmentCount,
      workerName: source.workerName,
      remark: source.remark
    };
  }
  if (resource === 'dog-vaccinations') {
    return {
      ...row,
      nurseDate: source.vaccinationDate,
      patientName: source.patientName,
      xingbiemc: source.sexCode,
      zhiyemc: source.professionCode,
      patientPhone: source.phone,
      vaccineBatchNum: source.vaccineBatchNumber,
      nurseName: source.nurseName,
      dogInjuryId: source.dogInjuryId
    };
  }

  const respiratorySymptoms = stringArray(source.respiratorySymptoms);
  const gastrointestinalSymptoms = stringArray(source.gastrointestinalSymptoms);
  const otherSymptoms = stringArray(source.otherSymptoms);
  return {
    ...row,
    registerId: source.id,
    patientName: source.patientName,
    patientIdentity: source.identityNumber,
    patientSexCod: source.sexCode,
    patientBirthday: source.birthDate,
    patientAge: source.age,
    patientAgeUnit: source.ageUnit,
    patientPhone: source.phone,
    hzDizhi: source.currentAddress,
    hzHuji: source.householdAddress,
    patientTemp: source.temperature,
    lctzHxdZz: respiratorySymptoms.join(','),
    lctzWcdZz: gastrointestinalSymptoms.join(','),
    lctzQtzzBm: otherSymptoms.join(','),
    hxdzzmc: respiratorySymptoms.join(','),
    wcdzzmc: gastrointestinalSymptoms.join(','),
    qtzzmc: otherSymptoms.join(','),
    lctzQsttBz: codeValue(source.bodyPain),
    lxbxsYwjcglszzbl: codeValue(source.similarSymptomExposure),
    lxbxsJqywlsbljcs: codeValue(source.similarCaseContact),
    lxbxsJqywcgs: codeValue(source.recentTravelAbroad),
    lxbxsQjcs: codeValue(source.poultryContact),
    yscrbFlag: codeValue(source.suspectedInfectious),
    fenzhenQx: source.triageDestination,
    fenzhenQxQt: source.otherTriageDestination,
    registerDate: source.registeredAt,
    precheckGh: source.precheckEmployeeNo,
    precheckName: source.precheckEmployeeName,
    visitType: source.visitType,
    fromRiskArea: codeValue(source.fromRiskArea),
    remark: source.remark,
    ymQuBie: resource === 'fever-patients' ? '2' : ''
  };
}

function commonPayload(source: Record<string, unknown>) {
  const payload: Record<string, unknown> = {
    patientName: stringValue(source, 'patientName', 'cstNam'),
    identityNumber: stringValue(source, 'identityNumber', 'patientIdentity', 'cstSfzh', 'patientCardnum'),
    visitCard: stringValue(source, 'visitCard', 'vstCard'),
    medicalRecordNo: stringValue(source, 'medicalRecordNo', 'bingrenid'),
    sexCode: stringValue(source, 'sexCode', 'patientSexCod', 'cstSex'),
    birthDate: dateOnly(valueOf(source, 'birthDate', 'patientBirthday', 'cstBrithday')),
    age: stringValue(source, 'age', 'patientAge', 'cstAge'),
    ageUnit: stringValue(source, 'ageUnit', 'patientAgeUnit', 'ageUnitCode', 'cstAgeUnit'),
    phone: stringValue(source, 'phone', 'patientPhone', 'cstPhone'),
    currentAddress: stringValue(source, 'currentAddress', 'hzDizhi', 'patientAddress', 'cstAddress'),
    householdAddress: stringValue(source, 'householdAddress', 'hzHuji'),
    registeredAt: stringValue(source, 'registeredAt', 'registerDate', 'djDate'),
    remark: stringValue(source, 'remark', 'cstRemark')
  };
  const version = optionalNumber(source, 'version');
  if (version !== undefined) payload.version = version;
  return payload;
}

function registrationPayload(resource: RegistrationResource, value: Record<string, unknown>) {
  if (resource === 'general-patients') {
    const payload = {
      ...commonPayload(value),
      emergencySequence: optionalNumber(value, 'emergencySequence'),
      patientSourceId: stringValue(value, 'patientSourceId'),
      temperature: stringValue(value, 'temperature', 'cstTemp'),
      pulse: stringValue(value, 'pulse', 'cstMaibo'),
      respiratoryRate: stringValue(value, 'respiratoryRate', 'cstHxpv'),
      systolicPressure: stringValue(value, 'systolicPressure', 'cstSsy'),
      diastolicPressure: stringValue(value, 'diastolicPressure', 'cstSzy'),
      oxygenSaturation: stringValue(value, 'oxygenSaturation', 'cstXy'),
      symptoms: stringValue(value, 'symptoms', 'cstZz'),
      destinationCode: stringValue(value, 'destinationCode', 'cstHzqx')
    };
    if (payload.emergencySequence === undefined) delete payload.emergencySequence;
    return payload;
  }
  if (resource === 'dog-injuries') {
    return {
      ...commonPayload(value),
      workDate: dateOnly(valueOf(value, 'workDate')),
      hurtDate: dateOnly(valueOf(value, 'hurtDate')),
      hurtSite: stringValue(value, 'hurtSite'),
      hurtAnimalCode: stringValue(value, 'hurtAnimalCode'),
      hurtAnimalOther: stringValue(value, 'hurtAnimalOther'),
      hurtLocation: stringValue(value, 'hurtLocation'),
      professionCode: stringValue(value, 'professionCode'),
      hurtCountCode: stringValue(value, 'hurtCountCode', 'hurtNum'),
      exposureGrade: stringValue(value, 'exposureGrade', 'hurtGrade'),
      woundTreatmentCode: stringValue(value, 'woundTreatmentCode', 'hurtDispose'),
      vaccineRequired: booleanValue(value.vaccineRequired ?? value.vaccineFlag),
      immunoglobulinNeeded: booleanValue(value.immunoglobulinNeeded ?? value.iggFlag),
      antiserumNeeded: booleanValue(value.antiserumNeeded ?? value.antiserumFlag),
      treatmentCount: stringValue(value, 'treatmentCount', 'cureCount'),
      workerName: stringValue(value, 'workerName')
    };
  }
  const symptoms = {
    respiratorySymptoms: stringArray(value.respiratorySymptoms ?? value.breathTract ?? value.lctzHxdZz),
    gastrointestinalSymptoms: stringArray(value.gastrointestinalSymptoms ?? value.gastroTract ?? value.lctzWcdZz),
    otherSymptoms: stringArray(value.otherSymptoms ?? value.otherSymptomsList ?? value.lctzQtzzBm),
    otherSymptomDescription: stringValue(value, 'otherSymptomDescription'),
    bodyPain: booleanValue(value.bodyPain ?? value.lctzQsttBz),
    similarSymptomExposure: booleanValue(value.similarSymptomExposure ?? value.lxbxsYwjcglszzbl),
    similarCaseContact: booleanValue(value.similarCaseContact ?? value.lxbxsJqywlsbljcs),
    recentTravelAbroad: booleanValue(value.recentTravelAbroad ?? value.lxbxsJqywcgs),
    poultryContact: booleanValue(value.poultryContact ?? value.lxbxsQjcs),
    suspectedInfectious: booleanValue(value.suspectedInfectious ?? value.yscrbFlag),
    triageDestination: stringValue(value, 'triageDestination', 'fenzhenQx'),
    otherTriageDestination: stringValue(value, 'otherTriageDestination', 'fenzhenQxQt'),
    precheckEmployeeNo: stringValue(value, 'precheckEmployeeNo', 'precheckGh'),
    precheckEmployeeName: stringValue(value, 'precheckEmployeeName', 'precheckName')
  };
  const payload: Record<string, unknown> = {...commonPayload(value), ...symptoms};
  if (resource === 'fever-patients') {
    payload.visitType = stringValue(value, 'visitType');
    payload.fromRiskArea = booleanValue(value.fromRiskArea);
    payload.healthCodeColor = stringValue(value, 'healthCodeColor');
  } else {
    payload.occupation = stringValue(value, 'occupation');
    payload.workplace = stringValue(value, 'workplace');
    payload.vectorBiteExposure = booleanValue(value.vectorBiteExposure);
    payload.maskWorn = booleanValue(value.maskWorn);
  }
  return payload;
}

function vaccinationPayload(value: Record<string, unknown>, dogInjuryId?: number) {
  return {
    dogInjuryId: dogInjuryId || numberValue(value, 'dogInjuryId', 'animalHurtId'),
    vaccinationDate: dateOnly(valueOf(value, 'vaccinationDate', 'nurseDate')),
    vaccineType: stringValue(value, 'vaccineType'),
    vaccineBatchNumber: stringValue(value, 'vaccineBatchNumber', 'vaccineBatchNum'),
    nurseName: stringValue(value, 'nurseName')
  };
}

function epidemiologyPayload(value: Record<string, unknown>) {
  const payload: Record<string, unknown> = {
    patientName: stringValue(value, 'patientName', 'hzxm'),
    temperature: stringValue(value, 'temperature', 'tiwen'),
    phone: stringValue(value, 'phone', 'hzTel'),
    currentAddress: stringValue(value, 'currentAddress', 'hzDizhi'),
    householdAddress: stringValue(value, 'householdAddress', 'hzHuji'),
    domesticRiskTravel: booleanValue(value.domesticRiskTravel ?? value.hzZgljs),
    overseasTravel: booleanValue(value.overseasTravel ?? value.hzJwljs),
    riskAreaContact: booleanValue(value.riskAreaContact ?? value.zgFrJcs),
    infectedPersonContact: booleanValue(value.infectedPersonContact ?? value.grMqjcs),
    clusterCase: booleanValue(value.clusterCase ?? value.jjxhz),
    cohabitantCase: booleanValue(value.cohabitantCase ?? value.gtjhz),
    coldChainFoodWorker: booleanValue(value.coldChainFoodWorker ?? value.xggzSpjg),
    observationSiteWorker: booleanValue(value.observationSiteWorker ?? value.xggzYxgcry),
    covidCareWorker: booleanValue(value.covidCareWorker ?? value.xggzJzry),
    borderContactWorker: booleanValue(value.borderContactWorker ?? value.xggzBjjcry),
    communityHealthMonitoring: booleanValue(value.communityHealthMonitoring ?? value.sqjcqry),
    recentCovidSymptoms: stringArray(value.recentCovidSymptoms ?? value.fyXgzz),
    patientSignature: stringValue(value, 'patientSignature', 'hzQmxx'),
    patientSignedAt: stringValue(value, 'patientSignedAt', 'hzQmrq'),
    clinicianSignature: stringValue(value, 'clinicianSignature', 'ysQmxx'),
    clinicianSignedAt: stringValue(value, 'clinicianSignedAt', 'ysQmrq')
  };
  const version = optionalNumber(value, 'version');
  if (version !== undefined) payload.version = version;
  return payload;
}

function normalizeEpidemiology(value: unknown) {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return {
    ...source,
    registerId: source.feverRegistrationId,
    hzxm: source.patientName,
    tiwen: source.temperature,
    hzTel: source.phone,
    hzDizhi: source.currentAddress,
    hzHuji: source.householdAddress,
    hzZgljs: codeValue(source.domesticRiskTravel),
    hzJwljs: codeValue(source.overseasTravel),
    zgFrJcs: codeValue(source.riskAreaContact),
    grMqjcs: codeValue(source.infectedPersonContact),
    jjxhz: codeValue(source.clusterCase),
    gtjhz: codeValue(source.cohabitantCase),
    xggzSpjg: codeValue(source.coldChainFoodWorker),
    xggzYxgcry: codeValue(source.observationSiteWorker),
    xggzJzry: codeValue(source.covidCareWorker),
    xggzBjjcry: codeValue(source.borderContactWorker),
    sqjcqry: codeValue(source.communityHealthMonitoring),
    fyXgzz: stringArray(source.recentCovidSymptoms).join(','),
    hzQmxx: source.patientSignature,
    hzQmrq: source.patientSignedAt,
    ysQmxx: source.clinicianSignature,
    ysQmrq: source.clinicianSignedAt
  };
}

function registrationUrl(context: RegistrationApiContext, resource: RegistrationResource, id?: number, subresource?: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId) throw new RegistrationApiError('未配置项目 ID，无法请求登记数据', 400);
  const path = `/v1/projects/${encodeURIComponent(context.projectId)}/registrations/${resource}`;
  return `${base}${path}${id ? `/${id}` : ''}${subresource ? `/${subresource}` : ''}`;
}

async function requestJson<T>(url: string, context: RegistrationApiContext, options: {method: string; query?: Record<string, unknown>; body?: unknown}): Promise<T> {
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
  if (response.status === 204) return {code: 200, message: 'success'} as T;
  let payload: ApiResponse<T>;
  try {
    payload = await response.json() as ApiResponse<T>;
  } catch {
    throw new RegistrationApiError(`接口请求失败（HTTP ${response.status}）`, response.status);
  }
  if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
    throw new RegistrationApiError(payload.message || payload.msg || `接口请求失败（HTTP ${response.status}）`, response.status, payload.errorCode || '');
  }
  return payload.data as T;
}

export async function listRegistrations(
  context: RegistrationApiContext,
  resource: RegistrationResource,
  query: Record<string, unknown> = {}
): Promise<RegistrationPageResult> {
  const data = await requestJson<ApiPage<Record<string, unknown>>>(registrationUrl(context, resource), context, {method: 'GET', query});
  return {
    rows: (data?.rows || []).map(row => normalizeRegistrationRow(resource, row)),
    total: Number(data?.total || 0)
  };
}

export async function createRegistration(context: RegistrationApiContext, resource: Exclude<RegistrationResource, 'dog-vaccinations'>, value: Record<string, unknown>) {
  const data = await requestJson<Record<string, unknown>>(registrationUrl(context, resource), context, {method: 'POST', body: registrationPayload(resource, value)});
  return normalizeRegistrationRow(resource, data);
}

export async function updateRegistration(context: RegistrationApiContext, resource: Exclude<RegistrationResource, 'dog-vaccinations'>, id: number, value: Record<string, unknown>) {
  const data = await requestJson<Record<string, unknown>>(registrationUrl(context, resource, id), context, {method: 'PUT', body: registrationPayload(resource, value)});
  return normalizeRegistrationRow(resource, data);
}

export async function deleteRegistration(context: RegistrationApiContext, resource: Exclude<RegistrationResource, 'dog-vaccinations'>, id: number) {
  await requestJson(registrationUrl(context, resource, id), context, {method: 'DELETE'});
}

export async function listDogVaccinations(context: RegistrationApiContext, query: Record<string, unknown> = {}, dogInjuryId?: number) {
  const url = dogInjuryId ? registrationUrl(context, 'dog-injuries', dogInjuryId, 'vaccinations') : registrationUrl(context, 'dog-vaccinations');
  const data = await requestJson<ApiPage<Record<string, unknown>>>(url, context, {method: 'GET', query});
  return {rows: (data?.rows || []).map(row => normalizeRegistrationRow('dog-vaccinations', row)), total: Number(data?.total || 0)};
}

export async function createDogVaccination(context: RegistrationApiContext, dogInjuryId: number, value: Record<string, unknown>) {
  const data = await requestJson<Record<string, unknown>>(registrationUrl(context, 'dog-injuries', dogInjuryId, 'vaccinations'), context, {method: 'POST', body: vaccinationPayload(value, dogInjuryId)});
  return normalizeRegistrationRow('dog-vaccinations', data);
}

export async function getEpidemiology(context: RegistrationApiContext, feverRegistrationId: number) {
  const data = await requestJson<Record<string, unknown>>(registrationUrl(context, 'fever-patients', feverRegistrationId, 'epidemiology'), context, {method: 'GET'});
  return normalizeEpidemiology(data);
}

export async function saveEpidemiology(context: RegistrationApiContext, feverRegistrationId: number, value: Record<string, unknown>) {
  const data = await requestJson<Record<string, unknown>>(registrationUrl(context, 'fever-patients', feverRegistrationId, 'epidemiology'), context, {method: 'PUT', body: epidemiologyPayload(value)});
  return normalizeEpidemiology(data);
}

export async function getRegistrationDictionaries(context: RegistrationApiContext, typecodeList: string) {
  const base = context.apiBaseUrl.replace(/\/$/, '');
  if (!context.projectId) throw new RegistrationApiError('未配置项目 ID，无法请求业务字典', 400);
  const data = await requestJson<DictionaryResponse>(`${base}/v1/projects/${encodeURIComponent(context.projectId)}/dictionaries/items`, context, {method: 'GET', query: {typeCodes: typecodeList}});
  return data?.itemsByType || {};
}

export async function getSingleRegistrationDictionary(context: RegistrationApiContext, typecode: string) {
  const dictionaries = await getRegistrationDictionaries(context, typecode);
  return dictionaries[typecode] || [];
}

export function optionValue(option: RegistrationOption) {
  return String(option.infocode ?? option.value ?? '');
}

export function optionLabel(option: RegistrationOption) {
  return String(option.info ?? option.label ?? option.value ?? '');
}

export function normalizeOptions(value: unknown): RegistrationOption[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): RegistrationOption[] => {
    if (typeof item === 'string' || typeof item === 'number') return [{infocode: item, info: String(item)}];
    if (!item || typeof item !== 'object') return [];
    return [item as RegistrationOption];
  });
}
