import assert from 'node:assert/strict';
import test from 'node:test';
import {createMedication, listMedications} from '../src/modules/medication-manage/medication-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'medication-token'
};

test('medication list uses admin medications resource and project scope', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  globalThis.fetch = (async (input) => {
    requestUrl = String(input);
    return new Response(JSON.stringify({
      code: 200,
      data: [{medication_id: 7, project_id: 42, drug_code: 'YP001', drug_name: '氯化钠', status: '0'}]
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const rows = await listMedications(context);
    assert.match(requestUrl, /\/api\/v1\/admin\/medications\?projectId=42/);
    assert.equal(rows[0]?.drugCode, 'YP001');
    assert.equal(rows[0]?.medicationId, 7);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('medication create posts project scoped payload', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestBody = '';
  globalThis.fetch = (async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body || '');
    return new Response(JSON.stringify({code: 200, data: {id: 8}}), {
      status: 200,
      headers: {'Content-Type': 'application/json'}
    });
  }) as typeof fetch;
  try {
    await createMedication(context, {
      drugCode: 'YP002',
      drugName: '葡萄糖',
      genericName: '',
      pinyinCode: '',
      specification: '',
      dosageForm: '',
      unit: '',
      manufacturer: '',
      approvalNumber: '',
      category: '',
      status: '0',
      remark: ''
    });
    assert.match(requestUrl, /\/api\/v1\/admin\/medications\?projectId=42/);
    assert.match(requestBody, /"drugCode":"YP002"/);
    assert.match(requestBody, /"projectId":42/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
