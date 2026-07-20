import type {Component} from 'vue';
import ImitateLoginPage from './ImitateLoginPage.vue';

/** Route aliases stay local; the shared whitelist only spreads this map. */
export const imitateLoginRouteEntries: Record<string, Component> = {
  '/imitateLogin': ImitateLoginPage,
  '/imitate-login': ImitateLoginPage,
  '/not-menu-imitate-login': ImitateLoginPage,
  '/views/not-menu-imitate-login/index.vue': ImitateLoginPage,
  '/src/views/not-menu-imitate-login/index.vue': ImitateLoginPage
};
