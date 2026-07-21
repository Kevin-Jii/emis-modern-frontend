<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref} from 'vue';
import {
  Activity,
  Bell,
  Building2,
  Check,
  ChevronDown,
  CircleCheck,
  Clock3,
  Grid2X2,
  History,
  Laptop,
  LogOut,
  Search,
  ShieldCheck,
  Star,
  UserRound
} from 'lucide-vue-next';
import {authStore, fetchAuthUser, queryClient, type AuthStoreState} from '@emis/shared-store';
import AppTile from './components/AppTile.vue';
import CommandPalette from './components/CommandPalette.vue';
import DockBar from './components/DockBar.vue';
import {directorySearchEntries, notifications, portalApps} from './data/portal-data';
import type {PortalApp, SearchEntry} from './types';

type AppFilter = 'all' | 'favorites' | 'recent';
type AuthLoadState = 'ready' | 'loading' | 'error';
type ViewTransitionDocument = Document & {startViewTransition?: (callback: () => void) => unknown};

const FAVORITES_KEY = 'emis.identity.favorites';
const RECENT_KEY = 'emis.identity.recent-apps';
const DEFAULT_FAVORITES = ['emergency', 'his', 'pacs', 'data-center', 'permissions'];

const organizations = [
  {id: 'main', name: '海州市中心医院', detail: '主院区'},
  {id: 'east', name: '海州市中心医院东院', detail: '东院区'},
  {id: 'group', name: '海州医疗集团', detail: '集团空间'}
];

function readStoredIds(key: string, fallback: string[]) {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) || 'null');
    return Array.isArray(value) ? value.filter(item => typeof item === 'string') : fallback;
  } catch {
    return fallback;
  }
}

const authSnapshot = ref<AuthStoreState>(authStore.getState());
const authLoadState = ref<AuthLoadState>('ready');
const authError = ref('');
const activeFilter = ref<AppFilter>('all');
const favoriteIds = ref(readStoredIds(FAVORITES_KEY, DEFAULT_FAVORITES));
const recentIds = ref(readStoredIds(RECENT_KEY, ['emergency', 'his', 'lis']));
const activeOrganizationId = ref('main');
const organizationMenuOpen = ref(false);
const accountMenuOpen = ref(false);
const notificationsOpen = ref(false);
const commandOpen = ref(false);
const launchingApp = ref<PortalApp | null>(null);
const toastMessage = ref('');
const now = ref(new Date());
const sideRail = ref<HTMLElement | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let clockTimer: ReturnType<typeof setInterval> | undefined;
let unsubscribeAuth: (() => void) | undefined;

const currentOrganization = computed(() => organizations.find(item => item.id === activeOrganizationId.value) ?? organizations[0]);
const currentUser = computed(() => authSnapshot.value.user);
const displayName = computed(() => currentUser.value?.empName || currentUser.value?.userName || '林知远');
const departmentName = computed(() => currentUser.value?.deptName || '急诊医学科');
const avatarText = computed(() => String(displayName.value).slice(-2));
const greeting = computed(() => {
  const hour = now.value.getHours();
  if (hour < 6) return '夜深了';
  if (hour < 12) return '上午好';
  if (hour < 18) return '下午好';
  return '晚上好';
});
const dateText = computed(() => new Intl.DateTimeFormat('zh-CN', {
  month: 'long',
  day: 'numeric',
  weekday: 'short'
}).format(now.value));
const timeText = computed(() => new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
}).format(now.value));

const favoriteApps = computed(() => favoriteIds.value
  .map(id => portalApps.find(app => app.id === id))
  .filter((app): app is PortalApp => Boolean(app)));
const recentApps = computed(() => recentIds.value
  .map(id => portalApps.find(app => app.id === id))
  .filter((app): app is PortalApp => Boolean(app)));
const visibleApps = computed(() => {
  if (activeFilter.value === 'favorites') return favoriteApps.value;
  if (activeFilter.value === 'recent') return recentApps.value;
  return portalApps;
});
const sectionTitle = computed(() => ({
  all: '全部应用',
  favorites: '收藏应用',
  recent: '最近使用'
})[activeFilter.value]);
const searchEntries = computed<SearchEntry[]>(() => [
  ...portalApps.map(app => ({
    id: `app-${app.id}`,
    title: app.name,
    subtitle: `${app.category}  v${app.version}`,
    kind: '应用' as const,
    icon: app.icon,
    app
  })),
  ...directorySearchEntries
]);

function persistIds(key: string, value: string[]) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

function showToast(message: string) {
  toastMessage.value = message;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMessage.value = '';
  }, 2800);
}

function closeMenus() {
  organizationMenuOpen.value = false;
  accountMenuOpen.value = false;
  notificationsOpen.value = false;
}

