import assert from 'node:assert/strict';
import test from 'node:test';
import {getQualityTableData, initQualityReport} from '../src/modules/menu_quota_quality/menu-quota-quality-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'quality-token'
};

test('quota quality report uses project quality REST', async () => {
  const originalFetch = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (input) => {
    urls.push(String(input));
    if (String(input).includes('/quality/init-report-page')) {
      return new Response(JSON.stringify({
        code: 200,
        data: {liebiaobz: 1, fenyebz: 1, rptChaXunTjList: [], rptTuBiaoxxes: []}
      }), {status: 200, headers: {'Content-Type': 'application/json'}});
    }
    return new Response(JSON.stringify({
      code: 200,
      data: {data: [{indicatorName: '预检分诊人次', metricValue: 3}], page: {total: 1}}
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const report = await initQualityReport(context, 'QUALITY_INDICATOR');
    const table = await getQualityTableData(context, 'QUALITY_INDICATOR', {startTime: '2026-12-01'}, {
      isNeedPage: true,
      pageNum: 1,
      pageSize: 15
    });
    assert.match(urls[0] || '', /\/api\/v1\/projects\/42\/quality\/init-report-page\?baobiaobh=QUALITY_INDICATOR/);
    assert.match(urls[1] || '', /\/api\/v1\/projects\/42\/quality\/report-table-data\?/);
    assert.equal(report.liebiaobz, 1);
    assert.equal(table.rows[0]?.indicatorName, '预检分诊人次');
    assert.equal(table.total, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
