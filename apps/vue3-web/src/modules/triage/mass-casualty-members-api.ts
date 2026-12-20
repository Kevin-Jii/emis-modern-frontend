import {
  MassCasualtyApiError,
  requestMassCasualtyJson,
  requirePositiveId,
  type MassCasualtyApiContext
} from './mass-casualty-http';

export type {MassCasualtyApiContext};

export type MassCasualtyMember = {
  id: number;
  eventId: number;
  eventName?: string;
  visitCard: string;
  patientName: string;
  sexCode: string;
  ageValue: string;
  ageUnitCode?: string;
  phone?: string;
  preliminaryDiagnosis?: string;
  principalName: string;
  destinationName?: string;
  triageLevelName?: string;
  departmentName?: string;
  bedNumber?: string;
  triageNurseName?: string;
  responsibleDoctorName?: string;
  remark?: string;
  triagedAt?: string;
  version: number;
};

export type MassCasualtyMemberPage = {
  rows: MassCasualtyMember[];
  total: number;
  pageNum: number;
  pageSize: number;
};

export type MassCasualtyEmergencyInput = {
  visitCard: string;
  patientName: string;
  sexCode: string;
  ageValue: string;
  ageUnitCode: string;
  departmentCode: string;
  temperature: string;
  heartRate?: string;
  respiratoryRate?: string;
  oxygenUnmeasurable?: boolean;
  oxygenSaturation?: string;
  pressureUnmeasurable?: boolean;
  systolicPressure?: string;
  diastolicPressure?: string;
  bloodGlucose?: string;
};

function memberPage(data: MassCasualtyMemberPage | undefined, pageNum: number, pageSize: number): MassCasualtyMemberPage {
  return {
    rows: Array.isArray(data?.rows) ? data.rows : [],
    total: Number(data?.total || 0),
    pageNum: Number(data?.pageNum || pageNum),
    pageSize: Number(data?.pageSize || pageSize)
  };
}

/** GET /triage/mass-casualty-events/{eventId}/members */
export async function listMassCasualtyMembers(
  context: MassCasualtyApiContext,
  eventId: number,
  query: {pageNum: number; pageSize: number}
) {
  const data = await requestMassCasualtyJson<MassCasualtyMemberPage>(
    context,
    `/triage/mass-casualty-events/${requirePositiveId(eventId, '群伤事件')}/members`,
    {method: 'GET', query}
  );
  return memberPage(data, query.pageNum, query.pageSize);
}

/** PATCH /triage/mass-casualty-events/{eventId}/members/{memberId} */
export async function updateMassCasualtyMemberPrincipal(
  context: MassCasualtyApiContext,
  eventId: number,
  memberId: number,
  input: {principalName: string; version: number}
) {
  const principalName = input.principalName.trim();
  if (!principalName) {
    throw new MassCasualtyApiError('负责人姓名不能为空', 400, 'PRINCIPAL_REQUIRED');
  }
  return requestMassCasualtyJson<MassCasualtyMember>(
    context,
    `/triage/mass-casualty-events/${requirePositiveId(eventId, '群伤事件')}/members/${requirePositiveId(memberId, '群伤人员')}`,
    {method: 'PATCH', body: {principalName, version: input.version}}
  );
}

/** DELETE /triage/mass-casualty-events/{eventId}/members/{memberId} */
export async function deleteMassCasualtyMember(
  context: MassCasualtyApiContext,
  eventId: number,
  memberId: number,
  version: number
) {
  await requestMassCasualtyJson<void>(
    context,
    `/triage/mass-casualty-events/${requirePositiveId(eventId, '群伤事件')}/members/${requirePositiveId(memberId, '群伤人员')}`,
    {method: 'DELETE', query: {version}}
  );
}

/** GET /triage/mass-casualty-statistics */
export async function listMassCasualtyStatistics(
  context: MassCasualtyApiContext,
  query: {eventId?: number; startDate?: string; endDate?: string; pageNum: number; pageSize: number}
) {
  const data = await requestMassCasualtyJson<MassCasualtyMemberPage>(
    context,
    '/triage/mass-casualty-statistics',
    {method: 'GET', query}
  );
  return memberPage(data, query.pageNum, query.pageSize);
}

/** POST /triage/mass-casualty-events/{eventId}/members/emergency-registration */
export async function registerMassCasualtyEmergencyMember(
  context: MassCasualtyApiContext,
  eventId: number,
  input: MassCasualtyEmergencyInput
) {
  return requestMassCasualtyJson<MassCasualtyMember>(
    context,
    `/triage/mass-casualty-events/${requirePositiveId(eventId, '群伤事件')}/members/emergency-registration`,
    {method: 'POST', body: input}
  );
}
