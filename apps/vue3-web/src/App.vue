<script setup lang="ts">
import {computed, onBeforeUnmount, onErrorCaptured, onMounted, ref, shallowRef, watch} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElButton, ElConfigProvider, ElMessage} from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import {authStore, fetchAuthUser, queryClient, type AuthStoreState} from '@emis/shared-store';
import {EmisLoadingHost, useEmisLoading} from '@emis/ui-vue';
import ApplicationCenter from './components/ApplicationCenter.vue';
import BusinessApplicationShell from './components/BusinessApplicationShell.vue';
import RouteStatePage from './components/RouteStatePage.vue';
import ForbiddenPage from './components/status/ForbiddenPage.vue';
import SystemErrorPage from './components/status/SystemErrorPage.vue';
import {
  applicationByPath,
  menuByPath,
  resolveBusinessApplications,
  type ApplicationMenu,
  type BusinessApplication
} from './application-registry';
import {
  ApplicationCenterApiError,
  fetchApplicationCatalog
} from './modules/application-center/application-center-api';
import {resolveExternalMenuUrl} from './modules/application-center/external-menu';
import {resolveNursingCompatibility} from './modules/menu-manage-nursing/nursing-compatibility';
import {resolveBasicManagementCompatibility} from './modules/menu-manage-basic/basic-management-compatibility';

type SystemPageKind = 'not-found' | 'forbidden' | 'error';

const route = useRoute();
const router = useRouter();
const loading = useEmisLoading();
const apiBaseUrl = (import.meta.env.VITE_EMIS_API_BASE_URL || '/api').replace(/\/$/, '');
const notificationStreamUrl = import.meta.env.VITE_EMIS_NOTIFICATION_STREAM_URL || '';
const query = new URLSearchParams(window.location.search);
const systemId = import.meta.env.VITE_EMIS_SYSTEM_ID || query.get('systemid') || query.get('systemId') || '';
const queryProjectId = query.get('projectId') || query.get('projectid') || '';

const authSnapshot = ref<AuthStoreState>(authStore.getState());
const projectId = ref(import.meta.env.VITE_EMIS_PROJECT_ID || queryProjectId || authSnapshot.value.projectId);
const contextError = ref('');
const contextErrorStatus = ref(0);
const catalogError = ref('');
const catalogErrorStatus = ref(0);
const catalogLoading = ref(true);
const pageRenderError = ref('');
const pageRenderAttempt = ref(0);
const businessApplications = shallowRef<BusinessApplication[]>([]);
let unsubscribeAuth: (() => void) | undefined;

const nursingCompatibility = computed(() => resolveNursingCompatibility(businessApplications.value, route.path));
const basicManagementCompatibility = computed(() => resolveBasicManagementCompatibility(businessApplications.value, route.path));
const currentApplication = computed(() => applicationByPath(businessApplications.value, route.path) || nursingCompatibility.value?.application || basicManagementCompatibility.value?.application);
const currentMenu = computed(() => menuByPath(businessApplications.value, route.path) || nursingCompatibility.value?.menu || basicManagementCompatibility.value?.menu);
const currentLayout = computed(() => currentMenu.value?.layout || 'standard');
const missingPatientContext = computed(() => Boolean(
  currentMenu.value?.patientContextRequired && !String(route.query.emgSeq || '').trim()
));
const userName = computed(() => authSnapshot.value.user?.empName || authSnapshot.value.user?.userName || '系统用户');
const departmentName = computed(() => authSnapshot.value.user?.deptName || '当前项目');
const explicitSystemPage = computed<SystemPageKind | null>(() => {
  if (route.path === '/404') return 'not-found';
  if (route.path === '/403') return 'forbidden';
  if (route.path === '/500' || route.path === '/error') return 'error';
  return null;
});
const systemPage = computed<SystemPageKind | null>(() => {
  if (explicitSystemPage.value) return explicitSystemPage.value;
  if (pageRenderError.value) return 'error';
  if (catalogLoading.value) return null;
  if (catalogError.value) return catalogErrorStatus.value === 403 ? 'forbidden' : 'error';
  if (route.path !== '/' && (!currentApplication.value || !currentMenu.value)) return 'not-found';
  return null;
});
const systemPageMessage = computed(() => pageRenderError.value || catalogError.value || contextError.value);

