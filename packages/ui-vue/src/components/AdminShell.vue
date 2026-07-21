<script setup lang="ts">
import {ElMenu, ElMenuItem, ElSubMenu} from 'element-plus';
import {defineComponent, h, onBeforeUnmount, onMounted, ref, type PropType, type VNode, watch} from 'vue';
import type {
  AdminMenu,
  AdminMenuRequestParams,
  AdminMenuState,
  AdminMenusLoadedDetail,
  AdminSidebarToggledDetail
} from '@emis/ui-wc';
import '@emis/ui-wc';

type AdminUserLoadedDetail = {
  user: Record<string, unknown>;
};

const props = withDefaults(defineProps<{
  menuUrl?: string;
  userInfoUrl?: string;
  systemId?: string;
  systemName?: string;
  userName?: string;
  departmentName?: string;
  hospitalName?: string;
  requestParams?: AdminMenuRequestParams;
  localMenus?: AdminMenu[];
}>(), {
  menuUrl: '',
  userInfoUrl: '/api/v1/auth/me',
  systemId: '',
  systemName: '急诊管理中心',
  userName: '',
  departmentName: '',
  hospitalName: '',
  requestParams: () => ({}),
  localMenus: () => []
});

const emit = defineEmits<{
  menuSelected: [detail: {path: string; menu?: AdminMenu; initial?: boolean}];
  menusLoaded: [detail: AdminMenusLoadedDetail];
  menusError: [detail: {message: string}];
  userLoaded: [detail: AdminUserLoadedDetail];
  userError: [detail: {message: string}];
}>();

type AdminShellElement = HTMLElement & {
  requestParams: AdminMenuRequestParams;
  loadMenus: () => void;
};

const element = ref<AdminShellElement | null>(null);
const menuState = ref<AdminMenuState>('loading');
const menus = ref<AdminMenu[]>([]);
const activePath = ref('');
const openMenuPaths = ref<string[]>([]);
const collapsed = ref(false);
const errorMessage = ref('');

const isHidden = (menu: AdminMenu) => menu.hidden === true || menu.hidden === 1 || menu.hidden === '1';
const visibleChildren = (menu: AdminMenu) => (menu.children ?? []).filter(child => !isHidden(child));
const menuTitle = (menu: AdminMenu) => menu.meta?.title || menu.name || '首页';

const findMenu = (path: string, items = menus.value): AdminMenu | undefined => {
  for (const menu of items) {
    if (menu.path === path) return menu;
    const match = findMenu(path, visibleChildren(menu));
    if (match) return match;
  }
  return undefined;
};

const collectParentPaths = (path: string, items = menus.value, parents: string[] = []): string[] => {
  for (const menu of items) {
    const children = visibleChildren(menu);
    if (children.some(child => child.path === path)) return [...parents, menu.path];
    const nested = collectParentPaths(path, children, [...parents, menu.path]);
    if (nested.length) return nested;
  }
  return [];
};

function renderMenuItems(items: AdminMenu[]): VNode[] {
  return items.map(menu => {
  const children = visibleChildren(menu);
  if (children.length) {
    return h(ElSubMenu, {index: menu.path}, {
      title: () => h('span', {class: 'admin-menu-label'}, [
        h('span', {class: 'admin-menu-title'}, menuTitle(menu))
      ]),
      default: () => renderMenuItems(children)
    });
  }
  return h(ElMenuItem, {index: menu.path, title: menuTitle(menu)}, {
    default: () => h('span', {class: 'admin-menu-label'}, [
      h('span', {class: 'admin-menu-title'}, menuTitle(menu))
    ])
  });
  });
}

const MenuTree = defineComponent({
  name: 'AdminMenuTree',
  props: {
    items: {type: Array as PropType<AdminMenu[]>, required: true}
  },
  setup(treeProps) {
    return () => renderMenuItems(treeProps.items);
  }
});

const handleMenuSelected = (event: Event) => emit('menuSelected', (event as CustomEvent).detail);
const handleMenusLoaded = (event: Event) => {
  if (props.localMenus.length) return;
  const detail = (event as CustomEvent<AdminMenusLoadedDetail>).detail;
  menus.value = detail.menus;
  activePath.value = detail.activePath;
  openMenuPaths.value = collectParentPaths(detail.activePath);
  menuState.value = 'ready';
  errorMessage.value = '';
  const menu = findMenu(detail.activePath);
  if (menu) emit('menuSelected', {path: detail.activePath, menu, initial: true});
  emit('menusLoaded', detail);
};
const handleMenusError = (event: Event) => {
  if (props.localMenus.length) return;
  menuState.value = 'error';
  errorMessage.value = (event as CustomEvent<{message: string}>).detail.message;
  emit('menusError', {message: errorMessage.value});
};
const handleUserLoaded = (event: Event) => emit('userLoaded', (event as CustomEvent<AdminUserLoadedDetail>).detail);
const handleUserError = (event: Event) => emit('userError', (event as CustomEvent<{message: string}>).detail);
const handleSidebarToggled = (event: Event) => {
  collapsed.value = (event as CustomEvent<AdminSidebarToggledDetail>).detail.collapsed;
};
const handleMenuSelect = (path: string) => {
  const menu = findMenu(path);
  activePath.value = path;
  openMenuPaths.value = collectParentPaths(path);
  element.value?.dispatchEvent(new CustomEvent('emis-menu-selected', {
    bubbles: true,
    composed: true,
    detail: {path, menu, initial: false}
  }));
};
const setRequestParams = (value: AdminMenuRequestParams | undefined) => {
  if (element.value) element.value.requestParams = value ?? {};
};