function toggleFavorite(app: PortalApp) {
  favoriteIds.value = favoriteIds.value.includes(app.id)
    ? favoriteIds.value.filter(id => id !== app.id)
    : [...favoriteIds.value, app.id];
  persistIds(FAVORITES_KEY, favoriteIds.value);
  showToast(favoriteIds.value.includes(app.id) ? `已收藏 ${app.name}` : `已取消收藏 ${app.name}`);
}

function rememberApp(app: PortalApp) {
  recentIds.value = [app.id, ...recentIds.value.filter(id => id !== app.id)].slice(0, 6);
  persistIds(RECENT_KEY, recentIds.value);
}

function setLaunchingApp(app: PortalApp | null) {
  const viewDocument = document as ViewTransitionDocument;
  if (viewDocument.startViewTransition) {
    viewDocument.startViewTransition(() => {
      launchingApp.value = app;
    });
    return;
  }
  launchingApp.value = app;
}

function launchApp(app: PortalApp) {
  if (app.status === 'maintenance') {
    showToast(`${app.name}正在维护，请稍后再试`);
    return;
  }

  rememberApp(app);
  setLaunchingApp(app);
  const launchUrl = app.launchUrl?.trim();
  window.setTimeout(() => {
    if (launchUrl) {
      window.location.assign(launchUrl);
      return;
    }
    setLaunchingApp(null);
    showToast(`${app.name}的接入地址尚未配置`);
  }, 850);
}

function chooseSearchEntry(entry: SearchEntry) {
  commandOpen.value = false;
  if (entry.app) {
    launchApp(entry.app);
    return;
  }
  showToast(`已定位到${entry.kind}：${entry.title}`);
}

function chooseOrganization(id: string) {
  activeOrganizationId.value = id;
  organizationMenuOpen.value = false;
  const organization = organizations.find(item => item.id === id);
  if (organization) showToast(`已切换至 ${organization.name}`);
}

function openNotifications() {
  notificationsOpen.value = !notificationsOpen.value;
  organizationMenuOpen.value = false;
  accountMenuOpen.value = false;
}

function showAllApps() {
  activeFilter.value = 'all';
  window.scrollTo({top: 0, behavior: 'smooth'});
}

function logout() {
  authStore.getState().clearAuth();
  accountMenuOpen.value = false;
  showToast('登录状态已清除');
  window.setTimeout(() => {
    window.location.assign(import.meta.env.VITE_EMIS_LOGIN_URL || '/login');
  }, 600);
}

function handleGlobalKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase('en-US') === 'k') {
    event.preventDefault();
    commandOpen.value = true;
    closeMenus();
  }
  if (event.key === 'Escape') {
    commandOpen.value = false;
    closeMenus();
  }
}

async function bootstrapAuthentication() {
  const params = new URLSearchParams(window.location.search);
  const callbackToken = params.get('access_token') || params.get('accessToken') || params.get('token') || '';
  const projectId = params.get('project_id') || params.get('projectId') || '';
  const current = authStore.getState();

  if (callbackToken && callbackToken !== current.token) {
    authStore.getState().setAuth({token: callbackToken, projectId: projectId || current.projectId});
  } else if (projectId && projectId !== current.projectId) {
    authStore.getState().setAuth({projectId});
  }

  if (callbackToken) {
    const cleanedUrl = new URL(window.location.href);
    ['access_token', 'accessToken', 'token', 'project_id', 'projectId'].forEach(key => cleanedUrl.searchParams.delete(key));
    window.history.replaceState({}, '', `${cleanedUrl.pathname}${cleanedUrl.search}${cleanedUrl.hash}`);
  }

  const auth = authStore.getState();
  if (!auth.token || auth.user) return;

  authLoadState.value = 'loading';
  try {
    const user = await queryClient.fetchQuery({
      queryKey: ['identity', 'auth-user', auth.token],
      queryFn: () => fetchAuthUser(import.meta.env.VITE_EMIS_USER_INFO_URL || '/api/v1/auth/me', auth.token),
      staleTime: 5 * 60 * 1000
    });
    authStore.getState().setUser(user);
    authLoadState.value = 'ready';
  } catch (error) {
    authLoadState.value = 'error';
    authError.value = error instanceof Error ? error.message : '身份确认失败';
  }
}

onMounted(() => {
  unsubscribeAuth = authStore.subscribe(state => {
    authSnapshot.value = state;
  });
  clockTimer = setInterval(() => {
    now.value = new Date();
  }, 30_000);
  document.addEventListener('keydown', handleGlobalKeydown);
  document.addEventListener('click', closeMenus);
  void bootstrapAuthentication();
});

onBeforeUnmount(() => {
  unsubscribeAuth?.();
  if (clockTimer) clearInterval(clockTimer);
  if (toastTimer) clearTimeout(toastTimer);
  document.removeEventListener('keydown', handleGlobalKeydown);
  document.removeEventListener('click', closeMenus);
});
</script>

