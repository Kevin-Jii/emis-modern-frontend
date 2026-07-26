<script setup lang="ts">
import {SwitchButton, TopRight} from '@element-plus/icons-vue';
import {ElMenu, ElMenuItem, ElSubMenu, ElTooltip} from 'element-plus';
import {computed} from 'vue';
import type {ApplicationMenu, BusinessApplication} from '../application-registry';

const props = defineProps<{
  application: BusinessApplication;
  activePath: string;
  userName: string;
  departmentName: string;
}>();

const emit = defineEmits<{
  home: [];
  navigate: [menu: ApplicationMenu];
  logout: [];
}>();

const groupedMenus = computed(() => {
  const groups = new Map<string, ApplicationMenu[]>();
  for (const menu of props.application.menus.filter(item => item.navigationVisible)) {
    const key = menu.group || '功能菜单';
    groups.set(key, [...(groups.get(key) || []), menu]);
  }
  return [...groups.entries()].map(([name, menus]) => ({
    name,
    menus,
    singleMenu: menus.length === 1 ? menus[0] : undefined
  }));
});

function handleMenuSelect(path: string) {
  const menu = props.application.menus.find(item => item.path === path);
  if (menu) emit('navigate', menu);
}
</script>

<template>
  <div
    class="business-shell"
    :style="{'--app-color': application.color, '--app-soft': application.softColor}"
  >
    <section class="business-main">
      <header class="business-topbar">
        <button class="business-breadcrumb" type="button" title="返回工作台" aria-label="返回工作台" @click="emit('home')">
          <img class="business-suite-logo" src="/favicon.svg" alt="" />
          <span>{{ application.name }}</span>
          <strong>{{ application.menus.find(menu => menu.path === activePath)?.title || '工作台' }}</strong>
        </button>
        <div class="business-account">
          <span class="business-account-copy">
            <strong>{{ userName }}</strong>
            <small>{{ departmentName }}</small>
          </span>
          <span class="business-account-avatar">{{ userName.slice(-1) || '用' }}</span>
          <button type="button" title="退出登录" @click="emit('logout')"><SwitchButton /></button>
        </div>
      </header>

      <nav class="business-top-navigation" :aria-label="`${application.name}菜单`">
        <ElMenu
          class="business-horizontal-menu"
          mode="horizontal"
          :default-active="activePath"
          :ellipsis="true"
          @select="handleMenuSelect"
        >
          <template v-for="group in groupedMenus" :key="group.name">
            <ElMenuItem
              v-if="group.singleMenu"
              :index="group.singleMenu.path"
              :disabled="group.singleMenu.external && !group.singleMenu.externalConfigured"
            >
              <ElTooltip
                :disabled="!group.singleMenu.external"
                :content="group.singleMenu.externalConfigured ? '在新页面打开' : '未配置跳转参数，暂不可用'"
                placement="bottom"
              >
                <span class="business-menu-label">
                  <span class="business-menu-icon" aria-hidden="true"><component :is="group.singleMenu.icon" /></span>
                  <span>{{ group.singleMenu.title }}</span>
                  <TopRight v-if="group.singleMenu.external" class="external-launch-icon" aria-hidden="true" />
                </span>
              </ElTooltip>
            </ElMenuItem>
            <ElSubMenu v-else :index="`group:${group.name}`">
              <template #title>{{ group.name }}</template>
              <ElMenuItem v-for="menu in group.menus" :key="menu.id" :index="menu.path" :disabled="menu.external && !menu.externalConfigured">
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
    </section>
  </div>
</template>

<style scoped>
.business-shell { width: 100%; height: 100dvh; overflow: hidden; color: #25313d; background: #f5f7fa; }
.business-main { display: grid; min-width: 0; min-height: 0; height: 100%; grid-template-rows: 56px auto minmax(0, 1fr); overflow: hidden; }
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

.business-top-navigation { min-width: 0; min-height: 52px; border-bottom: 1px solid #dfe5eb; background: #fff; }
.business-horizontal-menu {
  width: 100%;
  border-bottom: 0;
  --el-menu-bg-color: #fff;
  --el-menu-text-color: #526171;
  --el-menu-hover-bg-color: #f6f8fa;
  --el-menu-active-color: #0b56ad;
  --el-menu-horizontal-height: 52px;
}
.business-horizontal-menu :deep(.el-sub-menu__title) { gap: 6px; padding: 0 18px; border-bottom-width: 2px; font-size: 12px; }
.business-horizontal-menu :deep(.el-sub-menu__title:hover) { color: #0b56ad; background: #f6f8fa; }
.business-horizontal-menu :deep(.el-sub-menu.is-active > .el-sub-menu__title) { color: #0b56ad; border-bottom-color: #0b56ad; }
.business-horizontal-menu :deep(.el-menu--popup) { background: #fff; }
:global(.business-menu-icon) { display: inline-flex; width: 18px; height: 18px; flex: 0 0 18px; align-items: center; justify-content: center; margin-right: 6px; vertical-align: middle; }
:global(.business-menu-icon svg) { display: block; width: 18px !important; height: 18px !important; }
.business-menu-label { display: inline-flex; min-width: 0; align-items: center; }
.external-launch-icon { width: 13px; height: 13px; flex: 0 0 13px; margin-left: 5px; color: #7f8c99; }

.business-content {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}

@media (max-width: 760px) {
  .business-topbar { padding: 0 12px; }
  .business-breadcrumb > span { display: none; }
  .business-horizontal-menu :deep(.el-sub-menu__title) { padding: 0 12px; }
}

@media (prefers-reduced-motion: reduce) {
  .business-top-navigation { scroll-behavior: auto; }
}
</style>
