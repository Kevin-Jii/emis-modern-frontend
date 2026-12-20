import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createConditionRecord,
  createDrugRegistration,
  createHandoverRecord,
  createSystemAssessment
} from '../src/modules/menu-manage-nursing/nursing-api.ts';
import {
  emptyNursingCreateForm,
  nursingCreateFields,
  nursingCreateHint,
  nursingCreatePayloadFields,
  validateNursingCreateForm
} from '../src/modules/menu-manage-nursing/nursing-record-create.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'nursing-token'
};

test('nursing create validation keeps existing list fields', () => {
  assert.equal(validateNursingCreateForm('condition', emptyNursingCreateForm('condition')), '病情护理记录至少需要一项生命体征或护理观察');
  assert.equal(validateNursingCreateForm('condition', {...emptyNursingCreateForm('condition'), tmpNbr: '36.6'}), '');
  assert.equal(validateNursingCreateForm('drug', emptyNursingCreateForm('drug')), '药品名称不能为空');
  assert.equal(validateNursingCreateForm('handover', {...emptyNursingCreateForm('handover'), tempname: '住院交接单'}), '');
  assert.equal(validateNursingCreateForm('system', {...emptyNursingCreateForm('system'), xtpgJlhz: '病情平稳'}), '');
  assert.deepEqual(nursingCreatePayloadFields({ypmc: ' 吗啡 ', ypgg: ''}), {ypmc: '吗啡'});
  assert.equal(nursingCreateFields('condition').some(field => field.key === 'hlDate' && field.type === 'datetime'), true);
  assert.match(nursingCreateHint('condition'), /生命体征/);
});

test('nursing create posts to existing management resources', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{url: string; method: string; body: string}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({
      url: String(input),
      method: String(init?.method || ''),
      body: String(init?.body || '')
    });
    return new Response(JSON.stringify({code: 200, data: {recordId: 9}}), {
      status: 201,
      headers: {'Content-Type': 'application/json'}
    });
  }) as typeof fetch;
  try {
    await createConditionRecord(context, {emgSeq: 17, fields: {tmpNbr: '36.6'}});
    await createHandoverRecord(context, {emgSeq: 17, fields: {tempname: '住院交接单'}});
    await createDrugRegistration(context, {emgSeq: 17, fields: {ypmc: '吗啡'}});
    await createSystemAssessment(context, {emgSeq: 17, fields: {xtpgJlhz: '病情平稳'}});
    assert.deepEqual(requests.map(item => item.method), ['POST', 'POST', 'POST', 'POST']);
    assert.match(requests[0].url, /\/nursing-management\/condition-records$/);
    assert.match(requests[1].url, /\/nursing-management\/handover-records$/);
    assert.match(requests[2].url, /\/nursing-management\/drug-registrations$/);
    assert.match(requests[3].url, /\/nursing-management\/system-assessments$/);
    assert.equal(JSON.parse(requests[0].body).emgSeq, 17);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
