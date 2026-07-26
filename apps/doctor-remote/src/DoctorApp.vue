<script setup lang="ts">
import {computed, ref} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElConfigProvider} from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import {authStore} from '@emis/shared-store';
import {AdminShell, type AdminMenu} from '@emis/ui-vue';
import {doctorWorkstationPageContracts} from '@emis/runtime-contract';
import DoctorWorkstationPage from './DoctorWorkstationPage.vue';
import DoctorOrderEntryPage from './DoctorOrderEntryPage.vue';

const route = useRoute();
const router = useRouter();
const query = new URLSearchParams(window.location.search);
const authState = authStore.getState();
const projectId = ref(import.meta.env.VITE_EMIS_PROJECT_ID || authState.projectId);
const apiBaseUrl = (import.meta.env.VITE_EMIS_API_BASE_URL || '/api').replace(/\/$/, '');
const userInfoUrl = import.meta.env.VITE_EMIS_USER_INFO_URL || `${apiBaseUrl}/v1/auth/me`;
const systemId = import.meta.env.VITE_EMIS_SYSTEM_ID || query.get('systemid') || query.get('systemId') || '';
const systemName = import.meta.env.VITE_EMIS_SYSTEM_NAME || '医生工作站';
const selectedPath = ref(route.path);
const isOrderEntryRoute = computed(() => ['/doctor/order-entry', '/doctorAdviceTab'].includes(route.path));
const doctorMenus: AdminMenu[] = doctorWorkstationPageContracts.map(page => ({
  path: page.routePath,
  name: page.title,
  meta: {title: page.title}
}));
const requestParams = {
  access_token: authState.token || undefined,
  empid: query.get('empid') || query.get('userName') || undefined,
  hospitalrdn: query.get('hospitalrdn') || query.get('hosrdn') || undefined
};

function normalized(path: string) {
  const value = path.trim();
  if (!value) return '/';
  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
  return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, '') : withLeadingSlash;
}

function handleMenuSelected(detail: {path: string; menu?: AdminMenu}) {
  const target = normalized(detail.path);
  selectedPath.value = target;
  if (route.path !== target) void router.push(target);
}
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <main class="doctor-app" :data-selected-path="selectedPath">
      <AdminShell
        :local-menus="doctorMenus"
        :system-id="systemId"
        :system-name="systemName"
        :request-params="requestParams"
        :user-info-url="userInfoUrl"
        @menu-selected="handleMenuSelected"
      >
        <template #brand>
          <span class="app-brand-name">医生工作站</span>
        </template>
        <template #content>
          <DoctorOrderEntryPage
            v-if="projectId && isOrderEntryRoute"
            :project-id="projectId"
            :api-base-url="apiBaseUrl"
            :access-token="authState.token"
            :user="authState.user"
          />
          <DoctorWorkstationPage
            v-else-if="projectId"
            :project-id="projectId"
            :api-base-url="apiBaseUrl"
            :access-token="authState.token"
            :user="authState.user"
          />
          <section v-else class="application-context-error" role="alert">
            <strong>缺少项目上下文</strong>
            <span>请从急诊综合系统应用中心重新打开医生工作站。</span>
          </section>
        </template>
      </AdminShell>
    </main>
  </ElConfigProvider>
</template>

<style scoped>
.doctor-app {
  width: 100%;
  min-width: 0;
  min-height: 100dvh;
}

.app-brand-name {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.application-context-error {
  display: grid;
  min-height: 240px;
  place-content: center;
  gap: 8px;
  color: #4f5966;
  background: #f5f7fa;
  text-align: center;
}

.application-context-error strong {
  color: #25313d;
  font-size: 16px;
}

.application-context-error span {
  font-size: 13px;
}
</style>
