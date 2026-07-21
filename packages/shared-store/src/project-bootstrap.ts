import {authStore} from './auth-store.js';

const sensitiveQueryKeys = ['access_token', 'accessToken', 'token'];

export function bootstrapProjectAuth() {
  const query = new URLSearchParams(window.location.search);
  const token = query.get('access_token') || query.get('accessToken') || query.get('token') || '';
  const projectId = query.get('project_id') || query.get('projectId') || '';

  authStore.getState().setAuth({
    token: token || undefined,
    projectId: projectId || undefined
  });

  const url = new URL(window.location.href);
  let changed = false;
  for (const key of sensitiveQueryKeys) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  if (changed) window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}
