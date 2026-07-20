import type {Component} from 'vue';
import RegisterEditUnavailablePage from './RegisterEditUnavailablePage.vue';
import {registerEditPageContracts} from './register-edit-contract';

/**
 * Keeps route ownership inside the module. The main session can spread this
 * map into the shared whitelist without changing the shared router here.
 */
export const registerEditRouteEntries: Record<string, Component> = Object.fromEntries(
  registerEditPageContracts.flatMap((page) => [
    [page.routePath, RegisterEditUnavailablePage],
    ['/registerEdit/edit', RegisterEditUnavailablePage],
    [`/${page.legacyRouteName}`, RegisterEditUnavailablePage],
    [`/${page.componentPath}`, RegisterEditUnavailablePage],
    [`/src/${page.componentPath}`, RegisterEditUnavailablePage],
    [`/menu-register-edit/index.vue`, RegisterEditUnavailablePage]
  ])
);
