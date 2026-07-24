import assert from 'node:assert/strict';
import test from 'node:test';
import {GradeformsApiError, GradeformsClient} from '../dist/client.js';

test('uses injected origin and fetch implementation outside a Vue host', async () => {
  let requestedUrl = '';
  let requestedAuthorization = '';
  const client = new GradeformsClient({
    apiBaseUrl: '/api',
    projectId: '12',
    accessToken: 'token',
    origin: 'https://emis.example.test',
    fetcher: async (input, init) => {
      requestedUrl = String(input);
      requestedAuthorization = new Headers(init?.headers).get('Authorization') || '';
      return new Response(JSON.stringify({
        code: 200,
        data: {rows: [], total: 0, pageNum: 1, pageSize: 20, permissions: {query: true}}
      }), {status: 200, headers: {'Content-Type': 'application/json'}});
    }
  });

  const page = await client.list('sys-assess', '9001', {assessmentKind: 'gcs', pageSize: 20});
  assert.equal(
    requestedUrl,
    'https://emis.example.test/api/v1/projects/12/gradeforms/sys-assess?emgSeq=9001&pageNum=1&pageSize=20&assessmentKind=gcs'
  );
  assert.equal(requestedAuthorization, 'Bearer token');
  assert.equal(page.permissions.query, true);
  assert.equal(page.permissions.create, false);
});

test('requires an explicit origin for a relative API URL outside the browser', async () => {
  const client = new GradeformsClient({apiBaseUrl: '/api', projectId: '12', fetcher: async () => new Response()});
  await assert.rejects(
    () => client.list('rating', '9001'),
    error => error instanceof GradeformsApiError && error.errorCode === 'PLUGIN_ORIGIN_REQUIRED'
  );
});
