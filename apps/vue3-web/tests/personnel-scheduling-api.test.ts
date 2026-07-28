import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getPersonnelScheduleWeek,
  personnelScheduleWeekDates,
  savePersonnelScheduleWeek
} from '../src/modules/menu-personnel-maintain/personnel-scheduling-api.ts';
import type {PersonnelMaintainApiContext} from '../src/modules/menu-personnel-maintain/personnel-maintain-api.ts';

const context: PersonnelMaintainApiContext = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'schedule-token'
};

function jsonResponse(data: unknown) {
  return new Response(JSON.stringify({code: 200, data}), {
    status: 200,
    headers: {'Content-Type': 'application/json'}
  });
}

test('personnel schedule generates seven consecutive dates across month boundaries', () => {
  assert.deepEqual(personnelScheduleWeekDates('2026-07-27'), [
    '2026-07-27',
    '2026-07-28',
    '2026-07-29',
    '2026-07-30',
    '2026-07-31',
    '2026-08-01',
    '2026-08-02'
  ]);
});

test('personnel schedule loads the real weekly response and active shift dictionary', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{url: URL; authorization: string}> = [];
  globalThis.fetch = (async (input, init) => {
    const url = new URL(String(input));
    requests.push({
      url,
      authorization: new Headers(init?.headers).get('Authorization') || ''
    });
    if (url.pathname.endsWith('/personnel/jizhen-paiban-list')) {
      return jsonResponse({
        rows: [
          {banciId: 3, banciName: '白班', startBsz: '08:00', endBsz: '16:00', useflag: 1},
          {banciId: 8, banciName: '夜班', startBsz: '16:00', endBsz: '08:00', useflag: 1}
        ],
        total: 2,
        pageNum: 1,
        pageSize: 200
      });
    }
    return jsonResponse({
      weekDates: personnelScheduleWeekDates('2026-07-27'),
      permissions: {query: true, update: true},
      rows: [{
        staffId: 9,
        userId: 19,
        empid: 'N001',
        empname: '陈晓雯',
        cengji: 'N2',
        gongling: '5年',
        paiban: {
          '2026-07-27': 3,
          '2026-07-28': 8,
          '2026-07-29': null
        },
        versions: {
          '2026-07-27': 2,
          '2026-07-28': 4,
          '2026-07-29': 0
        }
      }]
    });
  }) as typeof fetch;

  try {
    const week = await getPersonnelScheduleWeek(context, '2026-07-27');
    const scheduleRequest = requests.find(request => request.url.pathname.endsWith('/personnel/pai-ban-by-date'));
    const shiftRequest = requests.find(request => request.url.pathname.endsWith('/personnel/jizhen-paiban-list'));
    assert.ok(scheduleRequest);
    assert.ok(shiftRequest);
    assert.equal(scheduleRequest.url.pathname, '/api/v1/projects/42/personnel/pai-ban-by-date');
    assert.equal(scheduleRequest.url.searchParams.get('weekDate'), personnelScheduleWeekDates('2026-07-27').join(','));
    assert.equal(scheduleRequest.url.searchParams.has('weekStart'), false);
    assert.equal(scheduleRequest.authorization, 'Bearer schedule-token');
    assert.equal(shiftRequest.url.searchParams.get('useflag'), '1');
    assert.equal(shiftRequest.url.searchParams.get('pageNum'), '1');
    assert.equal(shiftRequest.url.searchParams.get('pageSize'), '200');
    assert.equal(week.permissions.update, true);
    assert.deepEqual(week.shifts.map(shift => [shift.code, shift.category]), [
      ['3', 'day'],
      ['8', 'night']
    ]);
    assert.deepEqual(week.rows[0]?.assignments, {
      '2026-07-27': '3',
      '2026-07-28': '8'
    });
    assert.equal(week.rows[0]?.userId, 19);
    assert.equal(week.rows[0]?.hierarchy, 'N2');
    assert.equal(week.rows[0]?.seniority, '5年');
    assert.equal(week.rows[0]?.versions['2026-07-27'], 2);
    assert.equal(week.rows[0]?.versions['2026-08-02'], 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('personnel schedule save sends numeric shift IDs and every date version', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  let requestInit: RequestInit | undefined;
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    requestInit = init;
    return new Response(null, {status: 204});
  }) as typeof fetch;
  const weekDates = personnelScheduleWeekDates('2026-07-27');
  const paiban = Object.fromEntries(weekDates.map((date, index) => [date, index === 0 ? 3 : null]));
  const versions = Object.fromEntries(weekDates.map((date, index) => [date, index === 0 ? 2 : 0]));
  const input = {
    weekDates,
    rows: [{
      staffId: 9,
      userId: 19,
      empid: 'N001',
      empname: '陈晓雯',
      cengji: 'N2',
      gongling: '5年',
      paiban,
      versions
    }]
  };

  try {
    const result = await savePersonnelScheduleWeek(context, input);
    assert.equal(result, undefined);
    assert.equal(new URL(requestedUrl).pathname, '/api/v1/projects/42/personnel/update-pai-ban-by-date');
    assert.equal(requestInit?.method, 'PUT');
    assert.deepEqual(JSON.parse(String(requestInit?.body)), input);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
