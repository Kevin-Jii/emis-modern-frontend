import assert from 'node:assert/strict';
import test from 'node:test';
import {listPatientOrders, listPatientVisitHistory} from '../src/modules/patient-detail/patient-detail-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'patient-token'
};

test('patient history uses project patient history REST', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: [{emgSeq: 17, emgDat: '2026-12-21 08:00:00'}]
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const rows = await listPatientVisitHistory(context, 17);
    assert.match(requestUrl, /\/api\/v1\/projects\/42\/patients\/17\/history$/);
    assert.equal(rows[0]?.emgSeq, 17);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('patient orders read paged nurse records', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: {rows: [{orderName: '心电监护', status: 'PENDING'}], total: 1, pageNum: 1, pageSize: 50}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const rows = await listPatientOrders(context, 17);
    assert.match(requestUrl, /\/patients\/17\/orders\?/);
    assert.match(requestUrl, /pageSize=50/);
    assert.equal(rows[0]?.orderName, '心电监护');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
