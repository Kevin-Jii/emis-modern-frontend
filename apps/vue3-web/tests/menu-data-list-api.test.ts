import assert from 'node:assert/strict';
import test from 'node:test';
import {getList, getListConditions} from '../src/modules/menu-data-list/menu-data-list-api.ts';

const context = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'data-list-token'
};

test('menu data list reads conditions and rows from base-data REST', async () => {
  const originalFetch = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (input) => {
    urls.push(String(input));
    if (String(input).includes('/base-data/list-condition')) {
      return new Response(JSON.stringify({
        code: 200,
        data: [{attributeField: 'title', attributeName: '标题', listConditionType: '1'}]
      }), {status: 200, headers: {'Content-Type': 'application/json'}});
    }
    return new Response(JSON.stringify({
      code: 200,
      data: {
        modelList: {result: [{id: 3, title: '记录甲'}], page: {total: 1}},
        modelInfo: {modelName: '数据列表', listAuthor: '1234'}
      }
    }), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const conditions = await getListConditions(context, 'menu_data_list');
    const page = await getList(context, {
      modelCode: 'menu_data_list',
      conditions: '{}',
      isNeedPage: true,
      pageNum: 1,
      pageSize: 20
    });
    assert.match(urls[0] || '', /\/api\/v1\/projects\/42\/base-data\/list-condition\?modelCode=menu_data_list/);
    assert.match(urls[1] || '', /\/api\/v1\/projects\/42\/base-data\/list\?/);
    assert.equal(conditions[0]?.attributeField, 'title');
    assert.equal(page.rows[0]?.title, '记录甲');
    assert.equal(page.total, 1);
    assert.equal(page.modelInfo.modelName, '数据列表');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
