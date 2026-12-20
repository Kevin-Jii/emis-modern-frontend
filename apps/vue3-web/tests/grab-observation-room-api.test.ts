import assert from 'node:assert/strict';
import test from 'node:test';
import {listGrabPatients} from '../src/modules/menu_grab_observation_room/grab-observation-room-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'grab-token'
};

test('grab patient list uses project patients REST and keeps filters', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestMethod = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestMethod = String(init?.method || 'GET');
    return new Response(JSON.stringify({
      code: 200,
      data: {rows: [{emgSeq: 9, cstNam: '患者甲'}], total: 1, pageNum: 1, pageSize: 20}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const page = await listGrabPatients(context, {
      pageNum: 1,
      pageSize: 20,
      startTime: '2026-12-19',
      endTime: '2026-12-21',
      cstNam: '患者甲',
      usingBed: true
    });
    assert.equal(requestMethod, 'GET');
    assert.match(requestUrl, /\/api\/v1\/projects\/42\/patients\?/);
    assert.match(requestUrl, /startTime=2026-12-19/);
    assert.match(requestUrl, /cstNam=/);
    assert.match(requestUrl, /usingBed=1/);
    assert.equal(page.rows[0]?.emgSeq, 9);
    assert.equal(page.total, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
