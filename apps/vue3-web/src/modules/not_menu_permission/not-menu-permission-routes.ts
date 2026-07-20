import type {Component} from 'vue';
import NotMenuPermissionPage from './NotMenuPermissionPage.vue';

/** The host session owns route-whitelist.ts; this map keeps module ownership local. */
export const notMenuPermissionRouteEntries: Record<string, Component> = {
  '/permission': NotMenuPermissionPage,
  '/not-menu-permission': NotMenuPermissionPage,
  '/not_menu_permission': NotMenuPermissionPage,
  '/not_menu_permission/index.vue': NotMenuPermissionPage,
  '/views/not-menu-permission/index.vue': NotMenuPermissionPage,
  '/src/views/not-menu-permission/index.vue': NotMenuPermissionPage
};
