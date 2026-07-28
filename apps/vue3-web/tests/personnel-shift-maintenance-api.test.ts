import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPersonnelShift,
  deletePersonnelShift,
  formatPersonnelShiftDuration,
  listPersonnelShifts,
  reorderPersonnelShifts,
  setPersonnelShiftState,
  updatePersonnelShift
} from '../src/modules/menu-personnel-maintain/personnel-shift-maintenance-api.ts';
import type {PersonnelMaintainApiContext} from '../src/modules/menu-personnel-maintain/personnel-maintain-api.ts';

const context: PersonnelMaintainApiContext = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'shift-token'
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({code: 200, data}), {
    status,
    headers: {'Content-Type': 'application/json'}
  });
}

test('personnel shift list sends supported filters and normalizes permissions', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return jsonResponse({
      rows: [{banciId: 7, banciName: '夜班', startBsz: '20:00', endBsz: '08:00'}],
      total: 1,
      pageNum: 2,
      pageSize: 50,
      permissions: {query: true, create: true, update: false, delete: true}
    });
  }) as typeof fetch;

  try {
    const result = await listPersonnelShifts(context, {
      banciName: '夜',
      useflag: 1,
      pageNum: 2,
      pageSize: 50
    });
    const url = new URL(requestUrl);
    assert.equal(url.pathname, '/api/v1/projects/42/personnel/jizhen-paiban-list');
    assert.equal(url.searchParams.get('banciName'), '夜');
    assert.equal(url.searchParams.get('useflag'), '1');
    assert.equal(url.searchParams.get('pageNum'), '2');
    assert.equal(url.searchParams.get('pageSize'), '50');
    assert.equal(new Headers(requestInit?.headers).get('Authorization'), 'Bearer shift-token');
    assert.equal(requestInit?.method, 'GET');
    assert.equal(result.rows[0]?.banciId, 7);
    assert.deepEqual(result.permissions, {query: true, create: true, update: false, delete: true});
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('personnel shift mutations preserve optimistic-lock versions', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{url: URL; method: string; body?: unknown}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({
      url: new URL(String(input)),
      method: init?.method || '',
      body: init?.body ? JSON.parse(String(init.body)) : undefined
    });
    if (init?.method === 'DELETE') return new Response(null, {status: 204});
    return jsonResponse({banciId: 9, version: 4}, init?.method === 'POST' ? 201 : 200);
  }) as typeof fetch;

  const baseInput = {
    banciName: '白班',
    startBsz: '08:00',
    endBsz: '16:00',
    qjColor: '#123456',
    bjColor: '#E8F4F7',
    typefaceSize: 14,
    bold: true,
    useflag: 0 as const
  };

  try {
    await createPersonnelShift(context, baseInput);
    await updatePersonnelShift(context, {...baseInput, banciId: 9, version: 3});
    await setPersonnelShiftState(context, {banciId: 9, useflag: 1, version: 4});
    await reorderPersonnelShifts(context, {banciId: 9, version: 5}, {banciId: 2, version: 8});
    await deletePersonnelShift(context, 9, 6);

    assert.deepEqual(requests.map(request => [request.method, request.url.pathname]), [
      ['POST', '/api/v1/projects/42/personnel/banci'],
      ['PUT', '/api/v1/projects/42/personnel/banci'],
      ['PUT', '/api/v1/projects/42/personnel/banci-use-flag'],
      ['PUT', '/api/v1/projects/42/personnel/banci-sort-num'],
      ['DELETE', '/api/v1/projects/42/personnel/banci']
    ]);
    assert.deepEqual(requests[1]?.body, {...baseInput, banciId: 9, version: 3});
    assert.deepEqual(requests[2]?.body, {banciId: 9, useflag: 1, version: 4});
    assert.deepEqual(requests[3]?.body, {
      banciId1: 9,
      banciId2: 2,
      version1: 5,
      version2: 8
    });
    assert.equal(requests[4]?.url.searchParams.get('banciId'), '9');
    assert.equal(requests[4]?.url.searchParams.get('version'), '6');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('personnel shift duration supports overnight shifts', () => {
  assert.equal(formatPersonnelShiftDuration('08:00', '16:00'), '8小时');
  assert.equal(formatPersonnelShiftDuration('20:00', '08:30'), '12小时30分钟');
  assert.equal(formatPersonnelShiftDuration('08:00', '08:00'), '');
  assert.equal(formatPersonnelShiftDuration('08:99', '16:00'), '');
});