async function resolveProjectContext() {
  const state = authStore.getState();
  if (projectId.value || !systemId || !state.token) return;
  try {
    const response = await fetch(`${apiBaseUrl}/v1/projects`, {
      credentials: 'include',
      headers: {Accept: 'application/json', Authorization: `Bearer ${state.token}`}
    });
    const payload = await response.json() as {code?: number; message?: string; data?: unknown};
    if (!response.ok || (payload.code !== undefined && payload.code !== 200)) {
      contextErrorStatus.value = response.status;
      throw new Error(payload.message || `项目列表请求失败（HTTP ${response.status}）`);
    }
    const projects = Array.isArray(payload.data) ? payload.data : [];
    const project = projects.find(item => {
      if (!item || typeof item !== 'object') return false;
      const source = item as Record<string, unknown>;
      return String(source.systemId ?? source.system_id ?? '') === systemId;
    }) as Record<string, unknown> | undefined;
    const id = String(project?.id ?? project?.projectId ?? '').trim();
    if (!id) throw new Error('未找到当前系统对应的项目');
    projectId.value = id;
    authStore.getState().setAuth({projectId: id});
  } catch (error) {
    contextError.value = error instanceof Error ? error.message : '项目上下文加载失败';
  }
}

async function loadCurrentUser() {
  const state = authStore.getState();
  if (!state.token || state.user) return;
  try {
    const user = await queryClient.fetchQuery({
      queryKey: ['application-center', 'current-user', state.token],
      queryFn: () => fetchAuthUser(import.meta.env.VITE_EMIS_USER_INFO_URL || `${apiBaseUrl}/v1/auth/me`, state.token),
      staleTime: 5 * 60 * 1000
    });
    authStore.getState().setUser(user);
  } catch (error) {
    contextError.value = error instanceof Error ? error.message : '用户信息加载失败';
  }
}

async function loadApplicationCatalog() {
  if (!projectId.value) {
    catalogLoading.value = false;
    catalogErrorStatus.value = contextErrorStatus.value || 500;
    catalogError.value = contextError.value || '缺少项目上下文，请从认证平台重新进入急诊综合系统。';
    return;
  }
  catalogLoading.value = true;
  catalogError.value = '';
  catalogErrorStatus.value = 0;
  try {
    const catalog = await fetchApplicationCatalog({
      apiBaseUrl,
      projectId: projectId.value,
      accessToken: authStore.getState().token
    });
    businessApplications.value = resolveBusinessApplications(catalog.applications || []);
  } catch (error) {
    businessApplications.value = [];
    catalogErrorStatus.value = error instanceof ApplicationCenterApiError ? error.status : 500;
    catalogError.value = error instanceof Error ? error.message : '应用目录加载失败';
  } finally {
    catalogLoading.value = false;
  }
}

function openApplication(application: BusinessApplication) {
  const pageMenus = application.menus.filter(item => item.nodeType === 'PAGE' && item.navigationVisible && item.path);
  const menu = pageMenus[0];
  if (menu) navigate(menu);
}

function navigate(menu: ApplicationMenu) {
  if (menu.external) {
    const result = resolveExternalMenuUrl(menu.path, {
      projectId: projectId.value,
      systemId,
      user: authSnapshot.value.user,
      query: route.query
    });
    if (!result.url) {
      ElMessage.warning(result.reason || '外部系统参数配置不完整');
      return;
    }
    window.open(result.url, '_blank', 'noopener,noreferrer');
    return;
  }
  if (menu.componentKey === 'doctor-order-entry') {
    const emgSeq = String(route.query.emgSeq || '').trim();
    if (!emgSeq) {
      ElMessage.warning('请先在医生患者列表中选择患者后开设医嘱');
      return;
    }
    const href = router.resolve({path: menu.path, query: route.query}).href;
    window.open(href, '_blank', 'noopener,noreferrer');
    return;
  }
  // fullscreen/bigscreen 与 standard 一样走单页路由：直接 push 菜单 path，
  // 布局由目标菜单 layout 决定，刷新/直达链接时按 path 重新解析菜单即可。
  if (route.path !== menu.path) void router.push({path: menu.path, query: route.query});
}

function goHome() {
  if (route.path !== '/') void router.push({path: '/', query: route.query});
}

/** 打开具备在床患者列表的护士工作站，作为患者级护理单的统一入口。 */
function openNursePatientList() {
  void router.push({path: '/nurse/order-execution', query: route.query});
}

function goBack() {
  if (window.history.length > 1) {
    router.back();
    return;
  }
  goHome();
}

function logout() {
  authStore.getState().clearAuth();
  window.location.assign(import.meta.env.VITE_EMIS_LOGIN_URL || '/login');
}

function retrySystemPage() {
  if (catalogError.value) {
    void loadCatalogWithGlobalLoading();
    return;
  }
  if (pageRenderError.value) {
    pageRenderError.value = '';
    pageRenderAttempt.value += 1;
    return;
  }
  window.location.reload();
}

function loadCatalogWithGlobalLoading() {
  return loading.track(() => loadApplicationCatalog(), {
    mode: 'global',
    message: '正在加载应用目录...',
    description: '正在同步当前项目的应用与菜单',
    animation: 'orbit'
  });
}

function handleCatalogChanged() {
  void loadApplicationCatalog();
}

watch(() => route.path, () => {
  pageRenderError.value = '';
});

