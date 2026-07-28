import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmptyPeriodontalChartPayload,
  createPeriodontalChartPayload,
  decodePeriodontalChartPayload,
  encodePeriodontalChartPayload,
  PERIODONTAL_SITE_CODES,
  periodontalAttachmentLevel,
  periodontalChartSummary,
  renderPeriodontalChartHtml
} from '../src/modules/document-center/periodontal-chart.ts';

test('periodontal chart keeps legacy tooth marks independent from surface selections', () => {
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
  assert.equal(restored.chartType, 'periodontal');
  assert.equal(teeth.get('18')?.sites.DB.probingDepth, 0);
});

test('periodontal chart accepts legacy payloads without clinical measurements', () => {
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
  assert.equal(tooth?.status, 'present');
  assert.equal(tooth?.sites.MO.bleeding, false);
  assert.equal(renderPeriodontalChartHtml(restored).includes('旧患者姓名'), false);
});

test('periodontal measurements calculate attachment level and full-mouth statistics', () => {
  const payload = createEmptyPeriodontalChartPayload();
  for (const entry of payload.teeth) entry.status = 'missing';
  const tooth = payload.teeth.find(entry => entry.tooth === '16')!;
  tooth.status = 'present';
  PERIODONTAL_SITE_CODES.forEach((site, index) => {
    tooth.sites[site].gingivalMargin = -1;
    tooth.sites[site].probingDepth = 4;
    tooth.sites[site].bleeding = index < 2;
    tooth.sites[site].plaque = index < 3;
  });

  const summary = periodontalChartSummary(payload);
  assert.equal(periodontalAttachmentLevel(tooth.sites.DB), 5);
  assert.equal(summary.toothCount, 1);
  assert.equal(summary.siteCount, 6);
  assert.equal(summary.averageProbingDepth, 4);
  assert.equal(summary.averageAttachmentLevel, 5);
  assert.equal(summary.bleedingPercentage, 33.3);
  assert.equal(summary.plaquePercentage, 50);
  assert.equal(summary.deepestPocket, 4);
  assert.equal(summary.pocketSiteCount, 6);
});

test('periodontal decoder normalizes invalid clinical values and missing implants', () => {
  const encoded = encodeURIComponent(JSON.stringify({
    schemaVersion: 1,
    type: 'periodontal-chart',
    teeth: [{
      tooth: '16',
      status: 'missing',
      implant: true,
      mobility: 9,
      furcation: {facial: -2, oral: 8},
      note: 'x'.repeat(200),
      sites: {DB: {gm: -99, pd: 99, bop: 1, pi: 'true'}}
    }]
  }));
  const tooth = decodePeriodontalChartPayload(encoded).teeth.find(entry => entry.tooth === '16')!;

  assert.equal(tooth.status, 'missing');
  assert.equal(tooth.implant, false);
  assert.equal(tooth.mobility, 3);
  assert.deepEqual(tooth.furcation, {facial: 0, oral: 3});
  assert.equal(tooth.note.length, 160);
  assert.deepEqual(tooth.sites.DB, {
    gingivalMargin: -20,
    probingDepth: 20,
    bleeding: true,
    plaque: true
  });
});

test('periodontal chart renders printable six-site arches, plots, and status cues', () => {
  const payload = createPeriodontalChartPayload({}, [], 'periodontal', {
    18: {status: 'missing'},
    16: {
      implant: true,
      mobility: 2,
      furcation: {facial: 2, oral: 1},
      note: '远中深袋',
      sites: {
        DB: {gingivalMargin: -2, probingDepth: 7, bleeding: true, plaque: true}
      }
    }
  });
  const html = renderPeriodontalChartHtml(payload);

  assert.equal((html.match(/data-tooth-kind=/g) || []).length, 32);
  assert.equal((html.match(/data-periodontal-arch=/g) || []).length, 2);
  assert.equal((html.match(/data-periodontal-plot=/g) || []).length, 2);
  assert.equal((html.match(/<table/g) || []).length, 2);
  assert.match(html, /data-periodontal-chart-type="periodontal"/);
  assert.match(html, /<figcaption[^>]*>牙周检查表<\/figcaption>/);
  assert.match(html, /平均探诊深度/);
  assert.match(html, /data-tooth="18"[^>]*data-tooth-status="missing"/);
  assert.match(html, /data-tooth="16"[^>]*data-tooth-status="present"/);
  assert.match(html, /fill="#bb2631"/);
  assert.match(html, /远中深袋/);
  assert.match(html, /class="document-periodontal-chart"[^>]*break-inside:auto/);
});

test('permanent dentition chart keeps the dedicated tooth and surface view', () => {
  const payload = createPeriodontalChartPayload({
    18: ['P', 'B'],
    31: ['L', 'D']
  }, ['18', '31'], 'permanent-dentition');
  const restored = decodePeriodontalChartPayload(encodePeriodontalChartPayload(payload));
  const html = renderPeriodontalChartHtml(restored);

  assert.equal(restored.type, 'periodontal-chart');
  assert.equal(restored.chartType, 'permanent-dentition');
  assert.equal(restored.teeth.length, 32);
  assert.equal((html.match(/<svg/g) || []).length, 32);
  assert.equal(html.includes('<table'), false);
  assert.match(html, /data-periodontal-chart-type="permanent-dentition"/);
  assert.match(html, /<figcaption[^>]*>恒牙牙位图<\/figcaption>/);
  assert.match(html, /data-tooth="18" data-surface="P"/);
  assert.match(html, /data-tooth="31" data-surface="D"/);
});

test('chart decoder accepts mode aliases while old payloads default to periodontal', () => {
  const permanent = decodePeriodontalChartPayload(encodeURIComponent(JSON.stringify({
    schemaVersion: 1,
    type: 'periodontal-chart',
    mode: 'permanent-dentition',
    teeth: [{tooth: '11', selected: true, surfaces: ['M']}]
  })));
  const legacy = decodePeriodontalChartPayload(encodeURIComponent(JSON.stringify({
    schemaVersion: 1,
    type: 'periodontal-chart',
    teeth: [{tooth: '21', selected: true, surfaces: []}]
  })));

  assert.equal(permanent.chartType, 'permanent-dentition');
  assert.equal(legacy.chartType, 'periodontal');
  assert.match(renderPeriodontalChartHtml(legacy), /<figcaption[^>]*>牙周检查表<\/figcaption>/);
});
