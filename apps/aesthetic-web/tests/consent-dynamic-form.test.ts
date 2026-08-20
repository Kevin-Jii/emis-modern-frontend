import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_FORM_SETTINGS,
  type DynamicFormDefinition,
  type DynamicFormVersion
} from '@emis/dynamic-form-vue';
import {canonicalJson, resolvePublishedConsentForms} from '../src/consent-dynamic-form';

function form(status: DynamicFormDefinition['status'], publishedVersion: number | null, versions: DynamicFormVersion[]) {
  return {
    id: `form-${status}`,
    projectId: '',
    code: `CONSENT_${status.toUpperCase()}`,
    name: `${status} consent`,
    description: '',
    status,
    draftVersion: 3,
    publishedVersion,
    fields: [],
    settings: DEFAULT_FORM_SETTINGS,
    versions,
    createdAt: '',
    updatedAt: '',
    updatedBy: ''
  } as DynamicFormDefinition;
}

const version: DynamicFormVersion = {
  version: 2,
  note: 'published',
  publishedAt: '2026-08-16T00:00:00Z',
  publishedBy: 'tester',
  fields: [],
  settings: DEFAULT_FORM_SETTINGS
};

test('同意书始终读取最后发布版本并忽略未发布草稿和归档表单', () => {
  const resolved = resolvePublishedConsentForms([
    form('draft', 2, [version]),
    form('draft', null, []),
    form('archived', 2, [version])
  ]);
  assert.equal(resolved.length, 1);
  assert.equal(resolved[0]?.publishedVersion.version, 2);
  assert.equal(resolved[0]?.definition.status, 'published');
});

test('规范化 JSON 对对象键排序并保留数组顺序', () => {
  assert.equal(canonicalJson({z: 1, a: {d: 4, b: 2}, rows: [{y: 2, x: 1}]}), '{"a":{"b":2,"d":4},"rows":[{"x":1,"y":2}],"z":1}');
});
