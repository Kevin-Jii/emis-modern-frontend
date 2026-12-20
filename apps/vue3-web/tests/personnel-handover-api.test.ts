import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPersonnelHandover,
  deletePersonnelHandover,
  getPersonnelHandover,
  listPersonnelHandovers
} from '../src/modules/menu-personnel-maintain/personnel-handover-api.ts';
import type {PersonnelMaintainApiContext} from '../src/modules/menu-personnel-maintain/personnel-maintain-api.ts';

const context: PersonnelMaintainApiContext = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'handover-token'
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({code: 200, data}), {
    status,
    headers: {'Content-Type': 'application/json'}
  });
}

test('doctor handover list uses jin-yun REST and date filters', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return jsonResponse({
      rows: [{jjid: 9, jiaoName: '张医生', jbhzrs: 2, version: 1}],
      total: 1,
      pageNum: 1,
      pageSize: 20,
      permissions: {query: true, create: true, update: true, delete: false}
    });
  }) as typeof fetch;
  try {
    const page = await listPersonnelHandovers(context, 'doctor', {
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      pageNum: 1,
      pageSize: 20
    });
    assert.match(requestUrl, /\/api\/v1\/projects\/42\/personnel\/jin-yun-emis-jj-ban-list/);
    assert.match(requestUrl, /startDate=2026-12-21/);
    assert.equal(page.rows[0]?.jjid, 9);
    assert.equal(page.permissions.create, true);
    assert.equal(page.permissions.delete, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('nurse handover detail and delete keep jjid and version', async () => {
  const originalFetch = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (input, init) => {
    urls.push(`${init?.method || 'GET'} ${String(input)}`);
    if (String(input).includes('jian-jie-ban-mx-by-jjid')) {
      return jsonResponse({
        jiaoJieBan: {jjid: 5, version: 3, jiaoName: '李护士', jieBanMxList: []},
        jieBanMxList: [{cstName: '患者甲', yscw: '01'}]
      });
    }
    return new Response(null, {status: 204});
  }) as typeof fetch;
  try {
    const detail = await getPersonnelHandover(context, 'nurse', 5);
    assert.equal(detail.jieBanMxList[0]?.cstName, '患者甲');
    await deletePersonnelHandover(context, 'nurse', 5, 3);
    assert.match(urls[0] || '', /GET .*\/personnel\/jian-jie-ban-mx-by-jjid\?jjid=5/);
    assert.match(urls[1] || '', /DELETE .*\/personnel\/emis-jj-ban\?jjid=5&version=3/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('document handover create posts nurse mutation payload', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let body = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    body = String(init?.body || '');
    return jsonResponse({jjid: 11, version: 1});
  }) as typeof fetch;
  try {
    await createPersonnelHandover(context, 'document', {
      jjid: 0,
      jobFlag: 1,
      outgoingEmployeeNumbers: [],
      successorEmployeeNumbers: ['N01'],
      fzrsTjms: '',
      announcements: '',
      details: [],
      version: 0
    });
    assert.match(requestUrl, /\/personnel\/emis-jj-ban$/);
    assert.match(body, /"successorEmployeeNumbers":\["N01"\]/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
