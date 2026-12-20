import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createConditionRecord,
  createDrugRegistration,
  createHandoverRecord,
  createSystemAssessment,
  updateAdmissionAssessment,
  updateConditionRecord,
  updateDrugRegistration,
  updateHandoverRecord,
  updateSystemAssessment
} from '../src/modules/menu-manage-nursing/nursing-api.ts';
import {
  emptyNursingCreateForm,
  nursingCreateFields,
  nursingCreateHint,
  nursingCreatePayloadFields,
  nursingFormFromRecord,
  nursingRecordId,
  nursingRecordVersion,
  nursingUpdatePayloadFields,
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

test('nursing edit form restores stored aliases and keeps versioned ids', () => {
  const form = nursingFormFromRecord('condition', {sbpUpNbr: '120', sbpDownNbr: '80', tmpNbr: '36.6'});
  assert.equal(form.sbpupNbr, '120');
  assert.equal(form.sbpdownNbr, '80');
  assert.equal(nursingRecordId('condition', {bqhiSeq: 18, recordId: 9}), 18);
  assert.equal(nursingRecordVersion({version: 3}), 3);
  assert.equal(nursingRecordVersion({}), 0);
  assert.deepEqual(nursingUpdatePayloadFields({ypmc: ' 吗啡 ', ypgg: ''}), {ypmc: '吗啡', ypgg: ''});
});

test('nursing update puts versioned records to existing management resources', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{url: string; method: string; body: string}> = [];
  globalThis.fetch = (async (input, init) => {
    requests.push({
      url: String(input),
      method: String(init?.method || ''),
      body: String(init?.body || '')
    });
    return new Response(JSON.stringify({code: 200, data: {recordId: 9, version: 3}}), {
      status: 200,
      headers: {'Content-Type': 'application/json'}
    });
  }) as typeof fetch;
  try {
    await updateConditionRecord(context, 18, {emgSeq: 17, version: 2, fields: {tmpNbr: '36.7'}});
    await updateHandoverRecord(context, 19, {emgSeq: 17, version: 2, fields: {tempname: '住院交接单'}});
    await updateDrugRegistration(context, 20, {emgSeq: 17, version: 2, fields: {ypmc: '吗啡'}});
    await updateSystemAssessment(context, 21, {emgSeq: 17, version: 2, fields: {xtpgJlhz: '病情平稳'}});
    await updateAdmissionAssessment(context, 22, {emgSeq: 17, version: 2, fields: {diagnosis: '发热'}});
    assert.deepEqual(requests.map(item => item.method), ['PUT', 'PUT', 'PUT', 'PUT', 'PUT']);
    assert.match(requests[0].url, /\/nursing-management\/condition-records\/18$/);
    assert.match(requests[4].url, /\/nursing-management\/admission-assessments\/22$/);
    assert.equal(JSON.parse(requests[0].body).version, 2);
    await assert.rejects(
      () => updateConditionRecord(context, 18, {emgSeq: 17, fields: {tmpNbr: '36.7'}}),
      /version/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
