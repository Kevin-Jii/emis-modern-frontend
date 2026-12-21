<script setup lang="ts">
import {Back, FullScreen, SwitchButton, TopRight} from '@element-plus/icons-vue';
import {ElMenu, ElMenuItem, ElSubMenu, ElTooltip} from 'element-plus';
import {computed} from 'vue';
import type {ApplicationMenu, BusinessApplication} from '../application-registry';
import {isFullscreenMenuLayout, type MenuLayout} from '../menu-layout';
import GlobalNotificationCenter from './GlobalNotificationCenter.vue';

const props = withDefaults(defineProps<{
  application: BusinessApplication;
  activeMenu: ApplicationMenu;
  userName: string;
  departmentName: string;
  apiBaseUrl: string;
  accessToken?: string;
  notificationStreamUrl?: string;
  showNavigation?: boolean;
  /** standard=顶栏+左侧菜单；fullscreen/bigscreen=单页全屏，仅悬浮返回入口。 */
  layout?: MenuLayout;
}>(), {
  accessToken: '',
  notificationStreamUrl: '',
  showNavigation: true,
  layout: 'standard'
});

const emit = defineEmits<{
  home: [];
  navigate: [menu: ApplicationMenu];
  logout: [];
}>();

const groupedMenus = computed(() => {
  const allDirectories = new Map(props.application.menus
    .filter(item => item.nodeType === 'DIRECTORY')
    .map(item => [item.menuId, item]));
  const pageMenus = props.application.menus.filter(item => item.nodeType !== 'DIRECTORY' && item.navigationVisible);
  const result: Array<{
    name: string;
    key: string;
    menus: ApplicationMenu[];
    singleMenu?: ApplicationMenu;
    directoryMenu?: ApplicationMenu;
  }> = [];
  for (const item of props.application.menus) {
    if (item.nodeType === 'DIRECTORY') {
      if (!item.navigationVisible) continue;
      const menus = pageMenus.filter(menu => menu.parentMenuId === item.menuId);
      if (menus.length) result.push({name: item.title, key: `directory:${item.menuId}`, menus, directoryMenu: item});
      continue;
    }
    if (!item.navigationVisible || (item.parentMenuId && allDirectories.has(item.parentMenuId))) continue;
    result.push({name: item.title, key: `menu:${item.menuId}`, menus: [item], singleMenu: item});
  }
  return result;
});
const defaultOpeneds = computed(() => groupedMenus.value
  .filter(group => !group.singleMenu && group.menus.some(menu => menu.menuId === props.activeMenu.menuId))
  .map(group => group.key));

const fullscreen = computed(() => isFullscreenMenuLayout(props.layout));

/** 大屏/全屏页切换浏览器全屏，投屏时隐藏浏览器边框；失败时静默保持窗口内全屏。 */
function toggleBrowserFullscreen() {
  if (document.fullscreenElement) {
    void document.exitFullscreen().catch(() => undefined);
    return;
  }
  void document.documentElement.requestFullscreen?.().catch(() => undefined);
}

function handleMenuSelect(menuId: string) {
  const menu = props.application.menus.find(item => String(item.menuId) === menuId);
  if (menu) emit('navigate', menu);
}
</script>

