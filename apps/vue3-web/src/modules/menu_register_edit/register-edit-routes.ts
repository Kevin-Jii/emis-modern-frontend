import type {Component} from 'vue';
import RegisterEditPage from './RegisterEditPage.vue';
import {registerEditPageContracts} from './register-edit-contract';

/**
 * Keeps route ownership inside the module. The main session can spread this
 * map into the shared whitelist without changing the shared router here.
 */
export const registerEditRouteEntries: Record<string, Component> = Object.fromEntries(
  registerEditPageContracts.flatMap((page) => [
    [page.routePath, RegisterEditPage],
    ['/registerEdit/edit', RegisterEditPage],
    [`/${page.legacyRouteName}`, RegisterEditPage],
    [`/${page.componentPath}`, RegisterEditPage],
    [`/src/${page.componentPath}`, RegisterEditPage],
    [`/menu-register-edit/index.vue`, RegisterEditPage]
  ])
);
