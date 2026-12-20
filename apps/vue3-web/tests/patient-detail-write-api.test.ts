import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPatientConsultation,
  createPatientHealthEducation,
  createPatientPrintJob,
  deletePatientHealthEducation,
  signPatient,
  updatePatientGreenChannel
} from '../src/modules/patient-detail/patient-detail-write-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'patient-token'
};

test('green channel update sends version and enabled flag', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body || '');
    return new Response(JSON.stringify({
      code: 200,
      data: {emgSeq: 17, version: 4, grnChl: '1'}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const patient = await updatePatientGreenChannel(context, 17, 3, true);
    assert.match(requestUrl, /\/api\/v1\/projects\/42\/patients\/17\/green-channel$/);
    assert.deepEqual(JSON.parse(requestBody), {version: 3, enabled: true});
    assert.equal(patient?.version, 4);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('health education create posts required education fields', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestMethod = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestMethod = String(init?.method || '');
    return new Response(JSON.stringify({
      code: 200,
      data: {eduSeq: 9, eduCont: '用药指导'}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const created = await createPatientHealthEducation(context, 17, {
      eduDat: '2026-12-21 09:00:00',
      eduCont: '用药指导',
      eduItem: '用药',
      eduObj: '患者',
      eduTime: '入院时',
      eduMethod: '口头',
      eduRes: '理解',
      eduOther: ''
    });
    assert.equal(requestMethod, 'POST');
    assert.match(requestUrl, /\/patients\/17\/health-education$/);
    assert.equal(created?.eduSeq, 9);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('health education delete requires version query', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(null, {status: 204});
  }) as typeof fetch;
  try {
    await deletePatientHealthEducation(context, 17, 9, 2);
    assert.match(requestUrl, /\/patients\/17\/health-education\/9\?version=2$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('consultation create posts department and timestamps', async () => {
  const originalFetch = globalThis.fetch;
  let requestBody = '';
  globalThis.fetch = (async (_input, init) => {
    requestBody = String(init?.body || '');
    return new Response(JSON.stringify({
      code: 200,
      data: {recordId: 5}
    }), {status: 201, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await createPatientConsultation(context, 17, {
      cstDat: '2026-12-21 10:00:00',
      hzfs: '科间',
      hzTopic: '明确诊断',
      cstDepCod: 'EK',
      cstDepName: '儿科',
      cstTzDat: '2026-12-21 09:50:00',
      cstComm: '',
      jbzdDes: '发热'
    });
    assert.equal(JSON.parse(requestBody).cstDepCod, 'EK');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('signature and print jobs use patient operation write REST', async () => {
  const originalFetch = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (input) => {
    urls.push(String(input));
    return new Response(JSON.stringify({
      code: 200,
      data: {version: 5, printJobId: 11, status: 'CREATED'}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    await signPatient(context, 17, 4, 'N001');
    await createPatientPrintJob(context, 17, 'WRISTBAND');
    assert.match(urls[0] || '', /\/patients\/17\/signature$/);
    assert.match(urls[1] || '', /\/patients\/17\/print-jobs$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
