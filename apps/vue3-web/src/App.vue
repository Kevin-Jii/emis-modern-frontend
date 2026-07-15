<script setup lang="ts">
import {computed, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElConfigProvider} from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import {authStore} from '@emis/shared-store';
import {AdminShell} from '@emis/ui-vue';
import type {AdminMenu} from '@emis/ui-vue';
import RouteStatePage from './components/RouteStatePage.vue';
import {routeWhitelist} from './router/route-whitelist';

const selectedPath = ref(window.location.pathname || '/');
const selectedMenu = ref<AdminMenu>();
const route = useRoute();
const router = useRouter();
const query = new URLSearchParams(window.location.search);
const queryToken = query.get('access_token') || query.get('token') || query.get('accessToken') || '';
const queryProjectId = query.get('project_id') || query.get('projectId') || '';
const currentAuth = authStore.getState();
if (queryToken && queryToken !== currentAuth.token) authStore.getState().setToken(queryToken);
if (queryProjectId && queryProjectId !== authStore.getState().projectId) {
  authStore.getState().setAuth({projectId: queryProjectId});
}
const authState = authStore.getState();

const requestParams = {
  access_token: authState.token || undefined,
  empid: query.get('empid') || query.get('userName') || undefined,
  hospitalrdn: query.get('hospitalrdn') || query.get('hosrdn') || undefined
};
const systemId = import.meta.env.VITE_EMIS_SYSTEM_ID || query.get('systemid') || query.get('systemId') || '';
const systemName = import.meta.env.VITE_EMIS_SYSTEM_NAME || query.get('system_name') || query.get('systemName') || '急诊管理中心';
const apiBaseUrl = (import.meta.env.VITE_EMIS_API_BASE_URL || '/api').replace(/\/$/, '');
const projectId = import.meta.env.VITE_EMIS_PROJECT_ID || authState.projectId;
const menuUrl = projectId ? `${apiBaseUrl}/v1/projects/${encodeURIComponent(projectId)}/session` : '';
const userInfoUrl = import.meta.env.VITE_EMIS_USER_INFO_URL || `${apiBaseUrl}/v1/auth/me`;

const routeState = computed(() => routeWhitelist.resolve(selectedMenu.value) || routeWhitelist.resolvePath(route.path));

function handleMenuSelected(detail: {path: string; menu?: AdminMenu; initial?: boolean}) {
  const currentPath = route.path === '/' && window.location.pathname !== '/' ? window.location.pathname : route.path;
  const currentPage = routeWhitelist.resolvePath(currentPath);
  if (detail.initial && currentPage?.status === 'ready') {
    selectedPath.value = currentPath;
    return;
  }
  selectedPath.value = detail.path;
  selectedMenu.value = detail.menu;
  const targetPath = routeWhitelist.normalizePath(detail.path);
  if (route.path !== targetPath && routeWhitelist.resolve(detail.menu)?.status === 'ready') void router.push(targetPath);
}
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <main class="app-shell" :data-selected-path="selectedPath">
      <AdminShell
        :menu-url="menuUrl"
        :system-id="systemId"
        :system-name="systemName"
        :request-params="requestParams"
        :user-info-url="userInfoUrl"
        @menu-selected="handleMenuSelected"
      >
        <template #brand>
          <span class="app-brand-name">{{ systemName }}</span>
        </template>
        <template #content>
          <component
            :is="routeState.component"
            v-if="routeState?.status === 'ready'"
            :project-id="projectId"
            :api-base-url="apiBaseUrl"
            :access-token="requestParams.access_token || ''"
            :user="authState.user"
          />
          <RouteStatePage
            v-else-if="routeState"
            :kind="routeState.status"
            :path="routeState.path"
            :title="routeState.title"
          />
        </template>
      </AdminShell>
    </main>
  </ElConfigProvider>
</template>
