import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPeriodontalChartPayload,
  decodePeriodontalChartPayload,
  encodePeriodontalChartPayload,
  renderPeriodontalChartHtml
} from '../src/modules/document-center/periodontal-chart.ts';

test('periodontal chart keeps tooth marks independent from surface selections', () => {
  const payload = createPeriodontalChartPayload({
    18: ['P', 'B'],
    31: ['L', 'D']
  }, ['11', '31']);
  const restored = decodePeriodontalChartPayload(encodePeriodontalChartPayload(payload));
  const teeth = new Map(restored.teeth.map(item => [item.tooth, item]));

  assert.equal(teeth.get('11')?.selected, true);
  assert.equal(teeth.get('18')?.selected, false);
  assert.deepEqual(teeth.get('18')?.surfaces, ['P', 'B']);
  assert.equal(teeth.get('31')?.selected, true);
  assert.deepEqual(teeth.get('31')?.surfaces, ['L', 'D']);
});

test('periodontal chart accepts legacy payloads without an explicit tooth mark', () => {
  const legacy = encodeURIComponent(JSON.stringify({
    schemaVersion: 1,
    type: 'periodontal-chart',
    patientName: '旧患者姓名',
    teeth: [{tooth: '18', surfaces: ['P', 'X']}]
  }));
  const restored = decodePeriodontalChartPayload(legacy);
  const tooth = restored.teeth.find(item => item.tooth === '18');

  assert.equal(tooth?.selected, true);
  assert.deepEqual(tooth?.surfaces, ['P']);
  assert.equal(renderPeriodontalChartHtml(restored).includes('旧患者姓名'), false);
});

test('periodontal chart renders printable upper and lower arches with orientation cues', () => {
  const html = renderPeriodontalChartHtml(createPeriodontalChartPayload({18: ['P']}, ['11', '31']));

  assert.equal((html.match(/<svg/g) || []).length, 32);
  assert.equal((html.match(/data-tooth-kind=/g) || []).length, 32);
  assert.equal((html.match(/患者右侧/g) || []).length, 2);
  assert.equal((html.match(/data-selected="true"/g) || []).length, 2);
  assert.match(html, /data-tooth="18" data-surface="P"/);
  assert.match(html, /data-tooth-kind="incisor"/);
  assert.match(html, /data-tooth-kind="canine"/);
  assert.match(html, /data-tooth-kind="premolar"/);
  assert.match(html, /data-tooth-kind="molar"/);
  assert.match(html, /translate\(40 64\) rotate\(180\)/);
  assert.match(html, /border-left:2px solid #52636e/);
  assert.equal(html.includes('<table'), false);
});
