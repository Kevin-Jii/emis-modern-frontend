import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getPersonnelScheduleWeek,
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

test('personnel schedule loads a week and normalizes rows, shifts and permissions', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  let authorization = '';
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    authorization = new Headers(init?.headers).get('Authorization') || '';
    return jsonResponse({
      weekStart: '2026-07-27',
      version: 6,
      permissions: {query: true, update: true},
      shifts: [
        {shiftCode: 'DAY', shiftName: '白班', startTime: '08:00', endTime: '16:00'},
        {shiftCode: 'NIGHT', shiftName: '夜班', startTime: '16:00', endTime: '08:00'}
      ],
      rows: [{
        staffId: 9,
        empId: 'N001',
        empName: '陈晓雯',
        departmentName: '急诊护理单元',
        position: '责任护士',
        version: 3,
        assignments: [
          {date: '2026-07-27', shiftCode: 'DAY', shiftName: '白班'},
          {date: '2026-07-28', shiftCode: 'NIGHT', shiftName: '夜班'}
        ]
      }]
    });
  }) as typeof fetch;

  try {
    const week = await getPersonnelScheduleWeek(context, '2026-07-27');
    const url = new URL(requestedUrl);
    assert.equal(url.pathname, '/api/v1/projects/42/personnel/pai-ban-by-date');
    assert.equal(url.searchParams.get('weekStart'), '2026-07-27');
    assert.equal(authorization, 'Bearer schedule-token');
    assert.equal(week.version, 6);
    assert.equal(week.permissions.update, true);
    assert.equal(week.shifts[0]?.category, 'day');
    assert.equal(week.shifts[1]?.category, 'night');
    assert.deepEqual(week.rows[0]?.assignments, {
      '2026-07-27': 'DAY',
      '2026-07-28': 'NIGHT'
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('personnel schedule keeps legacy object assignment maps and derives missing shifts', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => jsonResponse({
    records: [{
      id: 11,
      employeeNumber: 'N002',
      employeeName: '周雨晴',
      deptName: '留观护理单元',
      schedule: {
        '2026-07-27': {code: 'REST', name: '休息'},
        '2026-07-28': 'DAY'
      }
    }]
  })) as typeof fetch;

  try {
    const week = await getPersonnelScheduleWeek(context, '2026-07-27');
    assert.equal(week.rows[0]?.empName, '周雨晴');
    assert.equal(week.rows[0]?.assignments['2026-07-27'], 'REST');
    assert.equal(week.rows[0]?.assignments['2026-07-28'], 'DAY');
    assert.deepEqual(week.shifts.map(shift => [shift.code, shift.category]), [
      ['REST', 'rest'],
      ['DAY', 'day']
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('personnel schedule save sends the reviewed project resource payload', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  let requestInit: RequestInit | undefined;
  globalThis.fetch = (async (input, init) => {
    requestedUrl = String(input);
    requestInit = init;
    return new Response(null, {status: 204});
  }) as typeof fetch;

  try {
    const result = await savePersonnelScheduleWeek(context, {
      weekStart: '2026-07-27',
      version: 4,
      rows: [{
        staffId: 9,
        empId: 'N001',
        version: 3,
        assignments: [{date: '2026-07-27', shiftCode: 'DAY', shiftName: '白班', note: ''}]
      }]
    });
    assert.equal(result, undefined);
    assert.equal(new URL(requestedUrl).pathname, '/api/v1/projects/42/personnel/update-pai-ban-by-date');
    assert.equal(requestInit?.method, 'PUT');
    assert.deepEqual(JSON.parse(String(requestInit?.body)), {
      weekStart: '2026-07-27',
      version: 4,
      rows: [{
        staffId: 9,
        empId: 'N001',
        version: 3,
        assignments: [{date: '2026-07-27', shiftCode: 'DAY', shiftName: '白班', note: ''}]
      }]
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
