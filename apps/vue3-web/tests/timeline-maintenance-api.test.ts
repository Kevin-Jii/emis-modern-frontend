import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createTimelineDefinition,
  deleteTimelineDefinition,
  getPublishedTimelineDefinition,
  getTimelineDefinition,
  listTimelineDefinitions,
  updateTimelineDefinition,
  type TimelineDefinitionInput,
  type TimelineMaintenanceApiContext
} from '../src/modules/timeline-maintenance/timeline-maintenance-api.ts';

const context: TimelineMaintenanceApiContext = {
  apiBaseUrl: 'https://emis.example.test/api/',
  projectId: '42',
  accessToken: 'timeline-token'
};

const input: TimelineDefinitionInput = {
  timelineName: '胸痛时间轴',
  description: '胸痛中心救治节点',
  status: 'DRAFT',
  stages: [{
    stageId: 'arrival',
    stageName: '到院阶段',
    color: '#409EFF',
    durationLabel: '到院 10 分钟内',
    minMinutes: 0,
    maxMinutes: 10,
    sortOrder: 1,
    nodes: [{
      nodeId: 'first_ecg',
      nodeCode: 'FIRST_ECG',
      nodeName: '首份心电图',
      description: '',
      sortOrder: 1
    }]
  }]
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({code: 200, data}), {
    status,
    headers: {'Content-Type': 'application/json'}
  });
}

test('时间轴列表接口发送筛选条件并归一化权限', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  globalThis.fetch = (async (request, init) => {
    requestUrl = String(request);
    requestInit = init;
    return jsonResponse({
      rows: [{timelineId: 9, timelineCode: 'CHEST_PAIN', timelineName: '胸痛时间轴'}],
      total: 1,
      permissions: {query: true, create: true, update: false, delete: true}
    });
  }) as typeof fetch;

  try {
    const result = await listTimelineDefinitions(context, {keyword: ' 胸痛 ', status: 'PUBLISHED'});
    const url = new URL(requestUrl);
    assert.equal(url.pathname, '/api/v1/projects/42/timeline-maintenance/definitions');
    assert.deepEqual(Object.fromEntries(url.searchParams), {keyword: '胸痛', status: 'PUBLISHED'});
    assert.equal(requestInit?.method, 'GET');
    assert.equal(new Headers(requestInit?.headers).get('Authorization'), 'Bearer timeline-token');
    assert.equal(result.rows[0]?.timelineId, 9);
    assert.deepEqual(result.permissions, {query: true, create: true, update: false, delete: true});
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('时间轴接口覆盖详情、新增、完整更新、删除和发布读取', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{url: URL; method: string; body?: unknown}> = [];
  globalThis.fetch = (async (request, init) => {
    requests.push({
      url: new URL(String(request)),
      method: init?.method || 'GET',
      body: init?.body ? JSON.parse(String(init.body)) : undefined
    });
    if (init?.method === 'DELETE') return new Response(null, {status: 204});
    return jsonResponse({timelineId: 9, projectId: 42, timelineCode: 'TL_20260816T120000_A1B2C3D4E5', version: 4, ...input}, init?.method === 'POST' ? 201 : 200);
  }) as typeof fetch;

  try {
    await getTimelineDefinition(context, 9);
    await createTimelineDefinition(context, input);
    await updateTimelineDefinition(context, 9, {...input, timelineId: 9, version: 3});
    await deleteTimelineDefinition(context, 9, 4);
    await getPublishedTimelineDefinition(context, ' chest_pain ');

    assert.deepEqual(requests.map(item => item.method), ['GET', 'POST', 'PUT', 'DELETE', 'GET']);
    assert.deepEqual(requests.map(item => item.url.pathname), [
      '/api/v1/projects/42/timeline-maintenance/definitions/9',
      '/api/v1/projects/42/timeline-maintenance/definitions',
      '/api/v1/projects/42/timeline-maintenance/definitions/9',
      '/api/v1/projects/42/timeline-maintenance/definitions/9',
      '/api/v1/projects/42/timeline-maintenance/components/CHEST_PAIN'
    ]);
    assert.equal('timelineCode' in (requests[1]?.body as TimelineDefinitionInput), false);
    assert.equal('timelineCode' in (requests[2]?.body as TimelineDefinitionInput), false);
    assert.equal((requests[2]?.body as TimelineDefinitionInput).version, 3);
    assert.equal(requests[3]?.url.searchParams.get('version'), '4');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
