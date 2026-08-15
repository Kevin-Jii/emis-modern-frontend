<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref} from 'vue';
import {RouterView, useRoute, useRouter} from 'vue-router';
import {ElConfigProvider} from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import {Menu} from '@element-plus/icons-vue';
import {authStore, fetchAuthUser, queryClient, type AuthStoreState} from '@emis/shared-store';
import {AdminShell, EmisLoadingHost} from '@emis/ui-vue';
import {aestheticMenus} from './navigation';

const route = useRoute();
const router = useRouter();
const apiBaseUrl = (import.meta.env.VITE_EMIS_API_BASE_URL || '/api').replace(/\/$/, '');
const systemId = import.meta.env.VITE_EMIS_SYSTEM_ID || 'aesthetic-web';
const authSnapshot = ref<AuthStoreState>(authStore.getState());
const mobileNavigation = ref(false);
const mobileNavigationOpen = ref(false);
const projectId = computed(() => import.meta.env.VITE_EMIS_PROJECT_ID || authSnapshot.value.projectId);
const requestParams = computed(() => ({
  access_token: authSnapshot.value.token || undefined,
  empid: authSnapshot.value.user?.userName || undefined,
  hospitalrdn: authSnapshot.value.user?.hospitalRdn || undefined
}));
let unsubscribeAuth: (() => void) | undefined;
let mobileMedia: MediaQueryList | undefined;
let autoCollapsed = false;

type ResponsiveAdminShellElement = HTMLElement & {
  collapsed?: boolean;
  requestUpdate?: () => void;
};

function getAdminShell() {
  return document.querySelector<ResponsiveAdminShellElement>('emis-admin-shell');
}

function installResponsiveShellStyles(shell: ResponsiveAdminShellElement) {
  const root = shell.shadowRoot;
  if (!root || root.querySelector('[data-aesthetic-responsive]')) {
    return;
  }
  const style = document.createElement('style');
  style.dataset.aestheticResponsive = '';
  style.textContent = `
    @media (max-width: 680px) {
      .topbar { padding: 0 56px 0 12px !important; }
      .brand { max-width: 100%; }
      .topbar-actions { display: none !important; }
      .auth-notice {
        right: 10px;
        left: 10px;
        width: auto;
        min-width: 0;
        max-width: none;
        overflow-wrap: anywhere;
      }
      .sidebar { max-height: min(52dvh, 280px); }
      .sidebar-head { display: none; }
      .menu-wrap { padding: 4px 8px; }
      .sidebar-footer { min-height: 32px; }
      .sidebar-footer sl-button { display: none; }
    }
  `;
  root.append(style);
}

function setShellCollapsed(collapsed: boolean) {
  const shell = getAdminShell();
  if (!shell) {
    return;
  }
  installResponsiveShellStyles(shell);
  if (shell.collapsed !== collapsed) {
    shell.collapsed = collapsed;
    shell.requestUpdate?.();
    shell.dispatchEvent(new CustomEvent('emis-sidebar-toggled', {
      bubbles: true,
      composed: true,
      detail: {collapsed}
    }));
  }
  mobileNavigationOpen.value = !collapsed;
}

function syncResponsiveShell() {
  if (!mobileMedia) {
    return;
  }
  mobileNavigation.value = mobileMedia.matches;
  void nextTick(() => {
    const shell = getAdminShell();
    if (!shell) {
      return;
    }
    installResponsiveShellStyles(shell);
    if (mobileMedia?.matches) {
      setShellCollapsed(true);
      autoCollapsed = true;
    } else if (autoCollapsed) {
      setShellCollapsed(false);
      autoCollapsed = false;
    }
  });
}

function toggleMobileNavigation() {
  setShellCollapsed(mobileNavigationOpen.value);
}

async function loadCurrentUser() {
  const state = authStore.getState();
  if (!state.token || state.user) {
    return;
  }
  const user = await queryClient.fetchQuery({
    queryKey: ['aesthetic-web', 'current-user', state.token],
    queryFn: () => fetchAuthUser(
      import.meta.env.VITE_EMIS_USER_INFO_URL || `${apiBaseUrl}/v1/auth/me`,
      state.token
    ),
    staleTime: 5 * 60 * 1000
  });
  authStore.getState().setUser(user);
}

function handleMenuSelected(detail: {path: string; initial?: boolean}) {
  if (detail.initial) {
    return;
  }
  if (detail.path && route.path !== detail.path) {
    void router.push(detail.path);
  }
  if (mobileNavigation.value) {
    setShellCollapsed(true);
  }
}

onMounted(() => {
  unsubscribeAuth = authStore.subscribe((state) => {
    authSnapshot.value = state;
  });
  mobileMedia = window.matchMedia('(max-width: 680px)');
  mobileMedia.addEventListener('change', syncResponsiveShell);
  void customElements.whenDefined('emis-admin-shell').then(syncResponsiveShell);
  void loadCurrentUser();
});

onBeforeUnmount(() => {
  unsubscribeAuth?.();
  mobileMedia?.removeEventListener('change', syncResponsiveShell);
});
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <EmisLoadingHost />
    <main class="aesthetic-app">
      <button
        v-if="mobileNavigation"
        class="mobile-navigation-toggle"
        type="button"
        :aria-expanded="mobileNavigationOpen"
        aria-label="切换业务导航"
        :title="mobileNavigationOpen ? '收起业务导航' : '展开业务导航'"
        @click="toggleMobileNavigation"
      >
        <Menu aria-hidden="true" />
      </button>
      <AdminShell
        :local-menus="aestheticMenus"
        :system-id="systemId"
        system-name="医美运营管理系统"
        :user-name="String(authSnapshot.user?.empName || authSnapshot.user?.userName || '')"
        :department-name="String(authSnapshot.user?.deptName || '')"
        :hospital-name="String(authSnapshot.user?.hospitalName || '')"
        :request-params="requestParams"
        :user-info-url="`${apiBaseUrl}/v1/auth/me`"
        @menu-selected="handleMenuSelected"
      >
        <template #brand>
          <div class="aesthetic-brand"><span aria-hidden="true">A</span><strong>医美运营</strong></div>
        </template>
        <template #content>
          <section v-if="!projectId" class="context-state" role="alert">
            <strong>缺少项目上下文</strong>
            <span>请从统一身份门户携带 project_id 进入医美运营管理系统。</span>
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
