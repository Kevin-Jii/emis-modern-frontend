import assert from 'node:assert/strict';
import test from 'node:test';
import {
  listWaitingPatients,
  type ObservationPatientQuery,
  type ObservationRoomApiContext
} from '../src/modules/menu_room_observation/observation-room-api';
import {createEmptyPreTriageForm} from '../src/modules/pre-triage/pre-triage-form';

test('新预检登记必须明确选择病人去向', () => {
  assert.equal(createEmptyPreTriageForm().cstDspCod, '');
});

test('待分配患者请求提交页面全部筛选条件和真实分页', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  let requestedUrl = '';
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {location: {origin: 'http://localhost'}}
  });
  globalThis.fetch = (async input => {
    requestedUrl = String(input);
    return new Response(JSON.stringify({code: 200, data: {rows: [], total: 0}}), {
      status: 200,
      headers: {'Content-Type': 'application/json'}
    });
  }) as typeof fetch;

  try {
    const context: ObservationRoomApiContext = {
      apiBaseUrl: '/api', projectId: '12', accessToken: 'test-token'
    };
    const query: ObservationPatientQuery = {
      pageNum: 3,
      pageSize: 100,
      startTime: '2026-07-01',
      endTime: '2026-07-31',
      cstNam: '张三',
      vstCad: 'V001',
      cstDspCod: '11',
      emgDepCod: '2',
      usingBed: true,
      noWriteWs: true,
      shenqianStatus: '1',
      emgFkCode: 'EMERGENCY'
    };
    await listWaitingPatients(context, query);

    const url = new URL(requestedUrl);
    assert.equal(url.pathname, '/api/v1/projects/12/room-observation/waiting-patients');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      pageNum: '3',
      pageSize: '100',
      startTime: '2026-07-01',
      endTime: '2026-07-31',
      cstNam: '张三',
      vstCad: 'V001',
      cstDspCod: '11',
      emgDepCod: '2',
      usingBed: '1',
      noWriteWs: '1',
      shenqianStatus: '1',
      emgFkCode: 'EMERGENCY'
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
