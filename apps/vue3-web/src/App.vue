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

type WorkspaceTab = {
  id: string;
  title: string;
  menu: AdminMenu;
  activeChildPath: string;
};

const selectedPath = ref(window.location.pathname || '/');
const selectedMenu = ref<AdminMenu>();
const workspaceTabs = ref<WorkspaceTab[]>([]);
const activeWorkspaceId = ref('');
const activeChildPath = ref('');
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
const projectId = ref(import.meta.env.VITE_EMIS_PROJECT_ID || authState.projectId);
const menuUrl = computed(() => projectId.value ? `${apiBaseUrl}/v1/projects/${encodeURIComponent(projectId.value)}/session` : '');
const userInfoUrl = import.meta.env.VITE_EMIS_USER_INFO_URL || `${apiBaseUrl}/v1/auth/me`;

async function resolveProjectIdFromSystemId() {
  if (projectId.value || !systemId || !authState.token) return;

  try {
    const response = await fetch(`${apiBaseUrl}/v1/projects`, {
      credentials: 'include',
      headers: {Accept: 'application/json', Authorization: `Bearer ${authState.token}`}
    });
    if (!response.ok) throw new Error(`项目列表接口 HTTP ${response.status}`);
    const payload = await response.json() as {code?: number; message?: string; data?: unknown};
    if (payload.code !== undefined && payload.code !== 200) {
      throw new Error(payload.message || `项目列表接口返回 code ${payload.code}`);
    }
    const projects = Array.isArray(payload.data) ? payload.data : [];
    const project = projects.find((item) => {
      if (!item || typeof item !== 'object') return false;
      const source = item as Record<string, unknown>;
      return String(source.systemId ?? source.system_id ?? '').trim() === systemId;
    });
    if (!project || typeof project !== 'object') throw new Error(`未找到系统 ${systemId} 对应的项目`);
    const resolvedId = String((project as Record<string, unknown>).id ?? (project as Record<string, unknown>).projectId ?? '').trim();
    if (!resolvedId) throw new Error(`系统 ${systemId} 的项目 ID 为空`);
    projectId.value = resolvedId;
    authStore.getState().setAuth({projectId: resolvedId});
  } catch (error) {
    console.warn('[emis] 无法按 systemId 解析项目 ID', error);
  }
}

void resolveProjectIdFromSystemId();

const activeWorkspace = computed(() => workspaceTabs.value.find(tab => tab.id === activeWorkspaceId.value));
const workspaceChildren = computed(() => activeWorkspace.value?.menu.children?.filter(child => !isHidden(child)) ?? []);
const routeState = computed(() => {
  if (activeWorkspaceId.value && !activeChildPath.value) return null;
  return routeWhitelist.resolve(selectedMenu.value) || routeWhitelist.resolvePath(route.path);
});

function isHidden(menu: AdminMenu) {
  return menu.hidden === true || menu.hidden === 1 || menu.hidden === '1';
}

function menuTitle(menu: AdminMenu) {
  return menu.meta?.title || menu.name || '未命名菜单';
}

function visibleChildren(menu: AdminMenu) {
  return (menu.children ?? []).filter(child => !isHidden(child));
}

function normalized(path: string) {
  return routeWhitelist.normalizePath(path);
}

function workspaceId(menu: AdminMenu) {
  return normalized(menu.path || menu.name || `workspace-${workspaceTabs.value.length + 1}`);
}

function openWorkspace(menu: AdminMenu, childPath = '') {
  const children = visibleChildren(menu);
  if (!children.length) return false;

  const id = workspaceId(menu);
  let tab = workspaceTabs.value.find(item => item.id === id);
  if (!tab) {
    tab = {id, title: menuTitle(menu), menu, activeChildPath: ''};
    workspaceTabs.value.push(tab);
  }

  const child = childPath
    ? children.find(item => normalized(item.path) === normalized(childPath))
    : undefined;
  const targetChildPath = child?.path || tab.activeChildPath || '';
  tab.activeChildPath = targetChildPath;
  activeWorkspaceId.value = tab.id;
  activeChildPath.value = targetChildPath;
  selectedPath.value = targetChildPath || tab.id;
  selectedMenu.value = targetChildPath
    ? children.find(item => normalized(item.path) === normalized(targetChildPath))
    : undefined;

  if (selectedMenu.value && route.path !== normalized(selectedMenu.value.path) && routeWhitelist.resolve(selectedMenu.value)?.status === 'ready') {
    void router.push(normalized(selectedMenu.value.path));
  }
  return true;
}

function selectWorkspaceTab(tab: WorkspaceTab) {
  openWorkspace(tab.menu, tab.activeChildPath);
}

function selectWorkspaceChild(menu: AdminMenu) {
  const tab = activeWorkspace.value;
  if (!tab) return;
  tab.activeChildPath = menu.path;
  activeChildPath.value = menu.path;
  selectedPath.value = menu.path;
  selectedMenu.value = menu;
  const targetPath = normalized(menu.path);
  if (route.path !== targetPath && routeWhitelist.resolve(menu)?.status === 'ready') void router.push(targetPath);
}

function closeWorkspaceTab(id: string) {
  const index = workspaceTabs.value.findIndex(tab => tab.id === id);
  if (index < 0) return;
  const wasActive = activeWorkspaceId.value === id;
  workspaceTabs.value.splice(index, 1);
  if (!wasActive) return;

  const nextTab = workspaceTabs.value[index] || workspaceTabs.value[index - 1];
  if (nextTab) {
    selectWorkspaceTab(nextTab);
    return;
  }

  activeWorkspaceId.value = '';
  activeChildPath.value = '';
  selectedMenu.value = undefined;
  selectedPath.value = route.path || '/';
}

