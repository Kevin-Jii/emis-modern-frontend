import {
  MassCasualtyApiError,
  requestMassCasualtyJson,
  requirePositiveId,
  type MassCasualtyApiContext
} from './mass-casualty-http';

export type {MassCasualtyApiContext};

export type MassCasualtyCoordination = {
  id: number;
  eventId: number;
  participantTypeCodes: string[];
  participantNames: string;
  existingIssues: string;
  improvementSuggestions: string;
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type MassCasualtyCoordinationInput = {
  participantTypeCodes: string[];
  participantNames: string;
  existingIssues: string;
  improvementSuggestions: string;
  version?: number;
};

const coordinationCode = /^[A-Za-z0-9_.:-]{1,64}$/;

function normalizeInput(input: MassCasualtyCoordinationInput): MassCasualtyCoordinationInput {
  const codes = [...new Set(input.participantTypeCodes.map(code => code.trim()).filter(Boolean))];
  if (codes.some(code => !coordinationCode.test(code))) {
    throw new MassCasualtyApiError('参加人员类型编码无效', 400, 'VALIDATION_ERROR');
  }
  const payload = {
    participantTypeCodes: codes,
    participantNames: input.participantNames.trim(),
    existingIssues: input.existingIssues.trim(),
    improvementSuggestions: input.improvementSuggestions.trim(),
    version: input.version
  };
  if (!payload.participantTypeCodes.length && !payload.participantNames && !payload.existingIssues && !payload.improvementSuggestions) {
    throw new MassCasualtyApiError('参加人员类型、姓名、存在问题和改进意见至少填写一项', 400, 'VALIDATION_ERROR');
  }
  return payload;
}

function asCoordinations(data: unknown): MassCasualtyCoordination[] {
  return Array.isArray(data) ? data as MassCasualtyCoordination[] : [];
}

/** GET /triage/mass-casualty-events/{eventId}/coordinations */
export async function listMassCasualtyCoordinations(context: MassCasualtyApiContext, eventId: number) {
  return asCoordinations(await requestMassCasualtyJson<unknown>(
    context,
    `/triage/mass-casualty-events/${requirePositiveId(eventId, '群伤事件')}/coordinations`
  ));
}

/** POST /triage/mass-casualty-events/{eventId}/coordinations */
export async function createMassCasualtyCoordination(
  context: MassCasualtyApiContext,
  eventId: number,
  input: MassCasualtyCoordinationInput
) {
  const payload = normalizeInput(input);
  return requestMassCasualtyJson<MassCasualtyCoordination>(
    context,
    `/triage/mass-casualty-events/${requirePositiveId(eventId, '群伤事件')}/coordinations`,
    {method: 'POST', body: {...payload, version: 0}}
  );
}

/** PUT /triage/mass-casualty-events/{eventId}/coordinations/{coordinationId} */
export async function updateMassCasualtyCoordination(
  context: MassCasualtyApiContext,
  eventId: number,
  coordinationId: number,
  input: MassCasualtyCoordinationInput
) {
  const payload = normalizeInput(input);
  if (!payload.version || payload.version <= 0) {
    throw new MassCasualtyApiError('更新协调记录必须携带 version', 400, 'VERSION_REQUIRED');
  }
  return requestMassCasualtyJson<MassCasualtyCoordination>(
    context,
    `/triage/mass-casualty-events/${requirePositiveId(eventId, '群伤事件')}/coordinations/${requirePositiveId(coordinationId, '协调记录')}`,
    {method: 'PUT', body: payload}
  );
}

/** DELETE /triage/mass-casualty-events/{eventId}/coordinations/{coordinationId} */
export async function deleteMassCasualtyCoordination(
  context: MassCasualtyApiContext,
  eventId: number,
  coordinationId: number,
  version: number
) {
  await requestMassCasualtyJson<void>(
    context,
    `/triage/mass-casualty-events/${requirePositiveId(eventId, '群伤事件')}/coordinations/${requirePositiveId(coordinationId, '协调记录')}`,
    {method: 'DELETE', query: {version}}
  );
}
