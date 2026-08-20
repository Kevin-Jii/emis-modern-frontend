import assert from 'node:assert/strict';
import test from 'node:test';
import admissionNursingAssessmentTemplate from '../../../docs/dynamic-forms/admission-nursing-assessment-form.json';
import nursingConditionRecordTemplate from '../../../docs/dynamic-forms/nursing-condition-record-form.json';
import {
  ADMISSION_NURSING_ASSESSMENT_FORM_CODE,
  admissionNursingAssessmentForm,
  mapAdmissionAssessmentRecord,
  resolvePublishedAdmissionAssessmentForm
} from '../src/modules/menu-manage-nursing/admission-assessment-form';
import {
  createRemoteDynamicFormRepository,
  createField,
  flattenFormFields,
  normalizeFormField,
  normalizeFormFields,
  formToRuntimeSchema,
  type DynamicFormDefinition,
  type DynamicFormField
} from '@emis/dynamic-form-vue/core';

test('remote dynamic form repository uses the global definition endpoint', async () => {
  const originalFetch = globalThis.fetch;
  const requests: string[] = [];
  globalThis.fetch = (async input => {
    requests.push(String(input));
    return new Response(JSON.stringify({code: 200, data: []}), {
      status: 200,
      headers: {'Content-Type': 'application/json'}
    });
  }) as typeof fetch;

  try {
    const repository = createRemoteDynamicFormRepository({apiBaseUrl: '/api', accessToken: 'test-token'});
    await repository.list();
    assert.deepEqual(requests, ['/api/v1/dynamic-forms']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('nursing condition record template is importable and has valid linkage references', () => {
  assert.equal(nursingConditionRecordTemplate.code, 'EMERGENCY_NURSING_CONDITION_RECORD');
  assert.equal(nursingConditionRecordTemplate.settings.permissionModule, 'NURSING_CONDITION_RECORD');

  const normalizedFields = normalizeFormFields(
    nursingConditionRecordTemplate.fields as unknown as DynamicFormField[]
  );
  const flattenedFields = flattenFormFields(normalizedFields);
  const inputFields = flattenedFields.filter(field => !['section', 'divider', 'layout'].includes(field.type));
  const fieldKeys = inputFields.map(field => field.key);
  const fieldIds = flattenedFields.map(field => field.id);

  assert.ok(inputFields.length >= 40, 'the template should cover the main legacy nursing record fields');
  assert.equal(new Set(fieldKeys).size, fieldKeys.length, 'input field keys must be unique');
  assert.equal(new Set(fieldIds).size, fieldIds.length, 'field ids must be unique');

  const availableKeys = new Set(fieldKeys);
  for (const field of inputFields) {
    if (!field.visibility.enabled) continue;
    assert.ok(
      availableKeys.has(field.visibility.fieldKey),
      `${field.key} references missing visibility field ${field.visibility.fieldKey}`
    );
  }

  for (const requiredKey of [
    'recordedAt',
    'temperature',
    'heartRate',
    'systolicPressure',
    'oxygenSaturation',
    'conditionObservation',
    'nursingMeasures',
    'effectEvaluation',
    'finalConfirmation'
  ]) {
    assert.ok(availableKeys.has(requiredKey), `missing expected nursing field ${requiredKey}`);
  }
});

test('admission nursing assessment template is importable and has valid linkage references', () => {
  assert.equal(admissionNursingAssessmentTemplate.code, 'ADMISSION_NURSING_ASSESSMENT');
  assert.equal(admissionNursingAssessmentForm.settings.permissionModule, 'NURSING_SHEET_ASSESSMENT');

  const flattenedFields = flattenFormFields(admissionNursingAssessmentForm.fields);
  const inputFields = flattenedFields.filter(field => !['section', 'divider', 'layout'].includes(field.type));
  const fieldKeys = inputFields.map(field => field.key);
  const fieldIds = flattenedFields.map(field => field.id);

  assert.ok(inputFields.length >= 60, 'the template should cover the main legacy admission assessment fields');
  assert.equal(new Set(fieldKeys).size, fieldKeys.length, 'input field keys must be unique');
  assert.equal(new Set(fieldIds).size, fieldIds.length, 'field ids must be unique');

  const availableKeys = new Set(fieldKeys);
  for (const field of inputFields) {
    if (!field.visibility.enabled) continue;
    assert.ok(
      availableKeys.has(field.visibility.fieldKey),
      `${field.key} references missing visibility field ${field.visibility.fieldKey}`
    );
  }

  for (const requiredKey of [
    'homeDate',
    'hlzdms',
    'tmpNbr',
    'bradenScore',
    'painScore',
    'qdCod',
    'caseHis',
    'createName',
    'finalConfirmation'
  ]) {
    assert.ok(availableKeys.has(requiredKey), `missing expected admission field ${requiredKey}`);
  }
});

test('legacy admission assessment records hydrate dynamic form values', () => {
  const values = mapAdmissionAssessmentRecord({
    RSSJ: '2026-07-27 08:30:00',
    RYHLPG: {
      tmpNbr: '36.8',
      hrtRte: 88,
      qdCod: '1,4',
      hxCod: ['1', '7'],
      pfCod: '["1","11"]',
      createName: '',
      pfjl: JSON.stringify({
        score_BradenQs: '18分',
        score_DD: '25分',
        score_TT: '6分'
      })
    }
  }, '张护士');

  assert.equal(values.homeDate, '2026-07-27 08:30:00');
  assert.equal(values.tmpNbr, 36.8);
  assert.equal(values.hrtRte, 88);
  assert.deepEqual(values.qdCod, ['1', '4']);
  assert.deepEqual(values.hxCod, ['1', '7']);
  assert.deepEqual(values.pfCod, ['1', '11']);
  assert.equal(values.bradenScore, 18);
  assert.equal(values.fallRiskScore, 25);
  assert.equal(values.painScore, 6);
  assert.equal(values.createName, '张护士');
});

test('admission assessment runtime resolves the configured published version by code', () => {
  const publishedField = createField('number', 0);
  publishedField.key = 'customScore';
  publishedField.label = '自定义评分';
  const draftField = createField('text', 0);
  draftField.key = 'draftOnly';
  draftField.label = '未发布字段';
  const remoteForm: DynamicFormDefinition = {
    ...admissionNursingAssessmentForm,
    id: 'remote_admission_assessment',
    projectId: '1',
    status: 'draft',
    draftVersion: 3,
    publishedVersion: 2,
    fields: [draftField],
    versions: [{
      version: 2,
      note: '护理评估发布版',
      publishedAt: '2026-07-29T08:00:00.000Z',
      publishedBy: '系统管理员',
      fields: [publishedField],
      settings: {...admissionNursingAssessmentForm.settings, columns: 4}
    }]
  };

  const resolved = resolvePublishedAdmissionAssessmentForm([
    {...admissionNursingAssessmentForm, id: 'other_form', code: 'OTHER_FORM'},
    remoteForm
  ]);
  const values = mapAdmissionAssessmentRecord({customScore: '8', draftOnly: '不可见'}, '张护士', resolved);

  assert.equal(resolved.id, 'remote_admission_assessment');
  assert.equal(resolved.status, 'published');
  assert.equal(resolved.settings.columns, 4);
  assert.deepEqual(resolved.fields.map(field => field.key), ['customScore']);
  assert.equal(values.customScore, 8);
  assert.equal('draftOnly' in values, false);
  assert.equal('createName' in values, false);
});

test('admission assessment runtime reports missing and unpublished form definitions', () => {
  assert.throws(
    () => resolvePublishedAdmissionAssessmentForm([]),
    new RegExp(`未找到动态表单 ${ADMISSION_NURSING_ASSESSMENT_FORM_CODE}`)
  );
  assert.throws(
    () => resolvePublishedAdmissionAssessmentForm([{
      ...admissionNursingAssessmentForm,
      id: 'unpublished_admission_assessment',
      publishedVersion: null,
      versions: []
    }]),
    /尚未发布/
  );
});

test('advanced dynamic fields keep table, score, signature and API lookup contracts', () => {
  const table = createField('table', 0);
  const score = createField('score', 1);
  const facial = createField('face-score', 2);
  const search = createField('search-input', 3);
  const signature = createField('signature', 4);
  search.search = {...search.search!, url: '/v1/projects/{projectId}/patients', minChars: 0, debounceMs: 0};
  signature.signature = {...signature.signature!, width: 960, height: 280, penColor: '#123456', lineWidth: 5};

  const normalizedSearch = normalizeFormField(search);
  assert.equal(table.table?.columns.length, 2);
  assert.deepEqual(table.defaultValue, []);
  assert.equal(score.score?.max, 10);
  assert.equal(facial.score?.max, 10);
  assert.equal(signature.defaultValue, '');
  assert.deepEqual(signature.signature, {width: 960, height: 280, penColor: '#123456', lineWidth: 5});
  assert.equal(normalizedSearch.search?.minChars, 0);
  assert.equal(normalizedSearch.search?.debounceMs, 0);

  const schema = formToRuntimeSchema({
    ...admissionNursingAssessmentForm,
    id: 'advanced-fields-test',
    fields: [table, score, facial, normalizedSearch, signature]
  });
  const widgets = schema.application.pages[0]!.layout.children;
  assert.deepEqual(widgets.map(widget => widget.type), ['form.table', 'form.score', 'form.face-score', 'form.search-input', 'form.signature']);
  assert.equal(widgets[0]!.props.table.columns.length, 2);
  assert.equal(widgets[3]!.props.search.url, '/v1/projects/{projectId}/patients');
  assert.equal(widgets[4]!.props.signature.penColor, '#123456');
});
