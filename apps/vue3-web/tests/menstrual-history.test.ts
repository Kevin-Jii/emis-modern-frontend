import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MENSTRUAL_HISTORY_TEXT_LIMIT,
  createMenstrualHistoryPayload,
  decodeMenstrualHistoryPayload,
  encodeMenstrualHistoryPayload,
  isEmptyMenstrualHistoryPayload,
  normalizeMenstrualHistoryPayload,
  renderMenstrualHistoryHtml,
  renderMenstrualHistorySvg
} from '../src/modules/document-center/menstrual-history.ts';
import {sanitizeDocumentHtml} from '../src/modules/document-center/document-rendering.ts';

test('menstrual history strictly normalizes its four positional values', () => {
  const normalized = normalizeMenstrualHistoryPayload({
    schemaVersion: 99,
    type: 'other',
    top: '  初潮\n14岁  ',
    right: 28,
    bottom: true,
    left: `末次月经\u0000${'经'.repeat(MENSTRUAL_HISTORY_TEXT_LIMIT + 5)}`,
    ignored: '不会保留'
  });

  assert.deepEqual(normalized, {
    schemaVersion: 1,
    type: 'menstrual-history',
    top: '初潮 14岁',
    right: '28',
    bottom: '',
    left: `末次月经 ${'经'.repeat(MENSTRUAL_HISTORY_TEXT_LIMIT - 5)}`
  });
  assert.equal(Array.from(normalized.left).length, MENSTRUAL_HISTORY_TEXT_LIMIT);
  assert.equal(isEmptyMenstrualHistoryPayload(normalized), false);
  assert.equal(isEmptyMenstrualHistoryPayload(null), true);
});

test('menstrual history base64 round trips Chinese text as UTF-8', () => {
  const payload = createMenstrualHistoryPayload({
    top: '初潮14岁',
    right: '周期28天',
    bottom: '经期5天',
    left: '末次月经2026年7月27日'
  });
  const encoded = encodeMenstrualHistoryPayload(payload);

  assert.match(encoded, /^[A-Za-z0-9+/]+={0,2}$/);
  assert.deepEqual(decodeMenstrualHistoryPayload(encoded), payload);
});

test('menstrual history decoder rejects malformed or unrelated payloads', () => {
  const unrelated = Buffer.from(JSON.stringify({
    schemaVersion: 1,
    type: 'periodontal-chart',
    top: '不应接受'
  }), 'utf8').toString('base64');

  assert.equal(isEmptyMenstrualHistoryPayload(decodeMenstrualHistoryPayload('not base64')), true);
  assert.equal(isEmptyMenstrualHistoryPayload(decodeMenstrualHistoryPayload('Zh==')), true);
  assert.equal(isEmptyMenstrualHistoryPayload(decodeMenstrualHistoryPayload(unrelated)), true);
});

test('menstrual history renders printable SVG and sanitizer-friendly HTML', () => {
  const payload = createMenstrualHistoryPayload({
    top: '初潮<14>',
    right: '28&30天',
    bottom: '5天',
    left: '末次月经'
  });
  const svg = renderMenstrualHistorySvg(payload);
  const html = renderMenstrualHistoryHtml(payload);
  const sanitized = sanitizeDocumentHtml(html);
  const encoded = html.match(/data-menstrual-history="([^"]+)"/)?.[1] || '';

  assert.match(svg, /^<svg data-menstrual-history=/);
  assert.match(svg, /viewBox="0 0 240 128"/);
  assert.match(svg, /初潮&lt;14&gt;/);
  assert.match(html, /^<figure data-menstrual-history=/);
  assert.match(html, /contenteditable="false"/);
  assert.match(html, /break-inside:avoid/);
  assert.match(html, /data-menstrual-position="top"/);
  assert.match(html, /data-menstrual-position="right"/);
  assert.match(html, /data-menstrual-position="bottom"/);
  assert.match(html, /data-menstrual-position="left"/);
  assert.match(html, /初潮&lt;14&gt;/);
  assert.equal(html.includes('初潮<14>'), false);
  assert.match(sanitized, /data-menstrual-history=/);
  assert.match(sanitized, /data-menstrual-position="top"/);
  assert.match(sanitized, /<path/);
  assert.match(sanitized, /初潮&lt;14&gt;/);
  assert.deepEqual(decodeMenstrualHistoryPayload(encoded), payload);
});
