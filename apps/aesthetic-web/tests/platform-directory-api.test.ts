import assert from 'node:assert/strict';
import test from 'node:test';
import {AestheticApiError, type AestheticApiContext} from '../src/api/aesthetic-api';
import {searchProjectDirectoryUsers} from '../src/api/platform-directory-api';

const context: AestheticApiContext = {apiBaseUrl: '/api', projectId: '12', accessToken: 'signed-token'};

function installWindow() {
  const previous = globalThis.window;
  Object.defineProperty(globalThis, 'window', {value: {location: {origin: 'http://localhost'}}, configurable: true});
  return () => Object.defineProperty(globalThis, 'window', {value: previous, configurable: true});
}

test('平台人员目录使用项目用户真接口并保留部门映射', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  let capturedUrl = new URL('http://localhost');
  let capturedHeaders = new Headers();
  globalThis.fetch = (async (input, init) => {
    capturedUrl = new URL(String(input));
    capturedHeaders = new Headers(init?.headers);
    return new Response(JSON.stringify({data: {rows: [{
      userId: 7,
      employeeNo: 'E007',
      userName: 'doctor.zhang',
      realName: '张医生',
      departmentId: 21,
      departmentName: '医疗部'
    }]}}), {status: 200, headers: {'Content-Type': 'application/json'}});
  }) as typeof fetch;
  try {
    const users = await searchProjectDirectoryUsers(context, ' 张医生 ');
    assert.equal(capturedUrl.pathname, '/api/v1/projects/12/users');
    assert.equal(capturedUrl.searchParams.get('queryLike'), '张医生');
    assert.equal(capturedHeaders.get('Authorization'), 'Bearer signed-token');
    assert.equal(users[0]?.departmentId, 21);
    assert.equal(users[0]?.departmentName, '医疗部');
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('平台人员目录保留服务错误码并拒绝缺少项目上下文', async () => {
  const originalFetch = globalThis.fetch;
  const restoreWindow = installWindow();
  globalThis.fetch = (async () => new Response(JSON.stringify({error: {code: 'FORBIDDEN', message: '无权读取项目人员'}}), {status: 403, headers: {'Content-Type': 'application/json'}})) as typeof fetch;
  try {
    await assert.rejects(
      searchProjectDirectoryUsers(context),
      (error) => error instanceof AestheticApiError && error.status === 403 && error.errorCode === 'FORBIDDEN'
    );
    await assert.rejects(
      searchProjectDirectoryUsers({...context, projectId: ' '}),
      (error) => error instanceof AestheticApiError && error.errorCode === 'PROJECT_REQUIRED'
    );
  } finally {
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});