function handleMenuSelected(detail: {path: string; menu?: AdminMenu; initial?: boolean}) {
  const currentPath = route.path === '/' && window.location.pathname !== '/' ? window.location.pathname : route.path;
  const currentPage = routeWhitelist.resolvePath(currentPath);
  const menu = detail.menu;
  if (menu && visibleChildren(menu).length) {
    const childPath = detail.path !== menu.path ? detail.path : '';
    openWorkspace(menu, childPath);
    return;
  }

  if (detail.initial && currentPage?.status === 'ready') {
    activeWorkspaceId.value = '';
    activeChildPath.value = '';
    selectedPath.value = currentPath;
    selectedMenu.value = menu;
    return;
  }

  activeWorkspaceId.value = '';
  activeChildPath.value = '';
  selectedPath.value = detail.path;
  selectedMenu.value = menu;
  const targetPath = normalized(detail.path);
  if (route.path !== targetPath && routeWhitelist.resolve(menu)?.status === 'ready') void router.push(targetPath);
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
          <section class="workspace-content" aria-label="业务工作区">
            <nav v-if="workspaceTabs.length" class="workspace-tabs" role="tablist" aria-label="业务模块标签">
              <button
                v-for="tab in workspaceTabs"
                :key="tab.id"
                class="workspace-tab"
                :class="{active: activeWorkspaceId === tab.id}"
                type="button"
                role="tab"
                :aria-selected="activeWorkspaceId === tab.id"
                @click="selectWorkspaceTab(tab)"
              >
                <span>{{ tab.title }}</span>
                <span
                  class="workspace-tab-close"
                  role="button"
                  tabindex="0"
                  :aria-label="`关闭${tab.title}标签`"
                  title="关闭标签"
                  @click.stop="closeWorkspaceTab(tab.id)"
                  @keydown.enter.stop="closeWorkspaceTab(tab.id)"
                >×</span>
              </button>
            </nav>

            <section v-if="activeWorkspaceId" class="workspace-menu-panel" aria-label="业务子菜单">
              <header class="workspace-menu-header">
                <h1>{{ activeWorkspace?.title }}</h1>
                <span>{{ workspaceChildren.length }} 个菜单</span>
              </header>
              <nav class="workspace-child-menu" aria-label="业务子页面列表">
                <button
                  v-for="child in workspaceChildren"
                  :key="child.path"
                  class="workspace-child-item"
                  :class="{active: normalized(child.path) === normalized(activeChildPath)}"
                  type="button"
                  @click="selectWorkspaceChild(child)"
                >
                  <span>{{ menuTitle(child) }}</span>
                  <span class="workspace-child-path">{{ child.path }}</span>
                </button>
              </nav>
            </section>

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
          </section>
        </template>
      </AdminShell>
    </main>
  </ElConfigProvider>
</template>

<style scoped>
.workspace-content {
  display: flex;
  min-width: 0;
  min-height: 100%;
  flex-direction: column;
  background: #f5f7fa;
}

.workspace-tabs {
  display: flex;
  min-height: 42px;
  align-items: stretch;
  gap: 2px;
  padding: 0 14px;
  overflow-x: auto;
  border-bottom: 1px solid #dcdfe6;
  background: #fff;
}

.workspace-tab {
  display: inline-flex;
  min-width: 112px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 10px;
  border: 0;
  border-bottom: 2px solid transparent;
  color: #606266;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  white-space: nowrap;
}

.workspace-tab:hover,
.workspace-tab:focus-visible {
  color: #303133;
  background: #f5f7fa;
  outline: none;
}

.workspace-tab.active {
  border-bottom-color: #ff8f1f;
  color: #303133;
  font-weight: 650;
}

.workspace-tab-close {
  display: inline-grid;
  width: 18px;
  height: 18px;
  place-items: center;
  border-radius: 50%;
  color: #909399;
  font-size: 15px;
  line-height: 1;
}

.workspace-tab-close:hover,
.workspace-tab-close:focus-visible {
  color: #c45656;
  background: #fef0f0;
  outline: none;
}

.workspace-menu-panel {
  border-bottom: 1px solid #dcdfe6;
  background: #fff;
}

.workspace-menu-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 22px 10px;
}

.workspace-menu-header h1 {
  margin: 0;
  color: #303133;
  font-size: 18px;
  line-height: 1.35;
}

.workspace-menu-header span {
  color: #909399;
  font-size: 12px;
}

.workspace-child-menu {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px;
  padding: 4px 22px 18px;
}

.workspace-child-item {
  display: flex;
  min-width: 0;
  min-height: 54px;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 4px;
  padding: 9px 12px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  color: #303133;
  background: #fff;
  cursor: pointer;
  text-align: left;
  font: inherit;
}

.workspace-child-item:hover,
.workspace-child-item:focus-visible {
  border-color: #ffb76b;
  background: #fffaf4;
  outline: none;
}

.workspace-child-item.active {
  border-color: #ff8f1f;
  background: #fff4e8;
  color: #8a4b10;
}

.workspace-child-path {
  max-width: 100%;
  overflow: hidden;
  color: #909399;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 680px) {
  .workspace-tabs { padding: 0 10px; }
  .workspace-menu-header { padding-right: 16px; padding-left: 16px; }
  .workspace-child-menu { grid-template-columns: 1fr; padding-right: 16px; padding-left: 16px; }
}
</style>
