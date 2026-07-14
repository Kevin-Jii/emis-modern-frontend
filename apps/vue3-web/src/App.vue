<script setup lang="ts">
import {ref} from 'vue';
import {AdminShell} from '@emis/ui-vue';

const selectedPath = ref('/');
const query = new URLSearchParams(window.location.search);
const sessionTokenKey = 'emis.access-token';
const queryToken = query.get('access_token') || '';
if (queryToken) sessionStorage.setItem(sessionTokenKey, queryToken);

const requestParams = {
  access_token: queryToken || sessionStorage.getItem(sessionTokenKey) || undefined,
  empid: query.get('empid') || query.get('userName') || undefined,
  hospitalrdn: query.get('hospitalrdn') || query.get('hosrdn') || undefined
};
const systemId = import.meta.env.VITE_EMIS_SYSTEM_ID || query.get('systemid') || query.get('systemId') || '';
const systemName = import.meta.env.VITE_EMIS_SYSTEM_NAME || query.get('system_name') || query.get('systemName') || '';
const apiBaseUrl = (import.meta.env.VITE_EMIS_API_BASE_URL || '/api').replace(/\/$/, '');
const projectId = import.meta.env.VITE_EMIS_PROJECT_ID || query.get('project_id') || query.get('projectId') || '';
const menuUrl = projectId ? `${apiBaseUrl}/v1/projects/${encodeURIComponent(projectId)}/session` : '';
const userInfoUrl = import.meta.env.VITE_EMIS_USER_INFO_URL || `${apiBaseUrl}/v1/auth/me`;

function handleMenuSelected(detail: {path: string}) {
  selectedPath.value = detail.path;
}
</script>

<template>
  <main class="app-shell" :data-selected-path="selectedPath">
    <AdminShell
      :menu-url="menuUrl"
      :system-id="systemId"
      :system-name="systemName"
      :request-params="requestParams"
      :user-info-url="userInfoUrl"
      @menu-selected="handleMenuSelected"
    />
  </main>
</template>
