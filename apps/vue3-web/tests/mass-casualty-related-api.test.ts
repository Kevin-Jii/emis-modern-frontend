import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMassCasualtyCoordination,
  listMassCasualtyCoordinations
} from '../src/modules/triage/mass-casualty-coordinations-api.ts';
import {
  listMassCasualtyMembers,
  listMassCasualtyStatistics,
  registerMassCasualtyEmergencyMember,
  updateMassCasualtyMemberPrincipal
} from '../src/modules/triage/mass-casualty-members-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'triage-token'
};

test('mass casualty members list uses nested REST', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: {rows: [{id: 9, patientName: '张三', version: 1}], total: 1, pageNum: 1, pageSize: 20}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const page = await listMassCasualtyMembers(context, 7, {pageNum: 1, pageSize: 20});
    assert.match(requestUrl, /\/triage\/mass-casualty-events\/7\/members\?/);
    assert.equal(page.rows[0]?.patientName, '张三');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('mass casualty principal update patches memberId and version', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestMethod = '';
  let requestBody = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestMethod = String(init?.method || '');
    requestBody = String(init?.body || '');
    return new Response(JSON.stringify({
      code: 200,
      data: {id: 9, principalName: '李护士', version: 2}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const updated = await updateMassCasualtyMemberPrincipal(context, 7, 9, {principalName: '李护士', version: 1});
    assert.match(requestUrl, /\/members\/9$/);
    assert.equal(requestMethod, 'PATCH');
    assert.match(requestBody, /"principalName":"李护士"/);
    assert.equal(updated.version, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('mass casualty statistics reads project statistics REST', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: {rows: [{id: 3, eventName: '追尾', patientName: '王五'}], total: 1, pageNum: 1, pageSize: 20}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const page = await listMassCasualtyStatistics(context, {eventId: 7, pageNum: 1, pageSize: 20});
    assert.match(requestUrl, /\/triage\/mass-casualty-statistics\?/);
    assert.match(requestUrl, /eventId=7/);
    assert.equal(page.rows[0]?.eventName, '追尾');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('mass casualty emergency registration posts MPI HIS payload', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestMethod = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestMethod = String(init?.method || '');
    return new Response(JSON.stringify({
      code: 503,
      message: '外部系统不可用',
      errorCode: 'EXTERNAL_SYSTEM_UNAVAILABLE'
    }), {status: 503, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await assert.rejects(
      () => registerMassCasualtyEmergencyMember(context, 7, {
        visitCard: 'A001',
        patientName: '张三',
        sexCode: '1',
        ageValue: '32',
        ageUnitCode: 'Y',
        departmentCode: 'EK',
        temperature: '36.5'
      }),
      /外部系统不可用/
    );
    assert.match(requestUrl, /\/members\/emergency-registration$/);
    assert.equal(requestMethod, 'POST');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('mass casualty coordinations list and create nested REST', async () => {
  const originalFetch = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (input, init) => {
    urls.push(`${init?.method || 'GET'} ${String(input)}`);
    if ((init?.method || 'GET') === 'POST') {
      return new Response(JSON.stringify({
        code: 200,
        data: {id: 4, participantNames: '急诊科', version: 1}
      }), {status: 200, headers: {'Content-Type': 'application/json'}});
    }
    return new Response(JSON.stringify({
      code: 200,
      data: [{id: 4, participantTypeCodes: ['ED'], participantNames: '急诊科', version: 1}]
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const rows = await listMassCasualtyCoordinations(context, 7);
    const created = await createMassCasualtyCoordination(context, 7, {
      participantTypeCodes: ['ED'],
      participantNames: '急诊科',
      existingIssues: '',
      improvementSuggestions: ''
    });
    assert.equal(rows[0]?.participantNames, '急诊科');
    assert.equal(created.id, 4);
    assert.match(urls[0] || '', /GET .*\/mass-casualty-events\/7\/coordinations$/);
    assert.match(urls[1] || '', /POST .*\/mass-casualty-events\/7\/coordinations$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
