import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WorkstationPatientController,
  type WorkstationPatientDirectoryRow
} from '../src/components/workstation-patient-controller.ts';

const context = {
  apiBaseUrl: 'https://api.example.test/api',
  projectId: '12',
  accessToken: 'patient-token'
};

function createController() {
  return new WorkstationPatientController(context, {role: 'doctor', hospitalCode: 13});
}

async function withFetchMock(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
  run: () => Promise<void>
) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => (
    handler(String(input), init)
  )) as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {'Content-Type': 'application/json'}
  });
}

test('signature request sends selected project employee and concurrency version', async () => {
  await withFetchMock(async (url, init) => {
    assert.equal(url, 'https://api.example.test/api/v1/projects/12/patients/91/signature');
    assert.equal(init?.method, 'PUT');
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer patient-token');
    assert.deepEqual(JSON.parse(String(init?.body)), {version: 7, signerEmployeeNo: 'D001'});
    return jsonResponse({code: 200, data: {emgSeq: 91, version: 8}});
  }, async () => {
    const result = await createController().signPatient({emgSeq: 91, version: 7}, ' D001 ');
    assert.equal(result.version, 8);
  });
});

test('delete accepts a 204 response and carries version in the query', async () => {
  await withFetchMock(async (url, init) => {
    assert.equal(url, 'https://api.example.test/api/v1/projects/12/patients/32?version=4');
    assert.equal(init?.method, 'DELETE');
    return new Response(null, {status: 204});
  }, async () => {
    await createController().deletePatient({emgSeq: 32, version: 4});
  });
});

test('patient page keeps top-level pagination metadata', async () => {
  await withFetchMock(async (url) => {
    const request = new URL(url);
    assert.equal(request.searchParams.get('pageNum'), '1');
    assert.equal(request.searchParams.get('pageSize'), '15');
    return jsonResponse({
      code: 200,
      data: [{emgSeq: 1, cstNam: '张三'}],
      page: {total: 26, pageNum: 1, pageSize: 15}
    });
  }, async () => {
    const filters = createController().createDefaultFilters(new Date('2026-07-23T08:00:00'));
    const page = await createController().listPatients(filters);
    assert.equal(page.total, 26);
    assert.equal(page.rows[0]?.cstNam, '张三');
  });
});

test('green-channel update sends the current row version', async () => {
  await withFetchMock(async (_url, init) => {
    assert.deepEqual(JSON.parse(String(init?.body)), {version: 11, enabled: true});
    return jsonResponse({code: 200, data: {emgSeq: 8, version: 12, grnChl: '1'}});
  }, async () => {
    const result = await createController().updateGreenChannel({emgSeq: 8, version: 11}, true);
    assert.equal(result.version, 12);
  });
});

test('statistics detail export reads every backend page', async () => {
  const requestedPages: number[] = [];
  await withFetchMock(async (url) => {
    const request = new URL(url);
    const pageNum = Number(request.searchParams.get('pageNum'));
    requestedPages.push(pageNum);
    const count = pageNum === 1 ? 100 : 5;
    const offset = pageNum === 1 ? 0 : 100;
    const rows: WorkstationPatientDirectoryRow[] = Array.from({length: count}, (_, index) => ({
      emgSeq: offset + index + 1
    }));
    return jsonResponse({code: 200, data: {rows, total: 105}});
  }, async () => {
    const controller = createController();
    const filters = controller.createDefaultFilters(new Date('2026-07-23T08:00:00'));
    const rows = await controller.listAllPatients(filters);
    assert.equal(rows.length, 105);
    assert.deepEqual(requestedPages, [1, 2]);
  });
});

test('health-education catalog uses the project backend endpoint', async () => {
  await withFetchMock(async (url, init) => {
    assert.equal(url, 'https://api.example.test/api/v1/projects/12/patients/health-education/catalog');
    assert.equal(init?.method, 'GET');
    return jsonResponse({code: 200, data: {tree: [], options: {jydx: []}}});
  }, async () => {
    const catalog = await createController().healthEducationCatalog();
    assert.deepEqual(catalog.tree, []);
    assert.deepEqual(catalog.options.jydx, []);
  });
});

test('outcome history client only exposes read operations', () => {
  const controller = createController();

  assert.equal(typeof controller.listOutcomes, 'function');
  assert.equal('updateOutcomeTime' in controller, false);
  assert.equal('deleteOutcome' in controller, false);
});

test('patient operations stay enabled unless the persisted business state forbids them', () => {
  const controller = new WorkstationPatientController(context, {role: 'nurse', hospitalCode: 12});
  const actions = [...controller.directActions({emgSeq: 1}), ...controller.moreActions({emgSeq: 1})];

  assert.ok(actions.length > 8);
  assert.equal(actions.find(action => action.key === 'delete-patient')?.disabled, false);
  assert.equal(actions.find(action => action.key === 'nursing-management')?.disabled, false);
  assert.equal(actions.find(action => action.key === 'health-education')?.disabled, false);
  assert.equal(actions.find(action => action.key === 'medical-order-print')?.disabled, false);
  assert.equal(actions.find(action => action.key === 'sign-patient')?.disabled, false);

  const signedActions = controller.directActions({emgSeq: 2, shenqianr: 9});
  const sign = signedActions.find(action => action.key === 'sign-patient');
  assert.equal(sign?.disabled, true);
  assert.equal(sign?.reason, '当前患者已审签');
});

test('hospital 12 behavior is resolved through semantic workstation features', () => {
  const controller = new WorkstationPatientController(context, {role: 'nurse', hospitalCode: 12});
  const directKeys = controller.directActions({emgSeq: 1}).map(action => action.key);
  const moreKeys = controller.moreActions({emgSeq: 1}).map(action => action.key);

  assert.equal(controller.features().directory.preliminaryDiagnosisLabel, '主诉');
  assert.equal(controller.features().outcome.showRemark, true);
  assert.ok(directKeys.includes('nursing-management'));
  assert.ok(moreKeys.includes('outcome-register'));
  assert.ok(moreKeys.includes('outcome-record'));
  assert.equal(moreKeys.includes('nursing-management'), false);
});

test('hospital 13 keeps primary actions and specialist operations in the more menu', () => {
  const controller = new WorkstationPatientController(context, {role: 'doctor', hospitalCode: 13});
  const moreKeys = controller.moreActions({emgSeq: 1, grnChl: '0'}).map(action => action.key);

  assert.deepEqual(controller.directActions({emgSeq: 1}), []);
  assert.deepEqual(moreKeys.slice(0, 5), [
    'order-entry',
    'edit-information',
    'delete-patient',
    'sign-patient',
    'nursing-management'
  ]);
  assert.ok(moreKeys.includes('green-channel'));
  assert.ok(moreKeys.includes('visit-history'));
});

test('hospital 14 column and action differences come from one variant', () => {
  const controller = new WorkstationPatientController(context, {role: 'nurse', hospitalCode: 14});
  const columns = controller.patientColumns();
  const moreKeys = controller.moreActions({emgSeq: 1}).map(action => action.key);

  assert.ok(columns.some(column => column.key === 'binganhao'));
  assert.ok(columns.some(column => column.key === 'lssyFlag'));
  assert.equal(columns.some(column => column.key === 'vstCad'), false);
  assert.equal(columns.some(column => column.key === 'modUsrNam'), false);
  assert.ok(moreKeys.includes('exam-results'));
});