<template>
  <div class="identity-portal">
    <header class="topbar">
      <a class="brand" href="/" aria-label="EMIS Identity Fabric 首页">
        <img src="/favicon.svg" alt="EMIS" />
        <span class="brand-copy">
          <strong>EMIS Identity Fabric</strong>
          <small>Enterprise Medical Identity Fabric</small>
        </span>
      </a>

      <div class="organization-control" @click.stop>
        <button
          class="organization-button"
          type="button"
          :aria-expanded="organizationMenuOpen"
          aria-haspopup="menu"
          @click="organizationMenuOpen = !organizationMenuOpen; accountMenuOpen = false; notificationsOpen = false"
        >
          <Building2 :size="17" :stroke-width="1.7" />
          <span>{{ currentOrganization?.name }}</span>
          <ChevronDown :size="15" :stroke-width="1.8" />
        </button>
        <Transition name="popover">
          <div v-if="organizationMenuOpen" class="header-popover organization-popover" role="menu">
            <button
              v-for="organization in organizations"
              :key="organization.id"
              type="button"
              role="menuitem"
              @click="chooseOrganization(organization.id)"
            >
              <span><strong>{{ organization.name }}</strong><small>{{ organization.detail }}</small></span>
              <Check v-if="organization.id === activeOrganizationId" :size="17" :stroke-width="2" />
            </button>
          </div>
        </Transition>
      </div>

      <div class="topbar-spacer" />

      <div class="current-time" aria-label="当前时间">
        <strong>{{ timeText }}</strong>
        <span>{{ dateText }}</span>
      </div>

      <button class="global-search" type="button" aria-label="打开全局搜索" @click="commandOpen = true; closeMenus()">
        <Search :size="17" :stroke-width="1.8" />
        <span>全局搜索</span>
        <kbd>Ctrl K</kbd>
      </button>

      <div class="auth-service" :class="authLoadState" :title="authError || '统一认证服务正常'">
        <span class="service-dot" aria-hidden="true" />
        <span>{{ authLoadState === 'loading' ? '正在验证' : authLoadState === 'error' ? '认证异常' : '身份已验证' }}</span>
      </div>

      <div class="notification-control" @click.stop>
        <button class="icon-button notification-button" type="button" aria-label="通知中心" title="通知中心" @click="openNotifications">
          <Bell :size="19" :stroke-width="1.7" />
          <span class="notification-count">2</span>
        </button>
        <Transition name="popover">
          <section v-if="notificationsOpen" class="header-popover notification-popover" aria-label="通知中心">
            <header><strong>通知中心</strong><span>2 条未读</span></header>
            <button v-for="item in notifications" :key="item.id" type="button">
              <span class="notice-state" :class="{unread: item.unread}" aria-hidden="true" />
              <span><strong>{{ item.title }}</strong><small>{{ item.detail }}</small></span>
              <time>{{ item.time }}</time>
            </button>
          </section>
        </Transition>
      </div>

      <div class="account-control" @click.stop>
        <button
          class="account-button"
          type="button"
          :aria-expanded="accountMenuOpen"
          aria-haspopup="menu"
          @click="accountMenuOpen = !accountMenuOpen; organizationMenuOpen = false; notificationsOpen = false"
        >
          <span class="avatar">{{ avatarText }}</span>
          <span class="account-copy"><strong>{{ displayName }}</strong><small>{{ departmentName }}</small></span>
          <ChevronDown :size="15" :stroke-width="1.8" />
        </button>
        <Transition name="popover">
          <div v-if="accountMenuOpen" class="header-popover account-popover" role="menu">
            <div class="account-summary">
              <span class="avatar large">{{ avatarText }}</span>
              <span><strong>{{ displayName }}</strong><small>{{ departmentName }}</small></span>
            </div>
            <button type="button" role="menuitem"><UserRound :size="17" />身份资料</button>
            <button type="button" role="menuitem" class="logout-action" @click="logout"><LogOut :size="17" />退出登录</button>
          </div>
        </Transition>
      </div>
    </header>

    <main class="portal-main">
      <section class="welcome" aria-labelledby="portal-title">
        <p>EMIS Identity Fabric</p>
        <h1 id="portal-title">{{ greeting }}，{{ displayName }}</h1>
        <div class="welcome-bottom">
          <span>One Identity. One Entry. Every Application.</span>
          <span class="session-label"><ShieldCheck :size="15" :stroke-width="1.8" />{{ currentOrganization?.detail }}安全会话</span>
        </div>
      </section>

      <div class="portal-layout">
        <section class="launcher" aria-labelledby="launcher-title">
          <header class="launcher-header">
            <div>
              <h2 id="launcher-title">{{ sectionTitle }}</h2>
              <span>{{ visibleApps.length }} 个可访问应用</span>
            </div>
            <div class="filter-control" role="tablist" aria-label="应用筛选">
              <button type="button" role="tab" :aria-selected="activeFilter === 'all'" :class="{active: activeFilter === 'all'}" @click="activeFilter = 'all'">
                <Grid2X2 :size="15" :stroke-width="1.8" />全部
              </button>
              <button type="button" role="tab" :aria-selected="activeFilter === 'favorites'" :class="{active: activeFilter === 'favorites'}" @click="activeFilter = 'favorites'">
                <Star :size="15" :stroke-width="1.8" />收藏
              </button>
              <button type="button" role="tab" :aria-selected="activeFilter === 'recent'" :class="{active: activeFilter === 'recent'}" @click="activeFilter = 'recent'">
                <Clock3 :size="15" :stroke-width="1.8" />最近
              </button>
            </div>
          </header>

          <TransitionGroup v-if="visibleApps.length" name="app-grid" tag="div" class="app-grid">
            <AppTile
              v-for="app in visibleApps"
              :key="app.id"
              :app="app"
              :favorite="favoriteIds.includes(app.id)"
              :recent="recentIds.includes(app.id)"
              @launch="launchApp"
              @favorite="toggleFavorite"
            />
          </TransitionGroup>

          <div v-else class="empty-apps">
            <Star :size="34" :stroke-width="1.4" />
            <strong>还没有收藏应用</strong>
            <span>在应用卡片右上角添加收藏</span>
            <button type="button" @click="activeFilter = 'all'">查看全部应用</button>
          </div>
        </section>

        <aside ref="sideRail" class="side-rail" aria-label="身份与系统状态">
          <section class="rail-section identity-status">
            <header>
              <span class="rail-icon"><ShieldCheck :size="20" :stroke-width="1.7" /></span>
              <div><h2>身份状态</h2><span>统一认证会话</span></div>
            </header>
            <div class="identity-verdict">
              <CircleCheck :size="23" :stroke-width="1.7" />
              <span><strong>身份可信</strong><small>多因素认证已生效</small></span>
            </div>
            <dl>
              <div><dt>SSO 会话</dt><dd>有效</dd></div>
              <div><dt>访问策略</dt><dd>3 项已应用</dd></div>
              <div><dt>会话到期</dt><dd>17:42</dd></div>
            </dl>
          </section>

          <section class="rail-section">
            <header class="rail-title"><div><h2>通知</h2><span>身份与应用动态</span></div><Bell :size="18" :stroke-width="1.7" /></header>
            <div class="rail-list notifications-list">
              <button v-for="item in notifications.slice(0, 3)" :key="item.id" type="button">
                <span class="notice-state" :class="{unread: item.unread}" aria-hidden="true" />
                <span><strong>{{ item.title }}</strong><small>{{ item.detail }}</small><time>{{ item.time }}</time></span>
              </button>
            </div>
          </section>

          <section class="rail-section">
            <header class="rail-title"><div><h2>最近活动</h2><span>登录与应用访问</span></div><History :size="18" :stroke-width="1.7" /></header>
            <div class="activity-list">
              <div><span class="activity-icon"><Laptop :size="17" :stroke-width="1.7" /></span><span><strong>MacBook Pro</strong><small>医院内网  10:26</small></span></div>
              <div><span class="activity-icon"><Grid2X2 :size="17" :stroke-width="1.7" /></span><span><strong>急诊综合系统</strong><small>今天  09:42</small></span></div>
            </div>
          </section>

          <section class="rail-section system-status">
            <header class="rail-title"><div><h2>系统状态</h2><span>身份基础设施</span></div><Activity :size="18" :stroke-width="1.7" /></header>
            <div class="service-list">
              <div><span>认证服务</span><strong><i />正常</strong></div>
              <div><span>应用网关</span><strong><i />正常</strong></div>
              <div><span>目录同步</span><strong><i />正常</strong></div>
            </div>
          </section>
        </aside>
      </div>
    </main>

    <DockBar :apps="favoriteApps.slice(0, 6)" @launch="launchApp" @show-all="showAllApps" />

    <CommandPalette :open="commandOpen" :entries="searchEntries" @close="commandOpen = false" @select="chooseSearchEntry" />

    <Transition name="launch">
      <div v-if="launchingApp" class="launch-overlay" role="status" aria-live="polite">
        <span class="launch-icon" :class="`tone-${launchingApp.tone}`">
          <component :is="launchingApp.icon" :size="42" :stroke-width="1.5" />
        </span>
        <strong>{{ launchingApp.name }}</strong>
        <span>正在建立安全会话</span>
        <span class="launch-progress" aria-hidden="true"><i /></span>
      </div>
    </Transition>

    <Transition name="toast">
      <div v-if="toastMessage" class="toast" role="status" aria-live="polite">
        <CircleCheck :size="18" :stroke-width="1.8" />
        {{ toastMessage }}
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.identity-portal { min-height: 100dvh; color: var(--text-primary); }

.topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  width: 100%;
  height: 72px;
  align-items: center;
  gap: 14px;
  padding: 0 28px;
  border-bottom: 1px solid var(--line);
  background: rgba(7, 15, 29, 0.76);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
  backdrop-filter: blur(24px) saturate(140%);
}

.brand {
  display: flex;
  min-width: 224px;
  align-items: center;
  gap: 11px;
  color: inherit;
  text-decoration: none;
}

.brand img { width: 38px; height: 38px; border-radius: 9px; box-shadow: 0 8px 20px rgba(31, 96, 219, 0.28); }
.brand-copy,
.account-copy { display: grid; min-width: 0; gap: 3px; }
.brand-copy strong { color: #f1f5fb; font-size: 14px; font-weight: 670; }
.brand-copy small { color: #71829d; font-size: 9px; }

.organization-control,
.notification-control,
.account-control { position: relative; }

.organization-button,
.account-button,
.global-search,
.icon-button {
  border: 1px solid transparent;
  color: var(--text-secondary);
  background: transparent;
  cursor: pointer;
  font: inherit;
}

.organization-button {
  display: flex;
  max-width: 240px;
  min-height: 38px;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  border-radius: 7px;
}

.organization-button span { overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.organization-button:hover,
.organization-button:focus-visible,
.account-button:hover,
.account-button:focus-visible { border-color: var(--line-strong); color: var(--text-primary); background: rgba(255, 255, 255, 0.05); outline: none; }
.topbar-spacer { flex: 1 1 auto; }

.current-time { display: grid; min-width: 86px; gap: 2px; text-align: right; font-variant-numeric: tabular-nums; }
.current-time strong { color: #dbe6f7; font-size: 13px; font-weight: 600; }
.current-time span { color: #6f819d; font-size: 10px; }

.global-search {
  display: grid;
  width: clamp(168px, 14vw, 226px);
  min-height: 38px;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  padding: 0 9px 0 12px;
  border-color: var(--line);
  border-radius: 7px;
  color: #7e91af;
  background: rgba(255, 255, 255, 0.035);
  text-align: left;
}

.global-search:hover,
.global-search:focus-visible { border-color: rgba(96, 149, 249, 0.54); color: #adbfdb; background: rgba(65, 116, 216, 0.09); outline: none; }
.global-search span { overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.global-search kbd { padding: 3px 6px; border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 4px; color: #7184a1; background: rgba(0, 0, 0, 0.14); font-family: inherit; font-size: 9px; white-space: nowrap; }

.auth-service {
  display: flex;
  min-height: 34px;
  align-items: center;
  gap: 7px;
  padding: 0 9px;
  border: 1px solid rgba(76, 217, 185, 0.16);
  border-radius: 18px;
  color: #9ccfc5;
  background: rgba(43, 166, 142, 0.08);
  font-size: 10px;
  white-space: nowrap;
}

.service-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--success); box-shadow: 0 0 0 3px rgba(72, 214, 185, 0.1); }
.auth-service.loading .service-dot { background: #65a2ff; animation: pulse 1.3s ease-in-out infinite; }
.auth-service.error { border-color: rgba(241, 132, 145, 0.2); color: #f0a6ae; background: rgba(198, 75, 93, 0.08); }
.auth-service.error .service-dot { background: #ed8794; box-shadow: 0 0 0 3px rgba(237, 135, 148, 0.1); }

.icon-button { display: grid; width: 38px; height: 38px; place-items: center; padding: 0; border-radius: 50%; }
.icon-button:hover,
.icon-button:focus-visible { color: #e4edfa; background: rgba(255, 255, 255, 0.06); outline: none; }
.notification-count { position: absolute; top: 3px; right: 1px; display: grid; width: 16px; height: 16px; place-items: center; border: 2px solid #091325; border-radius: 50%; color: #f1f6fd; background: #4f83e7; font-size: 8px; font-weight: 700; }

.account-button { display: flex; min-width: 146px; min-height: 44px; align-items: center; gap: 9px; padding: 3px 7px 3px 4px; border-radius: 8px; text-align: left; }
.avatar { display: grid; width: 34px; height: 34px; flex: 0 0 34px; place-items: center; border: 1px solid rgba(111, 157, 244, 0.46); border-radius: 50%; color: #eff5ff; background: linear-gradient(145deg, #4f83e7, #294c9d); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25); font-size: 11px; font-weight: 700; }
.account-copy { flex: 1; }
.account-copy strong { color: #dce6f5; font-size: 11px; font-weight: 620; }
.account-copy small { color: #6f819d; font-size: 9px; }

.header-popover {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 35;
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: 8px;
  background: rgba(13, 24, 43, 0.97);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 24px 60px rgba(0, 4, 14, 0.5);
  backdrop-filter: blur(22px) saturate(130%);
}

.organization-popover { right: auto; left: 0; width: 286px; padding: 6px; }
.organization-popover button,
.account-popover > button { display: flex; width: 100%; min-height: 48px; align-items: center; gap: 10px; padding: 7px 10px; border: 0; border-radius: 6px; color: #93a5c0; background: transparent; cursor: pointer; font: inherit; text-align: left; }
.organization-popover button:hover,
.organization-popover button:focus-visible,
.account-popover > button:hover,
.account-popover > button:focus-visible { color: #e4ebf7; background: rgba(83, 133, 227, 0.12); outline: none; }
.organization-popover button > span { display: grid; flex: 1; gap: 3px; }
.organization-popover strong { color: #dce5f4; font-size: 12px; font-weight: 620; }
.organization-popover small { color: #71839f; font-size: 10px; }

.notification-popover { width: min(380px, calc(100vw - 24px)); }
.notification-popover header { display: flex; align-items: center; justify-content: space-between; padding: 15px 16px 12px; border-bottom: 1px solid var(--line); }
.notification-popover header strong { color: #e5edf8; font-size: 13px; }
.notification-popover header span { color: #7790b7; font-size: 10px; }
.notification-popover > button { display: grid; width: 100%; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; gap: 10px; padding: 13px 15px; border: 0; border-bottom: 1px solid rgba(255, 255, 255, 0.06); color: #6f829f; background: transparent; cursor: pointer; font: inherit; text-align: left; }
.notification-popover > button:last-child { border-bottom: 0; }
.notification-popover > button:hover,
.notification-popover > button:focus-visible { background: rgba(255, 255, 255, 0.04); outline: none; }
.notification-popover > button > span:nth-child(2) { display: grid; gap: 4px; }
.notification-popover strong { color: #d5dfed; font-size: 12px; font-weight: 600; }
.notification-popover small { color: #7385a0; font-size: 10px; }
.notification-popover time { font-size: 9px; white-space: nowrap; }

.notice-state { width: 6px; height: 6px; margin-top: 5px; border-radius: 50%; background: #56677f; }
.notice-state.unread { background: #5b96ff; box-shadow: 0 0 0 3px rgba(91, 150, 255, 0.1); }
.account-popover { width: 218px; padding: 6px; }
.account-summary { display: flex; align-items: center; gap: 10px; margin-bottom: 5px; padding: 11px 10px 13px; border-bottom: 1px solid var(--line); }
.avatar.large { width: 40px; height: 40px; flex-basis: 40px; }
.account-summary > span:last-child { display: grid; min-width: 0; gap: 3px; }
.account-summary strong { color: #e2eaf6; font-size: 12px; }
.account-summary small { color: #71839e; font-size: 10px; }
.account-popover > button { min-height: 38px; }
.account-popover .logout-action { color: #e898a3; }

.portal-main { width: min(1600px, 100%); margin: 0 auto; padding: 58px 38px 142px; }
.welcome { margin-bottom: 48px; }
.welcome > p { margin: 0 0 12px; color: #6d93d9; font-size: 12px; font-weight: 650; }
.welcome h1 { margin: 0; color: #f0f4fa; font-size: 38px; font-weight: 630; line-height: 1.2; }
.welcome-bottom { display: flex; max-width: 880px; align-items: center; justify-content: space-between; gap: 18px; margin-top: 14px; color: #7f91ad; font-size: 13px; }
.session-label { display: inline-flex; align-items: center; gap: 7px; color: #85a0ca; white-space: nowrap; }

.portal-layout { display: grid; grid-template-columns: minmax(0, 1fr) 286px; gap: 42px; align-items: start; }
.launcher { min-width: 0; }
.launcher-header { display: flex; min-height: 44px; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 18px; }
.launcher-header > div:first-child { display: flex; align-items: baseline; gap: 10px; }
.launcher-header h2,
.rail-section h2 { margin: 0; color: #dfe7f3; font-size: 15px; font-weight: 650; }
.launcher-header > div:first-child > span { color: #667892; font-size: 11px; }

.filter-control { display: flex; gap: 2px; padding: 3px; border: 1px solid var(--line); border-radius: 8px; background: rgba(255, 255, 255, 0.025); }
.filter-control button { display: inline-flex; min-height: 32px; align-items: center; gap: 6px; padding: 0 10px; border: 0; border-radius: 5px; color: #7486a1; background: transparent; cursor: pointer; font: inherit; font-size: 11px; white-space: nowrap; }
.filter-control button:hover,
.filter-control button:focus-visible { color: #b7c7de; outline: none; }
.filter-control button.active { color: #e6edf8; background: rgba(83, 133, 227, 0.16); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06); }

.app-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.app-grid-enter-active,
.app-grid-leave-active,
.app-grid-move { transition: opacity 260ms ease, transform 420ms cubic-bezier(0.16, 1, 0.3, 1); }
.app-grid-enter-from,
.app-grid-leave-to { opacity: 0; transform: scale(0.96) translateY(10px); }
.app-grid-leave-active { position: absolute; }

.empty-apps { display: grid; min-height: 360px; place-items: center; align-content: center; gap: 9px; border: 1px dashed var(--line-strong); border-radius: 8px; color: #6f829e; text-align: center; }
.empty-apps strong { color: #ccd7e8; font-size: 15px; }
.empty-apps span { font-size: 12px; }
.empty-apps button { margin-top: 8px; min-height: 36px; padding: 0 14px; border: 1px solid rgba(95, 146, 244, 0.36); border-radius: 6px; color: #caddfa; background: rgba(75, 126, 224, 0.12); cursor: pointer; font: inherit; font-size: 12px; }

.side-rail { min-width: 0; border-left: 1px solid var(--line); }
.rail-section { padding: 0 0 24px 24px; }
.rail-section + .rail-section { padding-top: 24px; border-top: 1px solid var(--line); }
.rail-section header,
.rail-title { display: flex; align-items: center; gap: 11px; }
.rail-section header > div,
.rail-title > div { display: grid; flex: 1; gap: 3px; }
.rail-section header span,
.rail-title span { color: #6f819b; font-size: 10px; }
.rail-icon { display: grid; width: 38px; height: 38px; place-items: center; border: 1px solid rgba(76, 217, 185, 0.2); border-radius: 8px; color: #7ce0ca; background: rgba(48, 181, 154, 0.09); }
.identity-verdict { display: flex; align-items: center; gap: 10px; margin: 19px 0; color: #59d5bd; }
.identity-verdict > span { display: grid; gap: 3px; }
.identity-verdict strong { color: #dce8f4; font-size: 13px; }
.identity-verdict small { color: #6f819b; font-size: 10px; }
.identity-status dl { display: grid; gap: 10px; margin: 0; }
.identity-status dl > div { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.identity-status dt { color: #7385a0; font-size: 11px; }
.identity-status dd { margin: 0; color: #b6c6dd; font-size: 11px; font-weight: 600; }
.rail-title { margin-bottom: 16px; color: #7486a0; }

.rail-list,
.activity-list,
.service-list { display: grid; }
.notifications-list button { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 9px; padding: 9px 0; border: 0; color: #6e819d; background: transparent; cursor: pointer; font: inherit; text-align: left; }
.notifications-list button:focus-visible { outline: 1px solid #5b96ff; outline-offset: 4px; }
.notifications-list button > span:last-child { display: grid; min-width: 0; gap: 3px; }
.notifications-list strong { overflow: hidden; color: #bdc9da; font-size: 11px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.notifications-list small,
.notifications-list time { color: #697b96; font-size: 9px; }
.notifications-list time { margin-top: 2px; }
.activity-list { gap: 13px; }
.activity-list > div { display: flex; align-items: center; gap: 10px; }
.activity-icon { display: grid; width: 34px; height: 34px; place-items: center; border: 1px solid var(--line); border-radius: 7px; color: #8fa7cc; background: rgba(255, 255, 255, 0.025); }
.activity-list > div > span:last-child { display: grid; gap: 3px; }
.activity-list strong { color: #bfcbdc; font-size: 11px; font-weight: 600; }
.activity-list small { color: #6a7c97; font-size: 9px; }
.service-list { gap: 10px; }
.service-list > div { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: #7486a0; font-size: 11px; }
.service-list strong { display: inline-flex; align-items: center; gap: 6px; color: #8fc9bd; font-size: 10px; font-weight: 600; }
.service-list i { width: 6px; height: 6px; border-radius: 50%; background: #49d2b6; box-shadow: 0 0 0 3px rgba(73, 210, 182, 0.09); }

.launch-overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 12px;
  color: #e7eef8;
  background: rgba(4, 10, 21, 0.94);
  backdrop-filter: blur(28px);
}
.launch-icon { --launch-accent: #5b96ff; display: grid; width: 84px; height: 84px; place-items: center; margin-bottom: 7px; border: 1px solid color-mix(in srgb, var(--launch-accent) 42%, transparent); border-radius: 18px; color: #eff5ff; background: linear-gradient(145deg, color-mix(in srgb, var(--launch-accent) 68%, #31466f), color-mix(in srgb, var(--launch-accent) 28%, #07142a)); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 22px 50px color-mix(in srgb, var(--launch-accent) 15%, transparent); view-transition-name: app-launch-icon; }
.launch-icon.tone-cyan { --launch-accent: #45c7f0; }
.launch-icon.tone-teal { --launch-accent: #43d7bd; }
.launch-icon.tone-indigo { --launch-accent: #7d8cff; }
.launch-icon.tone-violet { --launch-accent: #a78bfa; }
.launch-overlay strong { font-size: 17px; font-weight: 640; }
.launch-overlay > span:not(.launch-icon, .launch-progress) { color: #8092ae; font-size: 12px; }
.launch-progress { width: 150px; height: 2px; margin-top: 10px; overflow: hidden; border-radius: 2px; background: rgba(255, 255, 255, 0.08); }
.launch-progress i { display: block; width: 48%; height: 100%; background: #6b9efc; animation: launch-progress 850ms ease-in-out infinite; }

.toast { position: fixed; right: 24px; bottom: 28px; z-index: 60; display: flex; max-width: min(380px, calc(100vw - 32px)); min-height: 44px; align-items: center; gap: 9px; padding: 9px 13px; border: 1px solid rgba(105, 160, 255, 0.28); border-radius: 7px; color: #dbe8fb; background: rgba(15, 29, 52, 0.94); box-shadow: 0 18px 46px rgba(0, 4, 14, 0.38); backdrop-filter: blur(18px); font-size: 12px; }

.popover-enter-active,
.popover-leave-active,
.toast-enter-active,
.toast-leave-active,
.launch-enter-active,
.launch-leave-active { transition: opacity 180ms ease, transform 320ms cubic-bezier(0.16, 1, 0.3, 1); }
.popover-enter-from,
.popover-leave-to { opacity: 0; transform: translateY(-8px) scale(0.98); }
.toast-enter-from,
.toast-leave-to { opacity: 0; transform: translateY(10px); }
.launch-enter-from,
.launch-leave-to { opacity: 0; }
.launch-enter-from .launch-icon { transform: scale(0.72); }

@keyframes pulse { 50% { opacity: 0.42; transform: scale(0.78); } }
@keyframes launch-progress { from { transform: translateX(-110%); } to { transform: translateX(310%); } }

@media (max-width: 1320px) {
  .topbar { padding: 0 20px; }
  .brand { min-width: auto; }
  .brand-copy small,
  .current-time,
  .auth-service span:last-child { display: none; }
  .auth-service { width: 34px; justify-content: center; padding: 0; }
  .portal-main { padding-right: 28px; padding-left: 28px; }
  .app-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 980px) {
  .organization-button span,
  .account-copy { display: none; }
  .organization-button { width: 38px; justify-content: center; padding: 0; }
  .account-button { min-width: auto; padding-right: 4px; }
  .account-button > svg { display: none; }
  .global-search { width: 170px; }
  .portal-layout { grid-template-columns: minmax(0, 1fr); }
  .side-rail { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 24px; border-top: 1px solid var(--line); border-left: 0; }
  .rail-section { padding: 24px 0; }
  .rail-section:nth-child(even) { padding-left: 24px; border-left: 1px solid var(--line); }
  .rail-section + .rail-section { border-top: 0; }
}

@media (max-width: 720px) {
  .topbar { height: 62px; gap: 8px; padding: 0 12px; }
  .brand img { width: 34px; height: 34px; }
  .brand-copy strong { font-size: 12px; }
  .global-search { width: 38px; min-height: 38px; grid-template-columns: 1fr; place-items: center; padding: 0; }
  .global-search span,
  .global-search kbd,
  .auth-service { display: none; }
  .icon-button { width: 36px; height: 36px; }
  .notification-count { top: 1px; }
  .avatar { width: 32px; height: 32px; flex-basis: 32px; }
  .portal-main { padding: 36px 16px 122px; }
  .welcome { margin-bottom: 34px; }
  .welcome h1 { font-size: 30px; }
  .welcome-bottom { align-items: flex-start; flex-direction: column; gap: 8px; }
  .launcher-header { align-items: flex-start; flex-direction: column; }
  .filter-control { width: 100%; }
  .filter-control button { flex: 1; justify-content: center; }
  .app-grid { gap: 12px; }
  .side-rail { grid-template-columns: minmax(0, 1fr); margin-top: 18px; }
  .rail-section:nth-child(even) { padding-left: 0; border-left: 0; }
  .rail-section + .rail-section { border-top: 1px solid var(--line); }
  .toast { right: 16px; bottom: 90px; }
}

@media (max-width: 480px) {
  .brand-copy { display: none; }
  .organization-popover { left: -46px; width: min(286px, calc(100vw - 24px)); }
  .notification-popover { right: -56px; }
  .account-popover { right: -4px; }
  .welcome h1 { font-size: 27px; }
  .welcome-bottom > span:first-child { max-width: 260px; line-height: 1.5; }
  .app-grid { grid-template-columns: minmax(0, 1fr); }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after { scroll-behavior: auto !important; animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }
}

@media (prefers-reduced-transparency: reduce) {
  .topbar,
  .header-popover,
  .toast { background: #0b1629; backdrop-filter: none; }
  .launch-overlay { background: #07101f; backdrop-filter: none; }
}
</style>
