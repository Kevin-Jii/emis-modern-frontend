import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmergencyCoordinationRecord,
  listEmergencyCoordinationRecords,
  transitionEmergencyCoordinationRecord
} from '../src/modules/emergency-coordination/emergency-coordination-api.ts';
import {emergencyNextStatuses, emergencyWorkspaceByPath} from '../src/modules/emergency-coordination/emergency-coordination-contract.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'coordination-token'
};

test('patient flow list uses emergency coordination REST and keeps filters', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: {
        rows: [{recordId: 3, title: '胸痛流转', status: 'WAITING', emgSeq: 17, version: 1}],
        total: 1,
        pageNum: 1,
        pageSize: 20,
        permissions: {canQuery: true, canCreate: true, canUpdate: true}
      }
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const page = await listEmergencyCoordinationRecords(context, 'patient-flows', {
      keyword: '胸痛',
      status: 'WAITING',
      pageNum: 1,
      pageSize: 20
    });
    assert.match(requestUrl, /\/emergency-coordination\/patient-flows\?/);
    assert.match(requestUrl, /keyword=%E8%83%B8%E7%97%9B/);
    assert.match(requestUrl, /status=WAITING/);
    assert.equal(page.rows[0]?.title, '胸痛流转');
    assert.equal(page.permissions.canCreate, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('critical value create posts emgSeq and title', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body || '');
    return new Response(JSON.stringify({
      code: 200,
      data: {recordId: 8, title: '血钾危急值', status: 'NEW', version: 1}
    }), {status: 201, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await createEmergencyCoordinationRecord(context, 'critical-values', {
      emgSeq: 21,
      title: '血钾危急值',
      priority: 1,
      currentNode: '',
      location: '抢救室'
    });
    assert.match(requestUrl, /\/emergency-coordination\/critical-values$/);
    assert.match(requestBody, /"emgSeq":21/);
    assert.match(requestBody, /"title":"血钾危急值"/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('triage queue transition posts target status and version', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body || '');
    return new Response(JSON.stringify({
      code: 200,
      data: {recordId: 5, status: 'CALLED', version: 2}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await transitionEmergencyCoordinationRecord(context, 'triage-queue', 5, {
      targetStatus: 'CALLED',
      currentNode: '叫号',
      note: '一号窗',
      version: 1
    });
    assert.match(requestUrl, /\/triage-queue\/5\/transition$/);
    assert.match(requestBody, /"targetStatus":"CALLED"/);
    assert.match(requestBody, /"version":1/);
    assert.deepEqual(emergencyNextStatuses('TRIAGE_QUEUE', 'WAITING').map(item => item.value), ['CALLED', 'REASSESS_REQUIRED', 'CANCELLED']);
    assert.equal(emergencyWorkspaceByPath('/emergency/triage-queue')?.resource, 'triage-queue');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