onErrorCaptured(error => {
  pageRenderError.value = error instanceof Error ? error.message : '页面组件运行异常';
  return false;
});

onMounted(async () => {
  unsubscribeAuth = authStore.subscribe(state => {
    authSnapshot.value = state;
    if (state.projectId) projectId.value = state.projectId;
  });
  window.addEventListener('emis:application-catalog-changed', handleCatalogChanged);
  await loading.track(async () => {
    await Promise.all([resolveProjectContext(), loadCurrentUser()]);
    await loadApplicationCatalog();
  }, {
    mode: 'global',
    message: '正在进入急诊工作台...',
    description: '正在加载用户与项目数据',
    animation: 'orbit'
  });
});

onBeforeUnmount(() => {
  unsubscribeAuth?.();
  window.removeEventListener('emis:application-catalog-changed', handleCatalogChanged);
});
</script>

<template>
  <ElConfigProvider :locale="zhCn">
    <EmisLoadingHost />
    <RouteStatePage
      v-if="systemPage === 'not-found'"
      :path="route.path"
      @home="goHome"
      @back="goBack"
    />
    <ForbiddenPage
      v-else-if="systemPage === 'forbidden'"
      :path="route.path"
      :user-name="userName"
      @home="goHome"
      @back="goBack"
      @switch-account="logout"
    />
    <SystemErrorPage
      v-else-if="systemPage === 'error'"
      :message="systemPageMessage"
      @home="goHome"
      @retry="retrySystemPage"
    />
    <ApplicationCenter
      v-else-if="route.path === '/' || catalogLoading"
      :applications="businessApplications"
      :project-id="projectId"
      :user-name="userName"
      :department-name="departmentName"
      :loading="catalogLoading"
      :error="catalogError"
      @open="openApplication"
      @home="goHome"
      @retry="loadApplicationCatalog"
    />
    <BusinessApplicationShell
      v-else-if="currentApplication && currentMenu"
      :application="currentApplication"
      :active-menu="currentMenu"
      :user-name="userName"
      :department-name="departmentName"
      :api-base-url="apiBaseUrl"
      :access-token="authSnapshot.token"
      :notification-stream-url="notificationStreamUrl"
      :layout="currentLayout"
      :show-navigation="currentLayout === 'standard' && !['doctor-order-entry', 'document-template-designer'].includes(currentMenu.componentKey)"
      @home="goHome"
      @navigate="navigate"
      @logout="logout"
    >
      <section v-if="!projectId" class="context-error" role="alert">
        <strong>无法加载业务应用</strong>
        <span>{{ contextError || '缺少项目上下文，请从认证平台重新进入急诊综合系统。' }}</span>
      </section>
      <section v-else-if="missingPatientContext" class="patient-context-required" role="alert">
        <strong>请先选择患者</strong>
        <span>{{ currentMenu.title }}必须携带患者就诊序号 emgSeq。</span>
        <ElButton type="primary" @click="openNursePatientList">进入护士工作站</ElButton>
      </section>
      <Suspense v-else>
        <component
          :is="currentMenu.component"
          :key="`${route.path}:${pageRenderAttempt}`"
          :project-id="projectId"
          :api-base-url="apiBaseUrl"
          :access-token="authSnapshot.token"
          :user="authSnapshot.user"
          :embedded="currentApplication.id === 'document-center'"
        />
        <template #fallback>
          <div class="application-loading" aria-label="正在加载应用">
            <span></span><span></span><span></span>
          </div>
        </template>
      </Suspense>
    </BusinessApplicationShell>
  </ElConfigProvider>
</template>

<style scoped>
.context-error {
  display: grid;
  min-height: 360px;
  place-content: center;
  gap: 8px;
  padding: 28px;
  color: #7a8795;
  text-align: center;
}
.context-error strong { color: #344252; font-size: 17px; }
.context-error span { max-width: 460px; font-size: 13px; line-height: 1.6; }
.patient-context-required {
  display: grid;
  min-height: 360px;
  place-content: center;
  justify-items: center;
  gap: 9px;
  padding: 28px;
  color: #6d7d85;
  text-align: center;
}
.patient-context-required strong { color: #294752; font-size: 16px; }
.patient-context-required span { max-width: 440px; font-size: 12px; line-height: 1.6; }
.patient-context-required :deep(.el-button) { margin-top: 7px; }
.application-loading { display: grid; width: min(720px, calc(100% - 48px)); gap: 14px; padding: 36px 0; margin: 0 auto; }
.application-loading span { display: block; height: 72px; border-radius: 7px; background: linear-gradient(90deg, #edf1f5, #f7f9fb, #edf1f5); background-size: 220% 100%; }
.application-loading span:first-child { width: 48%; height: 34px; }
@media (prefers-reduced-motion: no-preference) { .application-loading span { animation: application-loading 1.2s ease-in-out infinite; } }
@keyframes application-loading { to { background-position: -120% 0; } }
</style>
