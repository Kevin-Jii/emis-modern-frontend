<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref} from 'vue';
import {RouterView, useRoute, useRouter} from 'vue-router';
import {Document} from '@element-plus/icons-vue';
import {ElConfigProvider} from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import {authStore, fetchAuthUser, queryClient, type AuthStoreState} from '@emis/shared-store';
import {AdminShell, EmisLoadingHost, type AdminMenu} from '@emis/ui-vue';

const route = useRoute();
const router = useRouter();
const apiBaseUrl = (import.meta.env.VITE_EMIS_API_BASE_URL || '/api').replace(/\/$/, '');
const systemId = import.meta.env.VITE_EMIS_SYSTEM_ID || 'dynamic-form-web';
const authSnapshot = ref<AuthStoreState>(authStore.getState());
const projectId = computed(() => import.meta.env.VITE_EMIS_PROJECT_ID || authSnapshot.value.projectId);
const requestParams = computed(() => ({
  access_token: authSnapshot.value.token || undefined,
  empid: authSnapshot.value.user?.userName || undefined,
  hospitalrdn: authSnapshot.value.user?.hospitalRdn || undefined
}));
const menus: AdminMenu[] = [
  {path: '/dynamic-forms', name: '表单设计', meta: {title: '表单设计'}}
];
let unsubscribeAuth: (() => void) | undefined;

async function loadCurrentUser() {
  const state = authStore.getState();
  if (!state.token || state.user) return;
  const user = await queryClient.fetchQuery({
    queryKey: ['dynamic-form-web', 'current-user', state.token],
    queryFn: () => fetchAuthUser(
      import.meta.env.VITE_EMIS_USER_INFO_URL || `${apiBaseUrl}/v1/auth/me`,
      state.token
    ),
    staleTime: 5 * 60 * 1000
  });
  authStore.getState().setUser(user);
}

function handleMenuSelected(detail: {path: string}) {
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
    <main class="dynamic-form-app">
      <AdminShell
        :local-menus="menus"
        :system-id="systemId"
        system-name="动态表单平台"
        :user-name="String(authSnapshot.user?.empName || authSnapshot.user?.userName || '')"
        :department-name="String(authSnapshot.user?.deptName || '')"
        :hospital-name="String(authSnapshot.user?.hospitalName || '')"
        :request-params="requestParams"
        :user-info-url="`${apiBaseUrl}/v1/auth/me`"
        @menu-selected="handleMenuSelected"
      >
        <template #brand>
          <div class="dynamic-form-brand"><Document /><span>动态表单平台</span></div>
        </template>
        <template #content>
          <section v-if="!projectId" class="context-state" role="alert">
            <strong>缺少项目上下文</strong>
            <span>请从统一身份门户进入动态表单平台。</span>
          </section>
          <RouterView v-else v-slot="{Component}">
            <component
              :is="Component"
              :project-id="projectId"
              :api-base-url="apiBaseUrl"
              :access-token="authSnapshot.token"
              :user="authSnapshot.user"
            />
          </RouterView>
        </template>
      </AdminShell>
    </main>
  </ElConfigProvider>
</template>
