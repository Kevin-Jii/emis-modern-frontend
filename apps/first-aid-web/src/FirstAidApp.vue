<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import { ElConfigProvider } from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import { authStore, fetchAuthUser, queryClient, type AuthStoreState } from '@emis/shared-store';
import { AdminShell, EmisLoadingHost } from '@emis/ui-vue';
import { firstAidMenus } from './navigation';

const route = useRoute();
const router = useRouter();
const apiBaseUrl = (import.meta.env.VITE_EMIS_API_BASE_URL || '/api').replace(/\/$/, '');
const systemId = import.meta.env.VITE_EMIS_SYSTEM_ID || 'first-aid-web';
const authSnapshot = ref<AuthStoreState>(authStore.getState());
const projectId = computed(() => import.meta.env.VITE_EMIS_PROJECT_ID || authSnapshot.value.projectId);
const selectedPath = computed(() => route.path);
const requestParams = computed(() => ({
  access_token: authSnapshot.value.token || undefined,
  empid: authSnapshot.value.user?.userName || undefined,
  hospitalrdn: authSnapshot.value.user?.hospitalRdn || undefined
}));
let unsubscribeAuth: (() => void) | undefined;

async function loadCurrentUser() {
  const state = authStore.getState();
  if (!state.token || state.user) return;
  const user = await queryClient.fetchQuery({
    queryKey: ['first-aid-web', 'current-user', state.token],
    queryFn: () => fetchAuthUser(
      import.meta.env.VITE_EMIS_USER_INFO_URL || `${apiBaseUrl}/v1/auth/me`,
      state.token
    ),
    staleTime: 5 * 60 * 1000
  });
  authStore.getState().setUser(user);
}

function handleMenuSelected(detail: { path: string; initial?: boolean }) {
  if (detail.initial) return;
  if (detail.path && route.path !== detail.path) void router.push(detail.path);
}

onMounted(() => {
  unsubscribeAuth = authStore.subscribe(state => { authSnapshot.value = state; });
  void loadCurrentUser();
});

onBeforeUnmount(() => unsubscribeAuth?.());
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <EmisLoadingHost />
    <main class="first-aid-app" :data-selected-path="selectedPath">
      <AdminShell :local-menus="firstAidMenus" :system-id="systemId" system-name="急救中心管理系统"
        :user-name="String(authSnapshot.user?.empName || authSnapshot.user?.userName || '')"
        :department-name="String(authSnapshot.user?.deptName || '')"
        :hospital-name="String(authSnapshot.user?.hospitalName || '')" :request-params="requestParams"
        :user-info-url="`${apiBaseUrl}/v1/auth/me`" @menu-selected="handleMenuSelected">
        <template #content>
          <section v-if="!projectId" class="context-state" role="alert">
            <strong>缺少项目上下文</strong>
            <span>请从统一身份门户携带 project_id 进入急救中心管理系统。</span>
          </section>
          <RouterView v-else v-slot="{ Component }">
            <component :is="Component" :project-id="projectId" :api-base-url="apiBaseUrl"
              :access-token="authSnapshot.token" :user="authSnapshot.user" />
          </RouterView>
        </template>
      </AdminShell>
    </main>
  </ElConfigProvider>
</template>
