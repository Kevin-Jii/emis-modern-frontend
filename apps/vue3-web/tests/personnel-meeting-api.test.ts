import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deletePersonnelMorningMeeting,
  listPersonnelMorningMeetings,
  savePersonnelMorningMeeting
} from '../src/modules/menu-personnel-maintain/personnel-meeting-api.ts';
import type {PersonnelMaintainApiContext} from '../src/modules/menu-personnel-maintain/personnel-maintain-api.ts';

const context: PersonnelMaintainApiContext = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'meeting-token'
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({code: 200, data}), {
    status,
    headers: {'Content-Type': 'application/json'}
  });
}

test('morning meeting list sends date and patient filters', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return jsonResponse({
      rows: [{id: 3, cstNam: '患者乙', bedNum: '08', version: 2}],
      total: 1,
      pageNum: 1,
      pageSize: 20,
      permissions: {query: true, create: false, update: true, delete: true}
    });
  }) as typeof fetch;
  try {
    const page = await listPersonnelMorningMeetings(context, {
      beginDate: '2026-12-21',
      cstNam: '患者乙',
      bedPlace: '291',
      pageNum: 1,
      pageSize: 20
    });
    assert.match(requestUrl, /\/personnel\/chjj-inf-by-time/);
    assert.match(requestUrl, /beginDate=2026-12-21/);
    assert.match(requestUrl, /bedPlace=291/);
    assert.equal(page.rows[0]?.cstNam, '患者乙');
    assert.equal(page.permissions.create, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('morning meeting save and delete use versioned REST', async () => {
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (input, init) => {
    calls.push(`${init?.method || 'GET'} ${String(input)}`);
    if ((init?.method || 'GET') === 'DELETE') return new Response(null, {status: 204});
    return jsonResponse({id: 3, version: 3, cstNam: '患者乙'});
  }) as typeof fetch;
  try {
    await savePersonnelMorningMeeting(context, {
      id: 3,
      meetingDate: '2026-12-21',
      sourceReference: 'manual-1',
      emgSeq: 0,
      vstCad: '',
      bedNum: '08',
      bedPlace: '291',
      cstNam: '患者乙',
      cstSex: '',
      cstAge: '',
      ryDate: '',
      rqDate: '',
      hzzd: '',
      preDgnCod: '',
      ycxm: '发热',
      bqbh: '',
      jjcs: '',
      zdnr: '',
      version: 2
    });
    await deletePersonnelMorningMeeting(context, 3, 3);
    assert.match(calls[0] || '', /POST .*\/personnel\/save-morning-meeting-api/);
    assert.match(calls[1] || '', /DELETE .*\/personnel\/delete-morning-meeting-api\?id=3&version=3/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
