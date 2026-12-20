import assert from 'node:assert/strict';
import test from 'node:test';
import {getPatientListStatistics} from '../src/modules/patient-list/patient-list-statistics-api.ts';

test('patient statistics uses project statistics REST and current filters', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: {
        total: 12,
        signed: 5,
        unsigned: 7,
        over72Hours: 2,
        types: [{code: '11', name: '留观', count: 4}]
      }
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const statistics = await getPatientListStatistics({
      apiBaseUrl: 'https://emis.example.test/api/',
      projectId: '42',
      accessToken: 'patient-token'
    }, new URLSearchParams({cstNam: '张三', pageNum: '1'}));
    assert.match(requestUrl, /\/api\/v1\/projects\/42\/patients\/statistics\?/);
    assert.match(requestUrl, /cstNam=/);
    assert.equal(statistics.total, 12);
    assert.equal(statistics.types[0]?.name, '留观');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