<template>
  <div
    class="business-shell"
    :style="{'--app-color': application.color, '--app-soft': application.softColor}"
  >
    <section class="business-main" :class="{fullscreen}">
      <header v-if="!fullscreen" class="business-topbar">
        <button class="business-breadcrumb" type="button" title="返回工作台" aria-label="返回工作台" @click="emit('home')">
          <img class="business-suite-logo" src="/favicon.svg" alt="" />
          <span>{{ application.name }}</span>
          <strong>{{ activeMenu.title }}</strong>
        </button>
        <div id="business-navbar-context" class="business-navbar-context" aria-live="polite"></div>
        <GlobalNotificationCenter
          :api-base-url="apiBaseUrl"
          :access-token="accessToken"
          :stream-url="notificationStreamUrl"
        />
        <div class="business-account">
          <span class="business-account-copy">
            <strong>{{ userName }}</strong>
            <small>{{ departmentName }}</small>
          </span>
          <span class="business-account-avatar">{{ userName.slice(-1) || '用' }}</span>
          <button type="button" title="退出登录" @click="emit('logout')"><SwitchButton /></button>
        </div>
      </header>

      <div class="business-workspace" :class="{'navigation-hidden': fullscreen || !showNavigation, fullscreen}">
        <nav v-if="!fullscreen && showNavigation" class="business-side-navigation" :aria-label="`${application.name}菜单`">
          <ElMenu
            :key="application.applicationId"
            class="business-vertical-menu"
            :default-active="String(activeMenu.menuId)"
            :default-openeds="defaultOpeneds"
            @select="handleMenuSelect"
          >
            <template v-for="group in groupedMenus" :key="group.key">
              <ElMenuItem
                v-if="group.singleMenu"
                :index="String(group.singleMenu.menuId)"
                :disabled="group.singleMenu.external && !group.singleMenu.externalConfigured"
              >
                <ElTooltip
                  :disabled="!group.singleMenu.external"
                  :content="group.singleMenu.externalConfigured ? '在新页面打开' : '未配置跳转参数，暂不可用'"
                  placement="right"
                >
                  <span class="business-menu-label">
                    <span class="business-menu-icon" aria-hidden="true"><component :is="group.singleMenu.icon" /></span>
                    <span>{{ group.singleMenu.title }}</span>
                    <TopRight v-if="group.singleMenu.external" class="external-launch-icon" aria-hidden="true" />
                  </span>
                </ElTooltip>
              </ElMenuItem>
              <ElSubMenu v-else :index="group.key">
                <template #title>
                  <span class="business-menu-icon" aria-hidden="true"><component :is="group.directoryMenu?.icon" /></span>
                  <span>{{ group.name }}</span>
                </template>
                <ElMenuItem v-for="menu in group.menus" :key="menu.id" :index="String(menu.menuId)" :disabled="menu.external && !menu.externalConfigured">
                  <ElTooltip
                    :disabled="!menu.external"
                    :content="menu.externalConfigured ? '在新页面打开' : '未配置跳转参数，暂不可用'"
                    placement="right"
                  >
                    <span class="business-menu-label">
                      <span class="business-menu-icon" aria-hidden="true"><component :is="menu.icon" /></span>
                      <span>{{ menu.title }}</span>
                      <TopRight v-if="menu.external" class="external-launch-icon" aria-hidden="true" />
                    </span>
                  </ElTooltip>
                </ElMenuItem>
              </ElSubMenu>
            </template>
          </ElMenu>
        </nav>

        <main class="business-content">
          <slot />
        </main>
        <div v-if="fullscreen" class="fullscreen-floating-actions" role="toolbar" aria-label="全屏页面操作">
          <button type="button" title="返回工作台" aria-label="返回工作台" @click="emit('home')"><Back /></button>
          <button type="button" title="浏览器全屏" aria-label="浏览器全屏" @click="toggleBrowserFullscreen"><FullScreen /></button>
          <button type="button" title="退出登录" aria-label="退出登录" @click="emit('logout')"><SwitchButton /></button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.business-shell { width: 100%; height: 100dvh; overflow: hidden; color: #25313d; background: #f5f7fa; }
.business-main { display: grid; min-width: 0; min-height: 0; height: 100%; grid-template-rows: 56px minmax(0, 1fr); overflow: hidden; }
.business-topbar {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 0 22px;
  color: #fff;
  background: #0b56ad;
  box-shadow: 0 1px 4px rgb(0 37 98 / 18%);
}
.business-breadcrumb,
.business-account { display: flex; min-width: 0; align-items: center; }
.business-breadcrumb {
  gap: 9px;
  padding: 0;
  border: 0;
  color: rgb(255 255 255 / 78%);
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  text-align: left;
}
.business-breadcrumb:hover { color: #fff; }
.business-breadcrumb:focus-visible { outline: 2px solid rgb(255 255 255 / 82%); outline-offset: 4px; }
.business-suite-logo {
  width: 22px;
  height: 22px;
  flex: 0 0 22px;
  margin-right: 2px;
  border-radius: 5px;
}
.business-breadcrumb button,
.business-account button {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  color: #fff;
  background: transparent;
  cursor: pointer;
}
.business-breadcrumb button:hover,
.business-account button:hover { color: #fff; background: rgb(255 255 255 / 14%); }
.business-breadcrumb svg,
.business-account button svg { width: 17px; height: 17px; }
.business-breadcrumb strong { overflow: hidden; color: #fff; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.business-breadcrumb strong::before { content: '/'; margin-right: 9px; color: rgb(255 255 255 / 42%); font-weight: 400; }
.business-navbar-context { display: flex; min-width: 0; flex: 1 1 auto; align-items: center; overflow: hidden; }

.business-account { gap: 9px; }
.business-account-copy { display: grid; justify-items: end; gap: 1px; }
.business-account-copy strong { font-size: 11px; }
.business-account-copy small { color: rgb(255 255 255 / 72%); font-size: 10px; }
.business-account-avatar {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: rgb(255 255 255 / 15%);
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 24%);
  font-size: 11px;
  font-weight: 700;
}

.business-workspace { display: grid; width: 100%; height: 100%; min-width: 0; min-height: 0; max-height: calc(100dvh - 56px); grid-template-columns: 192px minmax(0, 1fr); overflow: hidden; }
.business-workspace.navigation-hidden { grid-template-columns: minmax(0, 1fr); }
.business-main.fullscreen { grid-template-rows: minmax(0, 1fr); }
.business-workspace.fullscreen { max-height: 100dvh; }
.fullscreen-floating-actions {
  position: fixed;
  top: 12px;
  right: 12px;
  z-index: 60;
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgb(15 23 42 / 55%);
  box-shadow: 0 4px 16px rgb(0 0 0 / 25%);
  opacity: 0.35;
  transition: opacity 0.18s ease;
}
.fullscreen-floating-actions:hover,
.fullscreen-floating-actions:focus-within { opacity: 1; }
.fullscreen-floating-actions button {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 50%;
  color: #fff;
  background: transparent;
  cursor: pointer;
}
.fullscreen-floating-actions button:hover { background: rgb(255 255 255 / 18%); }
.fullscreen-floating-actions button:focus-visible { outline: 2px solid rgb(255 255 255 / 85%); outline-offset: 2px; }
.fullscreen-floating-actions svg { width: 16px; height: 16px; }
.business-side-navigation { width: 100%; height: 100%; min-width: 0; min-height: 0; max-height: 100%; overflow-x: hidden; overflow-y: auto; overscroll-behavior-y: contain; border-right: 1px solid #dfe5eb; background: #fff; scrollbar-gutter: stable; }
.business-vertical-menu {
  min-height: 100%;
  border-right: 0;
  --el-menu-bg-color: #fff;
  --el-menu-text-color: #526171;
  --el-menu-hover-bg-color: #f2f6fa;
  --el-menu-active-color: var(--app-color, #0b56ad);
  --el-menu-item-height: 42px;
  --el-menu-sub-item-height: 38px;
}
.business-vertical-menu :deep(.el-menu-item),
.business-vertical-menu :deep(.el-sub-menu__title) { min-width: 0; gap: 6px; padding-right: 12px; font-size: 12px; }
.business-vertical-menu :deep(.el-menu-item.is-active) { background: var(--app-soft, #eaf3fd); font-weight: 650; }
.business-vertical-menu :deep(.el-sub-menu.is-active > .el-sub-menu__title) { color: var(--app-color, #0b56ad); }
.business-vertical-menu :deep(.el-sub-menu .el-menu-item) { min-width: 0; padding-left: 34px; }
:global(.business-menu-icon) { display: inline-flex; width: 18px; height: 18px; flex: 0 0 18px; align-items: center; justify-content: center; margin-right: 6px; vertical-align: middle; }
:global(.business-menu-icon svg) { display: block; width: 18px !important; height: 18px !important; }
.business-menu-label { display: inline-flex; min-width: 0; max-width: 100%; align-items: center; overflow: hidden; }
.business-menu-label > span:nth-child(2) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.external-launch-icon { width: 13px; height: 13px; flex: 0 0 13px; margin-left: 5px; color: #7f8c99; }

.business-content {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}

@media (max-width: 760px) {
  .business-topbar { gap: 8px; padding: 0 12px; }
  .business-breadcrumb > span { display: none; }
  .business-breadcrumb strong { max-width: 92px; }
  .business-account { gap: 6px; }
  .business-account-copy { display: none; }
  .business-workspace { grid-template-columns: 164px minmax(0, 1fr); }
  .business-vertical-menu :deep(.el-menu-item),
  .business-vertical-menu :deep(.el-sub-menu__title) { padding-right: 8px; }
}

@media (prefers-reduced-motion: reduce) {
  .business-side-navigation { scroll-behavior: auto; }
}
</style>
