import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fieldKeysInHtml, fieldNodeHtml, replaceFieldPlaceholdersInHtml
} from '../src/modules/document-center/document-field-node.ts';
import {diffDocumentHtml} from '../src/modules/document-center/document-revision.ts';
import type {DocumentFieldDef} from '../src/modules/document-center/document-schema.ts';

const fields: DocumentFieldDef[] = [
  {key: 'chief', label: '主诉', type: 'text', required: true},
  {key: 'pain', label: '疼痛程度', type: 'select', options: [{label: '轻度', value: 'mild'}]}
];

test('field node html carries data-field-key and blue placeholder/value', () => {
  const empty = fieldNodeHtml(fields[0]);
  assert.match(empty, /data-field-key="chief"/);
  assert.match(empty, /is-empty/);
  assert.match(empty, /\[主诉\]/);
  const filled = fieldNodeHtml(fields[0], '胸痛3天');
  assert.match(filled, /is-filled/);
  assert.match(filled, /胸痛3天/);
});

test('template placeholders convert to field nodes with backfilled values', () => {
  const html = replaceFieldPlaceholdersInHtml(
    '<p>主诉：{{field.chief}}，疼痛{{field.pain}}，未知{{field.unknown}}</p>',
    fields,
    {chief: '胸痛', pain: 'mild'}
  );
  assert.doesNotMatch(html, /\{\{field\./);
  assert.match(html, /data-field-key="chief"[^>]*>胸痛</);
  assert.match(html, /data-field-key="pain"[^>]*>轻度</);
  assert.match(html, /data-field-key="unknown"[^>]*>\[unknown\]</);
  assert.deepEqual(fieldKeysInHtml(html), ['chief', 'pain', 'unknown']);
});

test('revision diff marks insertions and deletions', () => {
  const html = diffDocumentHtml('<p>体温正常</p>', '<p>体温38.5℃</p>');
  assert.match(html, /emr-revision-ins/);
  assert.match(html, /emr-revision-del/);
});
