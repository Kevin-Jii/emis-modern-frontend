import type {Component} from 'vue';
import NotThirdLoginPage from './NotThirdLoginPage.vue';

/** The shared route whitelist imports this local map as its only integration point. */
export const notThirdLoginRouteEntries: Record<string, Component> = {
  '/thirdLogin': NotThirdLoginPage,
  '/third-login': NotThirdLoginPage,
  '/not-third-login': NotThirdLoginPage,
  '/views/not-third-login/index.vue': NotThirdLoginPage,
  '/src/views/not-third-login/index.vue': NotThirdLoginPage
};