const applyLocalMenus = () => {
  if (!props.localMenus.length) return;
  menus.value = props.localMenus;
  const currentPath = window.location.pathname;
  const activeMenu = findMenu(currentPath) || props.localMenus[0];
  activePath.value = activeMenu?.path || '';
  openMenuPaths.value = collectParentPaths(activePath.value);
  menuState.value = 'ready';
  errorMessage.value = '';
  if (activeMenu) emit('menuSelected', {path: activeMenu.path, menu: activeMenu, initial: true});
};

onMounted(() => {
  element.value?.addEventListener('emis-menu-selected', handleMenuSelected);
  element.value?.addEventListener('emis-menus-loaded', handleMenusLoaded);
  element.value?.addEventListener('emis-menus-error', handleMenusError);
  element.value?.addEventListener('emis-user-loaded', handleUserLoaded);
  element.value?.addEventListener('emis-user-error', handleUserError);
  element.value?.addEventListener('emis-sidebar-toggled', handleSidebarToggled);
  setRequestParams(props.requestParams);
  applyLocalMenus();
});

watch(() => props.requestParams, setRequestParams, {deep: true});
watch(() => props.localMenus, applyLocalMenus, {deep: true});

onBeforeUnmount(() => {
  element.value?.removeEventListener('emis-menu-selected', handleMenuSelected);
  element.value?.removeEventListener('emis-menus-loaded', handleMenusLoaded);
  element.value?.removeEventListener('emis-menus-error', handleMenusError);
  element.value?.removeEventListener('emis-user-loaded', handleUserLoaded);
  element.value?.removeEventListener('emis-user-error', handleUserError);
  element.value?.removeEventListener('emis-sidebar-toggled', handleSidebarToggled);
});
</script>

<template>
  <emis-admin-shell
    ref="element"
    :menu-url="props.menuUrl"
    :user-info-url="props.userInfoUrl"
    :system-id="props.systemId"
    :system-name="props.systemName"
    :user-name="props.userName"
    :department-name="props.departmentName"
    :hospital-name="props.hospitalName"
    :requestParams="props.requestParams"
  >
    <div v-if="$slots.brand" slot="brand" class="admin-brand-slot">
      <slot name="brand" />
    </div>
    <div slot="navigation" class="element-menu-slot">
      <div v-if="menuState === 'loading'" class="element-menu-state">正在加载权限菜单</div>
      <div v-else-if="menuState === 'error'" class="element-menu-error">
        <strong>菜单加载失败</strong>
        <span>{{ errorMessage }}</span>
      </div>
      <ElMenu
        v-else
        class="admin-element-menu"
        :default-active="activePath"
        :default-openeds="openMenuPaths"
        :collapse="collapsed"
        :collapse-transition="false"
        @select="handleMenuSelect"
      >
        <MenuTree :items="menus" />
      </ElMenu>
    </div>
    <div v-if="$slots.content" slot="content" class="admin-content-slot">
      <slot name="content" />
    </div>
  </emis-admin-shell>
</template>

<style>
.element-menu-slot {
  height: 100%;
  min-height: 180px;
  overflow: auto;
}

.admin-brand-slot,
.admin-content-slot {
  display: block;
}

.admin-element-menu {
  width: 100%;
  border-right: 0;
  --el-menu-bg-color: transparent;
  --el-menu-text-color: #303133;
  --el-menu-hover-bg-color: #fef9f6;
  --el-menu-active-color: #ff8f1f;
  --el-menu-border-color: transparent;
  --el-menu-item-height: 34px;
  --el-menu-sub-item-height: 34px;
  --el-menu-item-font-size: 12px;
  --el-menu-base-level-padding: 12px;
  --el-menu-level-padding: 12px;
  --el-menu-icon-width: 16px;
}

.admin-element-menu.el-menu--collapse {
  width: 64px;
}

.admin-element-menu .el-menu-item,
.admin-element-menu .el-sub-menu__title {
  min-width: 0;
  height: 34px;
  margin: 0 0 1px;
  border-radius: 3px;
  font-size: 12px;
  line-height: 34px;
}

.admin-element-menu .el-menu-item.is-active {
  color: #ff8f1f;
  background: #fff4e8;
}

.admin-element-menu .el-sub-menu.is-active > .el-sub-menu__title {
  color: #ff8f1f;
}

.admin-element-menu .el-menu--inline {
  background: transparent;
}

.admin-menu-label {
  display: inline-flex;
  min-width: 0;
  align-items: center;
}

.admin-menu-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.element-menu-state,
.element-menu-error {
  display: grid;
  gap: 10px;
  padding: 22px 10px;
  color: #606266;
  font-size: 12px;
}

.element-menu-error {
  color: #8b3a28;
}

.element-menu-error strong {
  color: #bd5838;
}

.element-menu-error span {
  overflow-wrap: anywhere;
}
</style>
